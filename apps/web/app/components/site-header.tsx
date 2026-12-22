"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import LanguageSwitcher from "./language-switcher";

type NavItem = readonly [string, string];

const navigationLabels: Record<string, { open: string; close: string; nav: string }> = {
  ar: { open: "فتح القائمة", close: "إغلاق القائمة", nav: "التنقل الرئيسي" },
  en: { open: "Open navigation", close: "Close navigation", nav: "Primary navigation" },
  ru: { open: "Открыть меню", close: "Закрыть меню", nav: "Основная навигация" }
};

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
  const toggleRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const labels = navigationLabels[locale] ?? navigationLabels.en;

  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <header className="qam-header">
      <Link className="qam-brand" href={`/${locale}`} aria-label={homeLabel}>
        <img src="/assets/brand/emblem-rosette.png" alt="" width="38" height="38" />
        <span><strong>QAMARIYA</strong><small>ESMAIL ALMEKHLAFI</small></span>
      </Link>
      <button
        ref={toggleRef}
        className="qam-menu-toggle"
        type="button"
        aria-label={menuOpen ? labels.close : labels.open}
        aria-expanded={menuOpen}
        aria-controls="qam-primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span /><span />
      </button>
      <nav id="qam-primary-navigation" className={menuOpen ? "qam-nav qam-nav-open" : "qam-nav"} aria-label={labels.nav}>
        {nav.map(([label, href]) => {
          const isCurrentPage = pathname === href.split("#")[0];
          return (
            <Link
              key={href}
              href={href}
              aria-current={isCurrentPage ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <LanguageSwitcher locale={locale} />
    </header>
  );
}
