import Link from "next/link";

export const metadata = { title: "Page not found — Priced In" };

export default function NotFound() {
  return (
    <main className="main not-found" id="main">
      <p className="section-label">404</p>
      <h1>Page not found</h1>
      <p>That page or listing event isn&apos;t in this snapshot. Event links look like <code>/e/sanc-upbit-2026-11-13</code>.</p>
      <div className="not-found-actions">
        <Link href="/app" className="primary-link">Browse listing events <span aria-hidden="true">→</span></Link>
        <Link href="/">Back to home</Link>
      </div>
    </main>
  );
}
