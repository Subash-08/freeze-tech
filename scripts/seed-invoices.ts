import nextEnv from "@next/env";
import { blankDocument, blankItem, blankParty, defaultSettings, documentSchema, money, type DocumentInput, type Item, type Settings } from "../lib/billing";
import { closeDatabase, database } from "../lib/database.mjs";
import { documentFields, type BillingDocument } from "../lib/document-record";

nextEnv.loadEnvConfig(process.cwd());

function item(name: string, hsn: string, quantity: string, price: string, priceMode: Item["priceMode"], unit = "NOS"): Item {
  return { ...blankItem, name, hsn, quantity, price, priceMode, rate: "18", unit };
}

try {
  const db = await database();
  const saved = await db.collection<{ _id: string; value: Settings }>("settings").findOne({ _id: "business" });
  const seller = { ...defaultSettings, ...saved?.value };
  const interstate = seller.state === "32" ? "33" : "32";
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format();
  const samples = [
    { customer: "Demo Clinic", supply: seller.state, items: [item("Split AC, 1.5 ton", "84151010", "2", "38500.00", "exclusive")] },
    { customer: "Demo Retail Store", supply: seller.state, items: [item("Cassette AC, 2 ton", "84158290", "1", "64900.00", "inclusive")] },
    { customer: "Demo Cold Storage", supply: interstate, items: [item("Industrial chiller service", "9987", "3", "4956.00", "inclusive", "JOB")] },
    { customer: "Demo Office", supply: interstate, items: [
      item("Ductable air conditioner", "84158290", "1", "72000.00", "exclusive"),
      item("HVAC installation", "9954", "1", "8260.00", "inclusive", "JOB"),
    ] },
  ];
  const docs = db.collection<BillingDocument>("documents");
  for (const [index, sample] of samples.entries()) {
    const sequence = String(index + 1).padStart(2, "0");
    const id = `freeze-tech-sample-invoice-${sequence}`;
    const input: DocumentInput = documentSchema.parse({
      ...blankDocument,
      number: `SAMPLE-${sequence}`, date: today, supply: sample.supply,
      bill: { ...blankParty, name: sample.customer, state: sample.supply },
      terms: "Sample invoice for demonstration only.",
      items: sample.items,
    });
    const result = await docs.updateOne({ _id: id }, {
      $setOnInsert: { ...documentFields("invoice", "draft", input, seller), revision: 1 },
    }, { upsert: true });
    const saved = await docs.findOne({ _id: id }, { projection: { number: 1, status: 1, total: 1 } });
    if (!saved) throw new Error(`Could not verify sample ${input.number}.`);
    console.log(`${result.upsertedCount ? "Created" : "Already present"}: ${saved.number} (${saved.status}) · ${money(BigInt(saved.total))}`);
  }
} catch (error) {
  const name = error instanceof Error ? error.name : "Unknown error";
  console.error(`Could not finish seeding invoices (${name}).`);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
