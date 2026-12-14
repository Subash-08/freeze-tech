import { z } from "zod";

export const states = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
  "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
} as const;

export type Kind = "invoice" | "quotation";
export type Status = "draft" | "issued";
const text = (limit = 130) => z.string().trim().max(limit);
const state = text(2).refine((value) => !value || Object.hasOwn(states, value), "Select a valid state.");
const gstin = text(15).toUpperCase().refine(
  (value) => !value || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(value),
  "Enter a valid GSTIN format.",
);
export const dateSchema = z.iso.date().refine((value) => value >= "2000-01-01" && value <= "2099-12-31", "Enter a date from 2000 to 2099.");

export const partySchema = z.object({
  name: text(), address: text(550), phone: text(45), gstin, state,
});

const quantity = /^\d{1,6}(\.\d{1,3})?$/;
const price = /^\d{1,8}(\.\d{1,2})?$/;
const rate = /^\d{1,3}(\.\d{1,2})?$/;
const itemSchema = z.object({
  name: text(230).min(1, "Enter the item name."),
  details: text(450),
  hsn: text(8).refine((value) => !value || /^\d{4,8}$/.test(value), "Enter 4 to 8 digits."),
  quantity: text(10).refine((value) => quantity.test(value) && Number(value) > 0, "Enter a positive quantity with up to 3 decimal places."),
  unit: text(25),
  price: text(11).refine((value) => price.test(value), "Enter a unit price with up to 2 decimal places."),
  priceMode: z.enum(["exclusive", "inclusive"]).default("exclusive"),
  rate: text(6).refine((value) => rate.test(value) && Number(value) <= 100, "Enter a GST rate from 0 to 100%."),
});

export const documentSchema = z.object({
  number: text(35).min(1, "Enter a document number."),
  date: dateSchema,
  supply: state.refine(Boolean, "Select the place of supply."),
  eway: text(12).refine((value) => !value || /^\d{12}$/.test(value), "Enter the 12-digit e-way bill number."),
  bill: partySchema.extend({ name: text().min(1, "Enter the customer name.") }),
  ship: partySchema,
  items: z.array(itemSchema).min(1).max(100),
  terms: text(900),
});

export const invoiceInputSchema = documentSchema.extend({ number: text(35) });

export const maxInvoiceSerial = 99_999_999;
export function formatInvoiceSerial(prefix: string, serial: number) {
  return prefix + String(serial).padStart(4, "0");
}

export const settingsSchema = z.object({
  name: text().min(1, "Enter the business name."),
  address: text(480), phone: text(70), email: text(), website: text(),
  gstin, state: state.refine(Boolean, "Select the supplier state."),
  pan: text(10), tan: text(10), msme: text(45),
  bank: text(), branch: text(), account: text(34), ifsc: text(20), holder: text(),
  upi: text(100).refine((value) => !value || /^[\w.+-]+@[\w.-]+$/.test(value), "Enter a UPI ID such as name@bank."),
  invoiceNumbering: z.enum(["manual", "automatic"]).default("manual"),
  invoicePrefix: text().toUpperCase().regex(/^[A-Z0-9/-]{1,8}$/, "Use 1 to 8 letters, digits, slashes, or hyphens.").default("FT-"),
  invoiceStart: text().regex(/^[0-9]{1,8}$/, "Enter 1 to 8 digits.").refine((value) => Number(value) > 0, "Enter a number greater than zero.").default("1"),
});

export type Settings = z.infer<typeof settingsSchema>;
export type Party = z.infer<typeof partySchema>;
export type Item = z.infer<typeof itemSchema>;
export type DocumentInput = z.infer<typeof documentSchema>;

export const defaultSettings: Settings = {
  name: "Freeze Tech",
  address: "No. 2, Bharathi Avenue,\nKottur, Chennai - 600085.",
  phone: "+91 94441 18966 / +91 86676 18191",
  email: "freezetechselva@gmail.com",
  website: "www.freezetechindia.com",
  gstin: "", pan: "", tan: "", msme: "", state: "33",
  bank: "", branch: "", account: "", ifsc: "", holder: "", upi: "",
  invoiceNumbering: "manual", invoicePrefix: "FT-", invoiceStart: "1",
};

