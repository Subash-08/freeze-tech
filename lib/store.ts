import "server-only";
import { randomUUID } from "node:crypto";
import { MongoServerError, type ClientSession } from "mongodb";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { database } from "@/lib/database.mjs";
import { defaultSettings, financialYear, formatInvoiceSerial, maxInvoiceSerial, type DocumentInput, type Kind, type Settings, type Status } from "@/lib/billing";
import { documentFields, type BillingDocument, type DocumentSummary } from "@/lib/document-record";

export type { DocumentSummary } from "@/lib/document-record";

class InvoiceWriteError extends Error {}
type DocumentWriteResult = { id: string } | { error: string; fields?: Record<string, string> };

export async function getSessionEmail() {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;
  const user = await (await database()).collection("users").findOne({ email }, { projection: { _id: 1 } });
  return user ? email : null;
}

export async function requireSession() {
  const email = await getSessionEmail();
  if (!email) redirect("/login");
  return email;
}

async function settingsCollection() {
  return (await database()).collection<{ _id: string; value: Settings }>("settings");
}

async function readSettings(): Promise<Settings> {
  const row = await (await settingsCollection()).findOne({ _id: "business" });
  return { ...defaultSettings, ...row?.value };
}

export async function getSettings() {
  await requireSession();
  return readSettings();
}

export async function updateSettings(settings: Settings) {
  await requireSession();
  await (await settingsCollection()).updateOne({ _id: "business" }, { $set: { value: settings } }, { upsert: true });
}

export async function listDocuments(kind: Kind, filters: { from?: string; to?: string; issued?: boolean; limit?: number } = {}): Promise<DocumentSummary[]> {
  await requireSession();
  const docs = (await database()).collection<BillingDocument>("documents");
  const cursor = docs.find({
    kind,
    date: { $gte: filters.from || "2000-01-01", $lte: filters.to || "2099-12-31" },
    ...(filters.issued ? { status: "issued" as const } : {}),
  }).sort({ date: -1, updatedAt: -1, _id: -1 });
  if (filters.limit !== undefined) cursor.limit(filters.limit);
  const summaries = cursor.project<Omit<DocumentSummary, "id"> & { _id: string }>({
    kind: 1, status: 1, number: 1, date: 1, customer: 1, subtotal: 1, cgst: 1, local_tax: 1, igst: 1, total: 1,
  });
  return (await summaries.toArray()).map(({ _id, ...summary }) => ({ id: _id, ...summary }));
}

export async function findDocument(kind: Kind, id: string) {
  await requireSession();
  const row = await (await database()).collection<BillingDocument>("documents").findOne({ kind, _id: id });
  if (!row) return null;
  return {
    id: row._id, revision: row.revision, status: row.status, input: row.input,
    seller: row.seller ? { ...defaultSettings, ...row.seller } : await readSettings(),
  };
}

export async function writeDocument(kind: Kind, id: string | null, revision: number, input: DocumentInput, status: Status): Promise<DocumentWriteResult> {
  await requireSession();
  const seller = await readSettings();
  const automatic = kind === "invoice" && seller.invoiceNumbering === "automatic";
  if (kind === "invoice" && status === "issued" && !seller.gstin) {
    return { error: "Enter the Freeze Tech GSTIN in Settings before issuing a tax invoice." };
  }
  if (!input.number && !automatic) {
    return { error: "Enter a document number.", fields: { number: "Enter a document number." } };
  }
  if (!automatic && kind === "invoice" && status === "issued" && !/^[A-Za-z0-9/-]{1,16}$/.test(input.number)) {
    return { error: "Use up to 16 letters, digits, slashes, or hyphens for an issued invoice number." };
  }
  const docId = id ?? randomUUID();
  const db = await database();
  const docs = db.collection<BillingDocument>("documents");
  const write = async (number: string, session?: ClientSession) => {
    const fields = documentFields(kind, status, { ...input, number }, seller);
    if (!id) {
      await docs.insertOne({ _id: docId, ...fields, revision: 1 }, { session });
    } else {
      const result = await docs.updateOne({ _id: docId, kind, revision, status: "draft" }, {
        $set: fields, $inc: { revision: 1 },
      }, { session });
      if (!result.matchedCount) throw new InvoiceWriteError("This document changed in another tab. Reopen it before saving.");
    }
    return { id: docId };
  };

  try {
    if (!automatic || status === "draft") {
      return await write(input.number || `DRAFT-${docId.slice(0, 8).toUpperCase()}`);
    }

    const prefix = seller.invoicePrefix.toUpperCase();
    const numberPrefix = prefix.toLowerCase();
    const year = financialYear(input.date);
    const counterId = `${year}:${numberPrefix}`;
    const counters = db.collection<{ _id: string; last: number }>("invoice_serials");
    await counters.updateOne({ _id: counterId }, { $setOnInsert: { last: 0 } }, { upsert: true });
    return await db.client.withSession((session) => session.withTransaction(async () => {
      const existing = docs.find({
        kind: "invoice", financialYear: year, _id: { $ne: docId },
        numberKey: { $regex: `^${numberPrefix}[0-9]{1,8}$` },
      }, { projection: { numberKey: 1 }, session });
      let last = Number(seller.invoiceStart) - 1;
      for await (const row of existing) last = Math.max(last, Number(row.numberKey.slice(numberPrefix.length)));
      const counter = await counters.findOneAndUpdate({ _id: counterId }, [{
        $set: { last: { $add: [{ $max: ["$last", last] }, 1] } },
      }], { returnDocument: "after", session });
      if (!counter || counter.last > maxInvoiceSerial) {
        throw new InvoiceWriteError("This invoice series is full. Set a new prefix in Settings.");
      }
      return write(formatInvoiceSerial(prefix, counter.last), session);
    }));
  } catch (error) {
    if (error instanceof InvoiceWriteError) return { error: error.message };
    if (error instanceof MongoServerError && error.code === 11000) {
      return { error: "This document number is already in use for the financial year." };
    }
    throw error;
  }
}
