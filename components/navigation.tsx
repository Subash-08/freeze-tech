"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

const links = [
  ["/dashboard", "Dashboard", "dashboard"],
  ["/invoices", "Invoices", "invoice"],
  ["/quotations", "Quotations", "quotation"],
  ["/reports", "Reports", "reports"],
  ["/settings", "Settings", "settings"],
] as const;

export function Navigation() {
  const pathname = usePathname();
  return <nav className="workspace-nav" aria-label="Workspace">
    {links.map(([href, title, icon]) => {
      const selected = pathname === href || pathname.startsWith(href + "/");
      return <Link href={href} key={href} aria-current={selected ? "page" : undefined}><Icon name={icon} />{title}</Link>;
    })}
  </nav>;
}
