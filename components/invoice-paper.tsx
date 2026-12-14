import { amountWords, calculate, displayDate, money, quantityText, rateText, stateLabel, type DocumentInput, type Kind, type Party, type Settings } from "@/lib/billing";
import { Brand } from "./brand";

function PartyBlock({ title, party, shipping = false }: { title: string; party: Party; shipping?: boolean }) {
  return <div className={`paper-party${shipping ? " paper-shipping" : ""}`}>
    <div>{title}</div>
    {party.name && (shipping ? <div>{party.name}</div> : <strong>{party.name}</strong>)}
    {party.address && <div className="paper-lines">{party.address}</div>}
    {party.phone && <div>Contact No. {party.phone}</div>}
    {party.gstin && <div>GSTIN: {party.gstin}</div>}
    {party.state && <div>State: {stateLabel(party.state)}</div>}
  </div>;
}

export function InvoicePaper({ kind, input, seller, qr }: { kind: Kind; input: DocumentInput; seller: Settings; qr?: string }) {
  const isInvoice = kind === "invoice";
  const title = isInvoice ? "Tax Invoice" : "Quotation";
  const result = calculate(input.items, seller.state, input.supply);
  const localTax = result.taxMode !== "igst";
  return <article className="invoice-paper" aria-label={title}>
    <div className="paper-banner">{title.toUpperCase()}</div>
    <div className="paper-title"><h2>{title}</h2>{isInvoice && <span>ORIGINAL FOR RECIPIENT</span>}</div>
    <div className="paper-box">
      <div className="paper-header">
        <div className="paper-seller">
          <Brand />
          <div>
            <h3>{seller.name}</h3>
            <div className="paper-lines">{seller.address}</div>
            {seller.pan && <div>PAN No. &nbsp;{seller.pan}</div>}
            {seller.tan && <div>TAN No. &nbsp;{seller.tan}</div>}
            {seller.msme && <div>MSME: {seller.msme}</div>}
            {seller.phone && <div>Phone no.: {seller.phone}</div>}
            {seller.email && <div>Email: {seller.email}</div>}
            {seller.website && <div>{seller.website}</div>}
            {seller.gstin && <div>GSTIN: {seller.gstin}</div>}
            <div>State: {stateLabel(seller.state)}</div>
          </div>
        </div>
        <div className="paper-meta">
          <div>{isInvoice ? "Invoice No." : "Quotation No."}<strong>{input.number}</strong></div>
          <div>Date<strong>{displayDate(input.date)}</strong></div>
          {isInvoice && <div>E-way Bill number<strong>{input.eway}</strong></div>}
          <div>Place of supply<strong>{stateLabel(input.supply)}</strong></div>
          {!isInvoice && <div aria-hidden="true" />}
        </div>
      </div>
      <div className="paper-parties">
        <PartyBlock title={isInvoice ? "Bill To" : "Quote To"} party={input.bill} />
        <PartyBlock title="Ship To" party={input.ship} shipping />
      </div>
      <table className="paper-grid paper-items">
        <colgroup><col style={{width:"4.2%"}}/><col style={{width:"25.6%"}}/><col style={{width:"10.3%"}}/><col style={{width:"11.7%"}}/><col style={{width:"10.6%"}}/><col style={{width:"11.5%"}}/><col style={{width:"12.4%"}}/><col style={{width:"13.7%"}}/></colgroup>
        <thead><tr><th scope="col">#</th><th scope="col">Item name</th><th scope="col">HSN/SAC</th><th scope="col" className="numeric">Quantity</th><th scope="col" className="numeric">Unit</th><th scope="col" className="numeric">Price/ Unit</th><th scope="col" className="numeric">GST</th><th scope="col" className="numeric">Amount</th></tr></thead>
        <tbody>
          {input.items.map((item, index) => {
            const amounts = result.lines[index];
            return <tr className="paper-item-row" key={index}>
              <td>{index + 1}</td><td><strong className="item-name">{item.name}</strong><div className="paper-lines item-details">{item.details}</div></td>
              <td>{item.hsn}</td><td className="numeric">{item.quantity}</td><td className="numeric">{item.unit}</td>
              <td className="numeric">{item.price && <>{money(amounts.unitPrice)}
                {item.priceMode === "inclusive" && <div className="item-details">Incl. GST</div>}
              </>}</td>
              <td className="numeric">{item.rate && <>{money(amounts.tax)}<br />({item.rate}%)</>}</td>
              <td className="numeric">{item.price && item.quantity ? money(amounts.total) : ""}</td>
            </tr>;
          })}
          <tr className="paper-total"><td></td><th scope="row">Total</th><td></td><td className="numeric">{quantityText(result.totalQuantity)}</td><td></td><td></td><td className="numeric">{money(result.tax)}</td><td className="numeric">{money(result.total)}</td></tr>
        </tbody>
      </table>
      <div className="paper-amounts">
        <div>{isInvoice ? "Invoice" : "Quotation"} Amount in Words<strong>{amountWords(result.total)}</strong></div>
        <div><strong>Amounts</strong><div>Sub Total<span>{money(result.base)}</span></div><div>Total<span>{money(result.total)}</span></div></div>
      </div>
      <table className="paper-grid paper-taxes">
        {localTax && <colgroup><col style={{width:"16.4%"}}/><col style={{width:"19.1%"}}/><col style={{width:"6.8%"}}/><col style={{width:"14.2%"}}/><col style={{width:"6.6%"}}/><col style={{width:"14.4%"}}/><col style={{width:"22.5%"}}/></colgroup>}
        <thead>
          <tr><th rowSpan={2} scope="col">HSN/SAC</th><th rowSpan={2} scope="col">Taxable amount</th>
            <th colSpan={2} scope="colgroup">{localTax ? "CGST" : "IGST"}</th>
            {localTax && <th colSpan={2} scope="colgroup">{result.localLabel}</th>}<th rowSpan={2} scope="col">Total Tax Amount</th></tr>
          <tr><th scope="col">Rate</th><th scope="col">Amount</th>{localTax && <><th scope="col">Rate</th><th scope="col">Amount</th></>}</tr>
        </thead>
        <tbody>
          {result.summary.map((group) => <tr key={group.hsn + ":" + group.rateBps}>
            <td>{group.hsn}</td><td className="numeric">{money(group.base)}</td>
            <td className="numeric">{result.taxMode === "pending" ? "" : rateText(group.rateBps, localTax)}</td>
            <td className="numeric">{money(localTax ? group.cgst : group.igst)}</td>
            {localTax && <><td className="numeric">{result.taxMode === "pending" ? "" : rateText(group.rateBps, true)}</td><td className="numeric">{money(group.local)}</td></>}
            <td className="numeric">{money(group.tax)}</td>
          </tr>)}
          <tr className="paper-total"><th scope="row">Total</th><td className="numeric">{money(result.base)}</td><td></td><td className="numeric">{money(localTax ? result.cgst : result.igst)}</td>
            {localTax && <><td></td><td className="numeric">{money(result.local)}</td></>}<td className="numeric">{money(result.tax)}</td></tr>
        </tbody>
      </table>
      <div className="paper-footer">
        <div><strong>Bank Details</strong>
          <div className="paper-bank">
            {qr && <div className="payment-qr"><img src={qr} alt="UPI payment QR" /><small>Scan to pay</small></div>}
            <div>
              {seller.bank && <div>Name: {seller.bank}{seller.branch && `, ${seller.branch}`}</div>}
              {!seller.bank && seller.branch && <div>Branch: {seller.branch}</div>}
              {seller.account && <div>Account No.: {seller.account}</div>}
              {seller.ifsc && <div>IFSC code: {seller.ifsc}</div>}
              {seller.holder && <div>Account holder’s name: {seller.holder}</div>}
            </div>
          </div>
        </div>
        <div><strong>Terms and conditions</strong><div className="paper-lines">{input.terms}</div></div>
        <div className="paper-signature"><span>For: {seller.name}</span><strong>Authorized Signatory</strong></div>
      </div>
    </div>
  </article>;
}
