import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { getSessionEmail } from "@/lib/store";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getSessionEmail()) redirect("/dashboard");
  return <main className="login-page">
    <div className="login-brand"><Brand /></div>
    <section className="login-content">
      <Brand className="mobile-mark" />
      <h1>Sign in</h1>
      <p>Access the Freeze Tech billing workspace.</p>
      <LoginForm />
    </section>
  </main>;
}
