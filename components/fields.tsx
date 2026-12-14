import { stateLabel, states } from "@/lib/billing";

export function StateField({ value, defaultValue, name, id, onChange, invalid = false }: {
  value?: string; defaultValue?: string; name?: string; id?: string; onChange?: (value: string) => void; invalid?: boolean;
}) {
  return <select id={id} name={name} value={value} defaultValue={defaultValue} aria-invalid={invalid}
    onChange={onChange ? (event) => onChange(event.target.value) : undefined}>
    <option value="">Select state</option>
    {Object.keys(states).sort().map((code) => <option value={code} key={code}>{stateLabel(code)}</option>)}
  </select>;
}
