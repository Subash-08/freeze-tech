import { calculate, financialYear, type DocumentInput, type Kind, type Settings, type Status } from "./billing";

export type DocumentSummary = {
  id: string;
  kind: Kind;
  status: Status;
  number: string;
  date: string;
  customer: string;
  subtotal: string;
  cgst: string;
  local_tax: string;
  igst: string;
  total: string;
};

export type BillingDocument = Omit<DocumentSummary, "id"> & {
  _id: string;
  financialYear: number;
  numberKey: string;
  input: DocumentInput;
  seller: Settings | null;
  revision: number;
  updatedAt: Date;
};

export function documentFields(kind: Kind, status: Status, input: DocumentInput, seller: Settings): Omit<BillingDocument, "_id" | "revision"> {
  const amounts = calculate(input.items, seller.state, input.supply);
  return {
    kind, status, number: input.number, financialYear: financialYear(input.date),
    numberKey: input.number.toLowerCase(), date: input.date, customer: input.bill.name,
    input, seller: status === "issued" ? seller : null,
    subtotal: String(amounts.base), cgst: String(amounts.cgst), local_tax: String(amounts.local),
    igst: String(amounts.igst), total: String(amounts.total), updatedAt: new Date(),
  };
}
