import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentList } from "@/components/document-list";
import { Icon } from "@/components/icons";
import { listDocuments } from "@/lib/store";

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return { title: section === "quotations" ? "Quotations" : "Invoices" };
}

export default async function DocumentListPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section !== "invoices" && section !== "quotations") notFound();
  const kind = section === "invoices" ? "invoice" : "quotation";
  const documents = await listDocuments(kind);
  return <section className="page">
    <header className="page-heading"><div><h1>{kind === "invoice" ? "Invoices" : "Quotations"}</h1>
      <p>{kind === "invoice" ? "Create, issue, and print your tax invoices." : "Prepare and print customer quotations."}</p></div>
      <Link className="button primary" href={`/${section}/new`}><Icon name="plus" size={19} /> New {kind}</Link>
    </header>
    <DocumentList kind={kind} documents={documents} empty={`No ${section} yet.`} />
  </section>;
}