export const blankParty: Party = { name: "", address: "", phone: "", gstin: "", state: "" };
export const blankItem: Item = { name: "", details: "", hsn: "", quantity: "", unit: "", price: "", priceMode: "exclusive", rate: "" };
export const blankDocument: DocumentInput = {
  number: "", date: "", supply: "", eway: "", bill: blankParty, ship: blankParty, items: [blankItem], terms: "",
};

export function stateLabel(code: string) {
  return Object.hasOwn(states, code) ? `${code}-${states[code as keyof typeof states]}` : "";
}

function scaled(value: string, places: number, pattern: RegExp): bigint {
  if (!pattern.test(value)) return 0n;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(places, "0"));
}

const round = (value: bigint, denominator: bigint) => (value + denominator / 2n) / denominator;

export function calculate(items: Item[], supplier: string, supply: string) {
  const taxMode = !supplier || !supply ? "pending" : supplier === supply ? "local" : "igst";
  const localLabel = ["04", "26", "31", "35", "38"].includes(supply) ? "UTGST" : "SGST";
  const summary = new Map<string, { hsn: string; rateBps: bigint; base: bigint; cgst: bigint; local: bigint; igst: bigint; tax: bigint }>();
  let base = 0n, cgst = 0n, local = 0n, igst = 0n, totalQuantity = 0n;

  const lines = items.map((item) => {
    const qty = scaled(item.quantity, 3, quantity);
    const rateBps = scaled(item.rate, 2, rate);
    const unitPrice = scaled(item.price, 2, price);
    const enteredTotal = round(qty * unitPrice, 1000n);
    const gstIncluded = item.priceMode === "inclusive";
    const taxDenominator = gstIncluded ? 10000n + rateBps : 10000n;
    const lineCgst = taxMode === "local" ? round(enteredTotal * rateBps, taxDenominator * 2n) : 0n;
    const lineLocal = lineCgst;
    const lineIgst = taxMode === "igst" ? round(enteredTotal * rateBps, taxDenominator) : 0n;
    const tax = lineCgst + lineLocal + lineIgst;
    const lineBase = gstIncluded ? enteredTotal - tax : enteredTotal;
    base += lineBase;
    cgst += lineCgst;
    local += lineLocal;
    igst += lineIgst;
    totalQuantity += qty;
    const key = `${item.hsn}|${rateBps}`;
    const group = summary.get(key) ?? { hsn: item.hsn, rateBps, base: 0n, cgst: 0n, local: 0n, igst: 0n, tax: 0n };
    group.base += lineBase;
    group.cgst += lineCgst;
    group.local += lineLocal;
    group.igst += lineIgst;
    group.tax += tax;
    summary.set(key, group);
    return { unitPrice, tax, total: lineBase + tax };
  });
  const tax = cgst + local + igst;
  return { lines, summary: [...summary.values()], taxMode, localLabel, totalQuantity, base, cgst, local, igst, tax, total: base + tax };
}

const indianDigits = new Intl.NumberFormat("en-IN");
export function money(paise: bigint) {
  return `₹ ${indianDigits.format(paise / 100n)}.${String(paise % 100n).padStart(2, "0")}`;
}

export function quantityText(amount: bigint) {
  const fraction = String(amount % 1000n).padStart(3, "0").replace(/0+$/, "");
  return `${amount / 1000n}${fraction ? "." + fraction : ""}`;
}

export function rateText(bps: bigint, half = false) {
  return `${quantityText(bps * (half ? 5n : 10n))}%`;
}

const ones = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function words(value: bigint): string {
  for (const [divisor, label] of [[10000000n, "Crore"], [100000n, "Lakh"], [1000n, "Thousand"], [100n, "Hundred"]] as const) {
    if (value >= divisor) {
      const remainder = value % divisor;
      return `${words(value / divisor)} ${label}${remainder ? " " + words(remainder) : ""}`;
    }
  }
  const number = Number(value);
  return number < 20 ? ones[number] : [tens[Math.floor(number / 10)], number % 10 ? ones[number % 10] : ""].filter(Boolean).join(" ");
}

export function amountWords(amount: bigint) {
  const rupees = amount / 100n;
  const paise = amount % 100n;
  return `${words(rupees)} ${rupees === 1n ? "Rupee" : "Rupees"}${paise ? ` and ${words(paise)} ${paise === 1n ? "Paisa" : "Paise"}` : ""} only`;
}

export function displayDate(date: string) {
  return date.split("-").reverse().join("-");
}

export function financialYear(date: string) {
  const [year, month] = date.split("-").map(Number);
  return month >= 4 ? year : year - 1;
}
