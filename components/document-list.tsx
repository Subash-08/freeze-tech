import Link from "next/link";
import { displayDate, money, type Kind } from "@/lib/billing";
import type { DocumentSummary } from "@/lib/store";
import { Icon } from "./icons";

export function DocumentList({ documents, kind, empty }: { documents: DocumentSummary[]; kind: Kind; empty: string }) {
  const base = kind === "invoice" ? "/invoices" : "/quotations";
  if (documents.length === 0) return <div className="empty-state"><Icon name={kind} size={25} /><p>{empty}</p></div>;
  return <div className="table-wrap">
    <table className="workspace-table">
      <thead><tr><th scope="col">Number</th><th scope="col">Customer</th><th scope="col">Date</th>{kind === "invoice" && <th scope="col">Status</th>}<th scope="col" className="numeric">Total</th></tr></thead>
      <tbody>{documents.map((item) => <tr key={item.id}>
        <td><Link className="table-link" href={`${base}/${item.id}`}>{item.number}</Link></td>
        <td>{item.customer}</td><td>{displayDate(item.date)}</td>
        {kind === "invoice" && <td><span className={`status ${item.status}`}>{item.status === "issued" ? "Issued" : "Draft"}</span></td>}
        <td className="numeric">{money(BigInt(item.total))}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
