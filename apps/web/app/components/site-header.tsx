"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import LanguageSwitcher from "./language-switcher";

type NavItem = readonly [string, string];

const navigationLabels: Record<string, { open: string; close: string; nav: string; skip: string }> = {
  ar: { open: "فتح القائمة", close: "إغلاق القائمة", nav: "التنقل الرئيسي", skip: "تجاوز التنقل والانتقال إلى المحتوى" },
  en: { open: "Open navigation", close: "Close navigation", nav: "Primary navigation", skip: "Skip navigation and go to content" },
  ru: { open: "Открыть меню", close: "Закрыть меню", nav: "Основная навигация", skip: "Перейти к основному содержимому" }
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
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const labels = navigationLabels[locale] ?? navigationLabels.en;
  const publicContentLabels: Record<string, readonly NavItem[]> = {
    ar: [["المقالات", `/${locale}/articles`], ["الصفحات", `/${locale}/pages`], ["الإنجازات", `/${locale}/achievements`]],
    en: [["Articles", `/${locale}/articles`], ["Pages", `/${locale}/pages`], ["Achievements", `/${locale}/achievements`]],
    ru: [["Статьи", `/${locale}/articles`], ["Страницы", `/${locale}/pages`], ["Достижения", `/${locale}/achievements`]]
  };
  const navigation = [...nav, ...(publicContentLabels[locale] ?? publicContentLabels.en)];

  useEffect(() => {
    if (!menuOpen) return;

    navRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
        return;
      }

      if (event.key !== "Tab") return;
      const links = Array.from(navRef.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []);
      if (links.length === 0) return;
      const first = links[0];
      const last = links[links.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <header ref={headerRef} className="qam-header">
      <Link className="qam-skip-link" href="#main-content">{labels.skip}</Link>
      <Link className="qam-brand" href={`/${locale}`} aria-label={homeLabel}>
        <Image src="/assets/brand/emblem-rosette.png" alt="" width={38} height={38} />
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
      <nav ref={navRef} id="qam-primary-navigation" className={menuOpen ? "qam-nav qam-nav-open" : "qam-nav"} aria-label={labels.nav}>
        {navigation.map(([label, href]) => {
          const isCurrentPage = !href.includes("#") && (pathname === href || pathname.startsWith(href + "/"));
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
