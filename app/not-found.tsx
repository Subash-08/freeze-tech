import Link from "next/link";

export default function NotFound() {
  return <section className="page"><h1>Page not found</h1><p>We couldn’t find that page or document.</p><Link className="button secondary" href="/dashboard">Go to dashboard</Link></section>;
}
