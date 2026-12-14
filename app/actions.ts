"use server";

import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { documentSchema, invoiceInputSchema, settingsSchema, type Kind } from "@/lib/billing";
import { requireSession, updateSettings, writeDocument } from "@/lib/store";

export type FormResult = { error?: string; fields?: Record<string, string>; saved?: boolean };

export async function login(_: FormResult, form: FormData): Promise<FormResult> {
  try {
    await signIn("credentials", {
      email: form.get("email"), password: form.get("password"), redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: error.type === "CredentialsSignin"
        ? "Sign-in failed. Check your email and password. After several attempts, wait 15 minutes."
        : "Sign-in is unavailable. Check the server configuration." };
    }
    throw error;
  }
  return {};
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}

export async function saveSettings(_: FormResult, form: FormData): Promise<FormResult> {
  await requireSession();
  const parsed = settingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fields: Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join("."), issue.message])) };
  }
  if (parsed.data.gstin && !parsed.data.gstin.startsWith(parsed.data.state)) {
    return { error: "The first two digits of the GSTIN must match the supplier state.", fields: { gstin: "Check the GSTIN and business state." } };
  }
  await updateSettings(parsed.data);
  revalidatePath("/settings");
  return { saved: true };
}

export async function saveDocument(kind: Kind, id: string | null, revision: number, _: FormResult, form: FormData): Promise<FormResult> {
  await requireSession();
  if (kind !== "invoice" && kind !== "quotation") return { error: "Unknown document type." };
  const status = kind === "invoice" && form.get("intent") === "issue" ? "issued" : "draft";
  let payload: unknown;
  try {
    payload = JSON.parse(String(form.get("payload")));
  } catch {
    return { error: "Could not read the document. Check the form and try again." };
  }
  const data = (kind === "invoice" ? invoiceInputSchema : documentSchema).safeParse(payload);
  if (!data.success) {
    return { error: "Check the highlighted fields.", fields: Object.fromEntries(data.error.issues.map((issue) => [issue.path.join("."), issue.message])) };
  }
  const result = await writeDocument(kind, id, revision, { ...data.data, eway: kind === "invoice" ? data.data.eway : "" }, status);
  if ("error" in result) return { error: result.error, fields: result.fields };
  const base = kind === "invoice" ? "/invoices" : "/quotations";
  for (const path of [base, "/dashboard", "/reports"]) revalidatePath(path);
  redirect(`${base}/${result.id}`);
}
