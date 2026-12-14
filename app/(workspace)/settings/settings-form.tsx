"use client";

import { useActionState, useId } from "react";
import { saveSettings } from "@/app/actions";
import { StateField } from "@/components/fields";
import type { Settings } from "@/lib/billing";

const business: [keyof Settings, string][] = [
  ["name", "Business name"], ["address", "Address"], ["phone", "Phone"], ["email", "Email"],
  ["website", "Website"], ["state", "Business state"], ["gstin", "GSTIN"], ["pan", "PAN (optional)"], ["tan", "TAN (optional)"], ["msme", "MSME registration (optional)"],
];
const bank: [keyof Settings, string][] = [
  ["bank", "Bank name"], ["branch", "Branch"], ["holder", "Account holder’s name"],
  ["account", "Account number"], ["ifsc", "IFSC code"], ["upi", "UPI ID (optional)"],
];

function SettingsField({ field, label, value, error }: { field: keyof Settings; label: string; value: string; error?: string }) {
  const id = useId();
  const props = { id, name: field, defaultValue: value, "aria-invalid": Boolean(error) };
  return <label htmlFor={id}>{label}
    {field === "state" ? <StateField {...props} invalid={Boolean(error)} /> : field === "address"
      ? <textarea rows={3} {...props} /> : <input type={field === "email" ? "email" : "text"} {...props} />}
    {error && <small className="field-error">{error}</small>}
  </label>;
}

export function SettingsForm({ settings }: { settings: Settings }) {
  const [result, action, pending] = useActionState(saveSettings, {});
  return <form className="settings-form" action={action}>
    <fieldset className="form-panel"><legend>Business details</legend>
      <div className="form-grid">
        {business.map(([field, label]) => <SettingsField key={field} field={field} label={label} value={settings[field]} error={result.fields?.[field]} />)}
      </div>
    </fieldset>
    <fieldset className="form-panel"><legend>Invoice numbering</legend>
      <div className="form-grid">
        <label>Numbering mode<select name="invoiceNumbering" defaultValue={settings.invoiceNumbering}>
          <option value="manual">Manual</option>
          <option value="automatic">Automatic on issue</option>
        </select></label>
        <SettingsField field="invoicePrefix" label="Serial prefix" value={settings.invoicePrefix} error={result.fields?.invoicePrefix} />
        <SettingsField field="invoiceStart" label="First serial for each financial year" value={settings.invoiceStart} error={result.fields?.invoiceStart} />
      </div>
      <p className="form-note">For example, prefix FT- and first serial 1 give FT-0001. Automatic numbering continues after existing invoices in the same series and financial year.</p>
    </fieldset>
    <fieldset className="form-panel"><legend>Bank details</legend>
      <div className="form-grid">
        {bank.map(([field, label]) => <SettingsField key={field} field={field} label={label} value={settings[field]} error={result.fields?.[field]} />)}
      </div>
      <p className="form-note">Enter a UPI ID to include a payment QR in the bank details block.</p>
    </fieldset>
    {result.error && <p className="form-error" role="alert">{result.error}</p>}
    {result.saved && <p className="form-success" role="status">Settings saved.</p>}
    <button className="button primary" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
  </form>;
}
