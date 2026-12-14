"use client";

import { useActionState, useId, useState } from "react";
import type { FormResult } from "@/app/actions";
import { blankItem, stateLabel, type DocumentInput, type Item, type Kind, type Party, type Settings } from "@/lib/billing";
import { StateField } from "./fields";
import { Icon } from "./icons";
import { InvoicePaper } from "./invoice-paper";

function Field({ label, value, update, error, type, decimal, multiline }: {
  label: string; value: string; update: (value: string) => void; error?: string; type?: string; decimal?: boolean; multiline?: boolean;
}) {
  const id = useId();
  const props = { value, "aria-invalid": Boolean(error), "aria-describedby": error ? id : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(event.target.value) };
  return <label>{label}
    {multiline ? <textarea rows={3} {...props} /> : <input type={type ?? "text"} inputMode={decimal ? "decimal" : undefined} {...props} />}
    {error && <small className="field-error" id={id}>{error}</small>}
  </label>;
}

const partyFields: [Exclude<keyof Party, "state">, string][] = [
  ["name", "Name"], ["address", "Address"], ["phone", "Contact number"], ["gstin", "GSTIN"],
];
const itemFields: [Exclude<keyof Item, "name" | "details" | "priceMode">, string, boolean][] = [
  ["hsn", "HSN/SAC", false], ["quantity", "Quantity", true], ["unit", "Unit", false], ["price", "Unit price (₹)", true], ["rate", "GST (%)", true],
];

export function DocumentEditor({ kind, input, seller, qr, action }: {
  kind: Kind; input: DocumentInput; seller: Settings; qr?: string;
  action: (state: FormResult, form: FormData) => Promise<FormResult>;
}) {
  const [draft, setDraft] = useState(input);
  const [keys, setKeys] = useState(() => input.items.map((_, index) => String(index)));
  const [result, dispatch, pending] = useActionState(action, {});
  const set = <K extends keyof DocumentInput>(key: K, value: DocumentInput[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const editItem = <K extends keyof Item>(index: number, field: K, value: Item[K]) =>
    setDraft((current) => ({ ...current, items: current.items.map((item, row) => row === index ? { ...item, [field]: value } : item) }));
  const errors = result.fields ?? {};
  const isInvoice = kind === "invoice";
  const autoNumber = isInvoice && seller.invoiceNumbering === "automatic";

  return <div className="editor-layout">
    <form action={dispatch} className="editor-form">
      <input type="hidden" name="payload" value={JSON.stringify(draft)} />
      <fieldset className="form-panel">
        <legend>{isInvoice ? "Invoice details" : "Quotation details"}</legend>
        <div className="form-grid">
          <Field label={autoNumber ? "Draft reference (optional)" : isInvoice ? "Invoice number" : "Quotation number"} value={draft.number} update={(value) => set("number", value)} error={errors.number} />
          <Field label="Date" type="date" value={draft.date} update={(value) => set("date", value)} error={errors.date} />
          <label>Place of supply<StateField value={draft.supply} onChange={(value) => set("supply", value)} invalid={Boolean(errors.supply)} />
            {errors.supply && <small className="field-error">{errors.supply}</small>}</label>
          {isInvoice && <Field label="E-way bill number (optional)" value={draft.eway} update={(value) => set("eway", value)} error={errors.eway} />}
        </div>
        {autoNumber && <p className="form-note">An official invoice number is assigned when you issue the invoice.</p>}
        <p className="form-note">Supplier state · {stateLabel(seller.state)}. Set the GST rate and price type for each item.</p>
      </fieldset>
      {(["bill", "ship"] as const).map((group) => <fieldset className="form-panel" key={group}>
        <legend>{group === "bill" ? isInvoice ? "Bill to" : "Quote to" : "Ship to (optional)"}</legend>
        <div className="form-grid">
          {partyFields.map(([key, label]) => <Field key={key} label={`${group === "bill" ? "Customer" : "Shipping"} ${label}`}
            value={draft[group][key]} multiline={key === "address"} error={errors[`${group}.${key}`]}
            update={(value) => setDraft((current) => ({ ...current, [group]: { ...current[group], [key]: value } }))} />)}
          <label>{group === "bill" ? "Customer state" : "Shipping state"}
            <StateField value={draft[group].state} onChange={(value) => setDraft((current) => ({ ...current, [group]: { ...current[group], state: value } }))}
              invalid={Boolean(errors[`${group}.state`])} />
            {errors[`${group}.state`] && <small className="field-error">{errors[`${group}.state`]}</small>}</label>
        </div>
      </fieldset>)}
      <fieldset className="form-panel">
        <legend>Line items</legend>
        {draft.items.map((item, index) => <div className="editor-item" key={keys[index]}>
          <div className="item-heading"><h3>Item {index + 1}</h3>
            {draft.items.length > 1 && <button type="button" className="icon-button" aria-label={`Remove item ${index + 1}`} onClick={() => {
              set("items", draft.items.filter((_, row) => row !== index));
              setKeys(keys.filter((_, row) => row !== index));
            }}><Icon name="close" size={17} /></button>}
          </div>
          <Field label="Product or service" value={item.name} update={(value) => editItem(index, "name", value)} error={errors[`items.${index}.name`]} />
          <Field label="Model, serial number or details" value={item.details} update={(value) => editItem(index, "details", value)} error={errors[`items.${index}.details`]} multiline />
          <div className="form-grid item-fields">
            {itemFields.map(([key, label, decimal]) =>
              <Field key={key} label={label} value={item[key]} decimal={decimal}
                update={(value) => editItem(index, key, value)} error={errors[`items.${index}.${key}`]} />)}
            <label>Unit price GST
              <select value={item.priceMode ?? "exclusive"} aria-invalid={Boolean(errors[`items.${index}.priceMode`])}
                onChange={(event) => editItem(index, "priceMode", event.target.value === "inclusive" ? "inclusive" : "exclusive")}>
                <option value="exclusive">Excluding GST</option>
                <option value="inclusive">Including GST</option>
              </select>
              {errors[`items.${index}.priceMode`] && <small className="field-error">{errors[`items.${index}.priceMode`]}</small>}
            </label>
          </div>
        </div>)}
        <button className="button secondary" type="button" disabled={draft.items.length >= 100} onClick={() => {
          set("items", [...draft.items, blankItem]);
          setKeys([...keys, crypto.randomUUID()]);
        }}><Icon name="plus" size={17} /> Add item</button>
      </fieldset>
      <fieldset className="form-panel">
        <legend>Terms</legend>
        <Field label="Terms and conditions" value={draft.terms} update={(value) => set("terms", value)} error={errors.terms} multiline />
      </fieldset>
      <div className="editor-actions">
        {result.error && <p className="form-error" role="alert">{result.error}</p>}
        <div className="button-row">
          <button type="submit" name="intent" value="save" className={`button ${isInvoice ? "secondary" : "primary"}`} disabled={pending}>
            {pending ? "Saving…" : isInvoice ? "Save draft" : "Save quotation"}
          </button>
          {isInvoice && <button type="submit" name="intent" value="issue" className="button primary" disabled={pending}
            onClick={(event) => { if (!window.confirm("Issue this invoice? Issued invoices are locked.")) event.preventDefault(); }}>
            Issue invoice
          </button>}
        </div>
      </div>
    </form>
    <section className="live-preview" aria-label="Live document preview">
      <div className="preview-label"><h2>Live preview</h2><span>A4 portrait</span></div>
      <div className="preview-scroll"><InvoicePaper kind={kind} input={draft} seller={seller} qr={qr} /></div>
    </section>
  </div>;
}
