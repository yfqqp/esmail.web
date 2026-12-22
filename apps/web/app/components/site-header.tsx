"use client";

import Link from "next/link";
import { useState } from "react";
import LanguageSwitcher from "./language-switcher";

type NavItem = readonly [string, string];

export default function SiteHeader({
  locale,
  nav,
  homeLabel = "QAMARIYA"
}: {
  locale: string;
  nav: readonly NavItem[];
  homeLabel?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="qam-header">
      <Link className="qam-brand" href={`/${locale}`} aria-label={homeLabel}>
        <img src="https://yfqqp.github.io/esmail.web/assets/brand/emblem-rosette.png" alt="" width="38" height="38" />
        <span><strong>QAMARIYA</strong><small>ESMAIL ALMEKHLAFI</small></span>
      </Link>
      <button
        className="qam-menu-toggle"
        type="button"
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={menuOpen}
        aria-controls="qam-primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span /><span />
      </button>
      <nav id="qam-primary-navigation" className={menuOpen ? "qam-nav qam-nav-open" : "qam-nav"} aria-label="Primary navigation">
        {nav.map(([label, href]) => (
          <Link key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</Link>
        ))}
      </nav>
      <LanguageSwitcher locale={locale} />
    </header>
  );
}