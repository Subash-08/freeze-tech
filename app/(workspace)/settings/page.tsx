import { getSettings } from "@/lib/store";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return <section className="page">
    <header className="page-heading"><div><h1>Settings</h1><p>Business and bank details for your billing documents.</p></div></header>
    <SettingsForm settings={settings} />
  </section>;
}
