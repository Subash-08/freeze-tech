import Link from "next/link";
import { DocumentList } from "@/components/document-list";
import { Icon } from "@/components/icons";
import { money } from "@/lib/billing";
import { listDocuments } from "@/lib/store";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).formatToParts();
  const year = month.find(({ type }) => type === "year")?.value;
  const number = month.find(({ type }) => type === "month")?.value;
  const monthStart = `${year}-${number}-01`;
  const monthEnd = `${year}-${number}-31`;
  const [issued, recent] = await Promise.all([
    listDocuments("invoice", { issued: true, from: monthStart, to: monthEnd }),
    listDocuments("invoice", { limit: 6 }),
  ]);
  const total = issued.reduce((sum, invoice) => sum + BigInt(invoice.total), 0n);
  return <section className="page">
    <header className="page-heading">
      <div><h1>Dashboard</h1><p>Freeze Tech billing at a glance.</p></div>
      <Link href="/invoices/new" className="button primary"><Icon name="plus" size={19} /> New invoice</Link>
    </header>
    <dl className="metrics">
      <div><dt>Billed this month</dt><dd>{money(total)}</dd></div>
      <div><dt>Invoices issued this month</dt><dd>{issued.length}</dd></div>
    </dl>
    <section className="recent-section">
      <div className="section-heading"><h2>Recent invoices</h2><Link href="/invoices">View invoices <Icon name="arrow" size={17} /></Link></div>
      <DocumentList kind="invoice" documents={recent} empty="Your first saved invoice will appear here." />
    </section>
  </section>;
}
