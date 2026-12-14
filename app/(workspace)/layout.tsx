import Link from "next/link";
import { logout } from "@/app/actions";
import { Icon } from "@/components/icons";
import { Navigation } from "@/components/navigation";
import { requireSession } from "@/lib/store";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const email = await requireSession();
  return <div className="workspace">
    <aside className="sidebar">
      <Link href="/dashboard" className="sidebar-brand">
        <span className="sidebar-emblem" aria-hidden="true"><i /><i /><i /></span>
        <span><strong>Freeze Tech</strong><small>Billing workspace</small></span>
      </Link>
      <Navigation />
      <div className="sidebar-user">
        <span title={email}>{email}</span>
        <form action={logout}><button className="signout" type="submit"><Icon name="logout" size={18} /> Sign out</button></form>
      </div>
    </aside>
    <main className="workspace-main" id="main-content">{children}</main>
  </div>;
}
