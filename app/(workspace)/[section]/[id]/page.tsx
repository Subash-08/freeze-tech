import Link from "next/link";
import { notFound } from "next/navigation";
import { saveDocument } from "@/app/actions";
import { DocumentEditor } from "@/components/document-editor";
import { Icon } from "@/components/icons";
import { InvoicePaper } from "@/components/invoice-paper";
import { PrintButton } from "@/components/print-button";
import { blankDocument } from "@/lib/billing";
import { paymentQr } from "@/lib/payment-qr";
import { findDocument, getSettings } from "@/lib/store";

export default async function DocumentPage({ params, searchParams }: {
  params: Promise<{ section: string; id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { section, id } = await params;
  if (section !== "invoices" && section !== "quotations") notFound();
  const kind = section === "invoices" ? "invoice" : "quotation";
  const { edit } = await searchParams;
  const isNew = id === "new";
  const record = isNew ? null : await findDocument(kind, id);
  if (!isNew && !record) notFound();
  const seller = record?.seller ?? await getSettings();
  const input = record?.input ?? blankDocument;
  const qr = await paymentQr(seller);
  if (isNew || (edit === "1" && record?.status === "draft")) {
    return <section className="page document-workspace">
      <Link className="back-link" href={record ? `/${section}/${id}` : `/${section}`}><Icon name="back" size={17} />{record ? "Back to document" : section === "invoices" ? "Invoices" : "Quotations"}</Link>
      <header className="page-heading"><div><h1>{isNew ? "New" : "Edit"} {kind}</h1><p>Enter the details and review the live preview.</p></div></header>
      <DocumentEditor kind={kind} input={input} seller={seller} qr={qr} action={saveDocument.bind(null, kind, record?.id ?? null, record?.revision ?? 0)} />
    </section>;
  }
  return <section className="page document-display">
    <div className="document-toolbar">
      <Link className="back-link" href={`/${section}`}><Icon name="back" size={17} />{section === "invoices" ? "Invoices" : "Quotations"}</Link>
      <header className="page-heading"><div><h1>{kind === "invoice" ? "Invoice" : "Quotation"} {input.number}</h1>
        {kind === "invoice" && <span className={`status ${record?.status}`}>{record?.status === "issued" ? "Issued" : "Draft"}</span>}</div>
        <div className="button-row">
          {record?.status === "draft" && <Link className="button secondary" href={`/${section}/${id}?edit=1`}>Edit {kind === "invoice" ? "draft" : "quotation"}</Link>}
          <PrintButton />
          {kind === "invoice" && <a className="button primary" href={`/api/invoices/${encodeURIComponent(id)}/pdf`} download>
            <Icon name="download" size={18} /> Download PDF
          </a>}
        </div>
      </header>
    </div>
    <div className="document-scroll"><InvoicePaper kind={kind} input={input} seller={seller} qr={qr} /></div>
  </section>;
}
