"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep diagnostic details in the browser console; never render them to visitors.
    console.error("QAMARIYA application error", error);
  }, [error]);

  return (
    <main className="qam-error-page" role="alert">
      <span className="qam-error-mark" aria-hidden="true">✳</span>
      <p className="qam-eyebrow">QAMARIYA / SOMETHING WENT WRONG</p>
      <h1>We couldn&apos;t load this page.</h1>
      <p>Please try again. If the problem continues, return to the homepage.</p>
      <div className="qam-actions">
        <button className="qam-button qam-button-primary" type="button" onClick={reset}>Try again</button>
        <Link className="qam-button qam-button-quiet" href="/en">Go to homepage</Link>
      </div>
    </main>
  );
}