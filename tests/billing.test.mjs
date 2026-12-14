import assert from "node:assert/strict";
import test from "node:test";
import { amountWords, blankDocument, blankItem, calculate, defaultSettings, documentSchema, financialYear, formatInvoiceSerial, invoiceInputSchema, rateText, settingsSchema } from "../lib/billing.ts";

test("the reference invoice reconciles to the paise in Tamil Nadu", () => {
  const invoice = calculate([{ ...blankItem, hsn: "84158290", quantity: "2", price: "55932.21", rate: "18" }], "33", "33");
  assert.equal(invoice.base, 11186442n);
  assert.equal(invoice.cgst, 1006780n);
  assert.equal(invoice.local, 1006780n);
  assert.equal(invoice.total, 13200002n);
  assert.equal(invoice.lines[0].total, invoice.total);
  assert.equal(amountWords(invoice.total), "One Lakh Thirty Two Thousand Rupees and Two Paise only");
});

test("interstate tax groups by HSN and rate using exact decimal arithmetic", () => {
  const item = { ...blankItem, hsn: "84158290", quantity: "0.125", price: "100.04", rate: "12.5" };
  const invoice = calculate([item, item, { ...item, rate: "5" }], "33", "32");
  assert.equal(invoice.taxMode, "igst");
  assert.equal(invoice.cgst, 0n);
  assert.deepEqual(invoice.summary.map(({ base, tax }) => [base, tax]), [[2502n, 312n], [1251n, 63n]]);
  assert.equal(invoice.total, 4128n);
  assert.equal(rateText(125n, true), "0.625%");
});

test("Union territory tax label and financial year boundary", () => {
  assert.equal(calculate([], "04", "04").localLabel, "UTGST");
  assert.equal(financialYear("2026-03-31"), 2025);
  assert.equal(financialYear("2026-04-01"), 2026);
});

test("inclusive unit prices keep the entered total for local and interstate GST", () => {
  const item = { ...blankItem, quantity: "2", price: "118.00", rate: "18", priceMode: "inclusive" };
  const local = calculate([item], "33", "33");
  assert.deepEqual([local.base, local.cgst, local.local, local.total], [20000n, 1800n, 1800n, 23600n]);
  const interstate = calculate([item], "33", "32");
  assert.deepEqual([interstate.base, interstate.igst, interstate.total], [20000n, 3600n, 23600n]);
});

test("mixed price types reconcile the line totals and the combined tax summary", () => {
  const entry = { ...blankItem, hsn: "84158290", quantity: "1", rate: "18" };
  const document = calculate([
    { ...entry, price: "10.01" },
    { ...entry, price: "10.01", priceMode: "inclusive" },
  ], "33", "33");
  assert.deepEqual(document.lines.map(({ total }) => total), [1181n, 1001n]);
  assert.deepEqual([document.base, document.cgst, document.local, document.total], [1850n, 166n, 166n, 2182n]);
  assert.equal(document.summary[0].tax, 332n);
});

test("previously saved lines default to excluding GST", () => {
  const { priceMode, ...legacyItem } = blankItem;
  assert.equal(priceMode, "exclusive");
  const document = documentSchema.parse({
    ...blankDocument, number: "OLD-1", date: "2026-04-01", supply: "33", bill: { ...blankDocument.bill, name: "Customer" },
    items: [{ ...legacyItem, name: "Product", quantity: "1", price: "118.00", rate: "18" }],
  });
  assert.equal(document.items[0].priceMode, "exclusive");
  assert.equal(calculate(document.items, "33", "33").total, 13924n);
});

test("numbering settings support a GST-compatible prefix and preserve manual defaults", () => {
  const settings = settingsSchema.parse({ ...defaultSettings, invoiceNumbering: "automatic", invoicePrefix: "ft/26-" });
  assert.equal(formatInvoiceSerial(settings.invoicePrefix, Number(settings.invoiceStart)), "FT/26-0001");
  assert.equal(formatInvoiceSerial("FT-", 10_000), "FT-10000");
  assert.equal(settingsSchema.safeParse({ ...settings, invoicePrefix: "INVALID PREFIX" }).success, false);
  assert.equal(settingsSchema.safeParse({ ...settings, invoiceStart: "0" }).success, false);
  const { invoiceNumbering, invoicePrefix, invoiceStart, ...legacy } = defaultSettings;
  assert.equal(settingsSchema.parse(legacy).invoiceNumbering, "manual");
  assert.equal(invoiceInputSchema.shape.number.safeParse("").success, true);
  assert.equal(documentSchema.shape.number.safeParse("").success, false);
});
