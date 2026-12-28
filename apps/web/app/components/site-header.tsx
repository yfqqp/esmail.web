"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import LanguageSwitcher from "./language-switcher";
import SocialLinksNav from "./social-links-nav";

type NavItem = readonly [string, string];

const navigationLabels: Record<string, { open: string; close: string; nav: string; skip: string; library: string }> = {
  ar: { open: "فتح القائمة", close: "إغلاق القائمة", nav: "التنقل الرئيسي", skip: "تجاوز التنقل والانتقال إلى المحتوى", library: "المكتبة" },
  en: { open: "Open navigation", close: "Close navigation", nav: "Primary navigation", skip: "Skip navigation and go to content", library: "Library" },
  ru: { open: "Открыть меню", close: "Закрыть меню", nav: "Основная навигация", skip: "Перейти к основному содержимому", library: "Материалы" }
};

const libraryLabels: Record<string, readonly NavItem[]> = {
  ar: [["المقالات", "/articles"], ["الصفحات", "/pages"], ["الإنجازات", "/achievements"]],
  en: [["Articles", "/articles"], ["Pages", "/pages"], ["Achievements", "/achievements"]],
  ru: [["Статьи", "/articles"], ["Страницы", "/pages"], ["Достижения", "/achievements"]]
};

const brandLabels: Record<string, string> = { ar: "هوية قمرية", en: "Brand identity", ru: "Фирменный стиль" };
const adminLabels: Record<string, string> = { ar: "دخول الإدارة", en: "Admin sign-in", ru: "Вход администратора" };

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
  const libraryDetailsRef = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const labels = navigationLabels[locale] ?? navigationLabels.en;
  const library = libraryLabels[locale] ?? libraryLabels.en;
  const brandLabel = brandLabels[locale] ?? brandLabels.en;
  const adminLabel = adminLabels[locale] ?? adminLabels.en;
  const libraryIsCurrent = library.some(([, path]) => pathname === `/${locale}${path}` || pathname.startsWith(`/${locale}${path}/`));

  useEffect(() => {
    if (!menuOpen) return;
    navRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        if (libraryDetailsRef.current) libraryDetailsRef.current.open = false;
        toggleRef.current?.focus();
      }
    }
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setMenuOpen(false);
        if (libraryDetailsRef.current) libraryDetailsRef.current.open = false;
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
    if (libraryDetailsRef.current) libraryDetailsRef.current.open = false;
  }, [pathname]);

  function closeMenu() {
    setMenuOpen(false);
    if (libraryDetailsRef.current) libraryDetailsRef.current.open = false;
  }

  return (
    <header ref={headerRef} className="qam-header">
      <Link className="qam-skip-link" href="#main-content">{labels.skip}</Link>
      <Link className="qam-brand" href={`/${locale}`} aria-label={homeLabel}>
        <Image src="/assets/brand/emblem-rosette.svg" alt="" width={38} height={38} priority />
        <span><strong>QAMARIYA</strong><small>ESMAIL ALMEKHLAFI</small></span>
      </Link>
      <button ref={toggleRef} className="qam-menu-toggle" type="button" aria-label={menuOpen ? labels.close : labels.open}
        aria-expanded={menuOpen} aria-controls="qam-primary-navigation" onClick={() => menuOpen ? closeMenu() : setMenuOpen(true)}>
        <span /><span />
      </button>
      <nav ref={navRef} id="qam-primary-navigation" className={menuOpen ? "qam-nav qam-nav-open" : "qam-nav"} aria-label={labels.nav}>
        {nav.map(([label, href]) => {
          const isLocaleHome = href === "/" + locale;
          const isCurrentPage = pathname === href || (!isLocaleHome && pathname.startsWith(href + "/"));
          return <Link key={href} href={href} aria-current={isCurrentPage ? "page" : undefined} onClick={closeMenu}>{label}</Link>;
        })}
        <details ref={libraryDetailsRef} className="qam-nav-group" data-current={libraryIsCurrent ? "true" : undefined}>
          <summary aria-current={libraryIsCurrent ? "page" : undefined}>{labels.library}<span aria-hidden="true">⌄</span></summary>
          <div className="qam-nav-group-panel">
            {library.map(([label, path]) => {
              const href = `/${locale}${path}`;
              const current = pathname === href || pathname.startsWith(href + "/");
              return <Link key={href} href={href} aria-current={current ? "page" : undefined} onClick={closeMenu}>{label}</Link>;
            })}
          </div>
        </details>
        <SocialLinksNav locale={locale} onNavigate={closeMenu} />
        <Link className="qam-nav-brand-link" href={`/${locale}/brand`} aria-current={pathname === `/${locale}/brand` || pathname.startsWith(`/${locale}/brand/`) ? "page" : undefined} onClick={closeMenu}>{brandLabel}</Link>
        <Link className="qam-nav-admin" href={`/${locale}/admin`} aria-current={pathname === `/${locale}/admin` ? "page" : undefined} onClick={closeMenu}>{adminLabel}<span aria-hidden="true">↗</span></Link>
      </nav>
      <LanguageSwitcher locale={locale} />
    </header>
  );
}
