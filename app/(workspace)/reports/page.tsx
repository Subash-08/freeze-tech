import Link from "next/link";
import { DocumentList } from "@/components/document-list";
import { dateSchema, money } from "@/lib/billing";
import { listDocuments } from "@/lib/store";

export const metadata = { title: "Reports" };

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string | string[]; to?: string | string[] }> }) {
  const values = await searchParams;
  const from = typeof values.from === "string" && dateSchema.safeParse(values.from).success ? values.from : "";
  const to = typeof values.to === "string" && dateSchema.safeParse(values.to).success ? values.to : "";
  const invalid = Boolean((values.from && !from) || (values.to && !to) || (from && to && from > to));
  const invoices = invalid ? [] : await listDocuments("invoice", { from, to, issued: true });
  const totals = invoices.reduce((sum, row) => ({
    base: sum.base + BigInt(row.subtotal), cgst: sum.cgst + BigInt(row.cgst),
    local: sum.local + BigInt(row.local_tax), igst: sum.igst + BigInt(row.igst), total: sum.total + BigInt(row.total),
  }), { base: 0n, cgst: 0n, local: 0n, igst: 0n, total: 0n });
  return <section className="page">
    <header className="page-heading"><div><h1>Reports</h1><p>Taxable value, GST, and totals for issued invoices.</p></div></header>
    <form className="report-filters" action="/reports">
      <label>From<input type="date" name="from" defaultValue={from} /></label>
      <label>To<input type="date" name="to" defaultValue={to} /></label>
      <button type="submit" className="button primary">Apply dates</button>
      {(values.from || values.to) && <Link href="/reports" className="button secondary">Clear</Link>}
    </form>
    {invalid ? <p className="form-error" role="alert">Enter a valid date range. The start date must come before or match the end date.</p> : <>
      <dl className="metrics report-metrics">
        <div><dt>Taxable value</dt><dd>{money(totals.base)}</dd></div>
        <div><dt>CGST</dt><dd>{money(totals.cgst)}</dd></div>
        <div><dt>SGST / UTGST</dt><dd>{money(totals.local)}</dd></div>
        <div><dt>IGST</dt><dd>{money(totals.igst)}</dd></div>
        <div><dt>Invoice total</dt><dd>{money(totals.total)}</dd></div>
      </dl>
      <div className="section-heading"><h2>Issued invoices</h2><span>{invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}</span></div>
      <DocumentList kind="invoice" documents={invoices} empty="No issued invoices in this date range." />
    </>}
  </section>;
}
