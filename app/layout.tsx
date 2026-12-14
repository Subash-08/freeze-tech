import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Freeze Tech Billing", template: "%s | Freeze Tech" },
  description: "Freeze Tech invoices, quotations, and billing reports.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
