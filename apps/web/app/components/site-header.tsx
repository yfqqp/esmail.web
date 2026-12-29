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
const aiLabels: Record<string, { name: string; open: string; closed: string }> = {
  ar: { name: "الذكاء الاصطناعي", open: "مفتوح", closed: "مغلق" },
  en: { name: "AI assistant", open: "Open", closed: "Closed" },
  ru: { name: "ИИ-помощник", open: "Вкл.", closed: "Выкл." }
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
  const [aiOpen, setAiOpen] = useState(false);
  const aiText = aiLabels[locale] ?? aiLabels.en;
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
        <Link className="qam-nav-ai" href={`/${locale}/ai`} aria-current={pathname === `/${locale}/ai` ? "page" : undefined} onClick={closeMenu} aria-label={aiText.name + ": " + (aiOpen ? aiText.open : aiText.closed)}>
          <span className="qam-nav-ai-symbol" aria-hidden="true">✳</span><span>{aiText.name}</span><small className={aiOpen ? "is-open" : "is-closed"}>{aiOpen ? aiText.open : aiText.closed}</small>
        </Link>
        <Link className="qam-nav-brand-link" href={`/${locale}/brand`} aria-current={pathname === `/${locale}/brand` || pathname.startsWith(`/${locale}/brand/`) ? "page" : undefined} onClick={closeMenu}>{brandLabel}</Link>
        <Link className="qam-nav-admin" href={`/${locale}/admin`} aria-current={pathname === `/${locale}/admin` ? "page" : undefined} onClick={closeMenu}>{adminLabel}<span aria-hidden="true">↗</span></Link>
      </nav>
      <LanguageSwitcher locale={locale} />
      <Link className="qam-ai-fab" href={`/${locale}/ai`} aria-label={aiText.name + ": " + (aiOpen ? aiText.open : aiText.closed)}>
        <span aria-hidden="true">✳</span><i className={aiOpen ? "is-open" : "is-closed"} aria-hidden="true" />
      </Link>
      <style jsx>{`
        .qam-nav-ai{min-height:40px;display:inline-flex;align-items:center;gap:7px;padding:5px 10px;border:1px solid #002d6226;border-radius:999px;color:#002d62!important;font-size:11px;white-space:nowrap}
        .qam-nav-ai-symbol{font-size:17px;color:#b00020}
        .qam-nav-ai small{padding:3px 7px;border-radius:999px;font-size:9px;background:#b0002010;color:#9b3040}
        .qam-nav-ai small.is-open{background:#09796912;color:#08735b}
        .qam-nav-ai[aria-current=page]{border-color:#002d6260;background:#002d6208}
        .qam-ai-fab{position:fixed;z-index:60;inset-inline-start:22px;bottom:22px;width:54px;height:54px;display:grid;place-items:center;border:1px solid #002d6238;border-radius:50%;background:#f7f4ec;color:#002d62;box-shadow:0 8px 26px #0e111726}
        .qam-ai-fab span{font-size:25px;line-height:1;color:#b00020}
        .qam-ai-fab i{position:absolute;inset-inline-end:7px;top:7px;width:10px;height:10px;border:2px solid #f7f4ec;border-radius:50%;background:#a33}
        .qam-ai-fab i.is-open{background:#08735b}
        .qam-ai-fab:focus-visible{outline:3px solid #b00020;outline-offset:4px}
        @media(max-width:520px){.qam-ai-fab{inset-inline-start:14px;bottom:14px;width:48px;height:48px}}
      `}</style>
    </header>
  );
}
