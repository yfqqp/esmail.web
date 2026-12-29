import Link from "next/link";

export default function NotFound() {
  return (
    <main className="qam-error-page">
      <span className="qam-error-mark" aria-hidden="true">404</span>
      <p className="qam-eyebrow">QAMARIYA / PAGE NOT FOUND</p>
      <h1>This page isn&apos;t here.</h1>
      <p>The address may be incorrect, or the page may have moved.</p>
      <Link className="qam-button qam-button-primary" href="/en">Return to homepage ↗</Link>
    </main>
  );
}