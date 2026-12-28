"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";

type Locale = "ar" | "en" | "ru";
type Item = { id: string; platform: string; displayName: string; username: string; url: string; sortOrder: number };
const labels = {
  ar: { nav: [["الرئيسية","/ar"],["من أنا","/ar/about"],["المشاريع","/ar/projects"],["الخبرة","/ar/experience"]], eyebrow: "QAMARIYA / CONNECT", title: "مساحات أشاركك فيها عملي وأفكاري.", intro: "حساباتي وروابطي العامة. اختر المنصة التي تفضلها للتواصل أو متابعة المشاريع.", empty: "لا توجد حسابات معروضة حاليًا.", failed: "تعذر تحميل الحسابات الآن. حاول مرة أخرى.", retry: "إعادة المحاولة", loading: "جارٍ تحميل الحسابات…", back: "العودة إلى قمرية" },
  en: { nav: [["Home","/en"],["About","/en/about"],["Projects","/en/projects"],["Experience","/en/experience"]], eyebrow: "QAMARIYA / CONNECT", title: "Find me across the places I share my work.", intro: "My public profiles and links. Choose a platform to follow projects or get in touch.", empty: "No public accounts are available yet.", failed: "Accounts could not be loaded. Please try again.", retry: "Try again", loading: "Loading public accounts…", back: "Back to QAMARIYA" },
  ru: { nav: [["Главная","/ru"],["Обо мне","/ru/about"],["Проекты","/ru/projects"],["Опыт","/ru/experience"]], eyebrow: "QAMARIYA / CONNECT", title: "Мои площадки для общения и проектов.", intro: "Публичные профили и ссылки. Выберите платформу, чтобы следить за проектами или связаться со мной.", empty: "Публичных аккаунтов пока нет.", failed: "Не удалось загрузить аккаунты.", retry: "Повторить", loading: "Загрузка аккаунтов…", back: "На главную QAMARIYA" }
} as const;
function SocialPlatformIcon({ platform }: { platform: string }) {
  const base = { width: 25, height: 25, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true as const };
  if (platform === "telegram") return <svg {...base}><path d="M21.7 3.4 18.5 20c-.2 1.2-.9 1.5-1.8.9l-5-3.7-2.4 2.3c-.3.3-.6.6-1.2.6l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L5.7 13.7.8 12.2c-1.1-.3-1.1-1 .2-1.5L20 3.3c.9-.3 1.9.2 1.7.1Z"/></svg>;
  if (platform === "vk") return <svg {...base}><path d="M3 7.2c.1 7 3.7 11.2 10 11.2h.4v-4c2.3.2 4 1.5 4.9 4h3.8c-1-3.4-3-5.2-4.9-6.1 1.9-1.1 3.5-3.2 4.1-6.1h-3.5c-.7 2.4-2.2 4.2-4.4 4.4V6.2h-3.6v8.1C7.5 13.7 6.1 10.8 6 7.2H3Z"/></svg>;
  if (platform === "tellonym") return <svg {...base}><path d="M12 2.2a9.8 9.8 0 1 0 0 19.6 9.8 9.8 0 0 0 0-19.6Zm0 3.1a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Zm0 13.3a6.6 6.6 0 0 1-5.5-3c.1-2.4 3.7-3.7 5.5-3.7s5.4 1.3 5.5 3.7a6.6 6.6 0 0 1-5.5 3Z"/></svg>;
  const marks: Record<string,string> = { github: "GH", instagram: "◎", linkedin: "in", youtube: "▶", x: "𝕏", tiktok: "♪", website: "↗", other: "✳" };
  return <span aria-hidden="true" style={{ fontSize: 20, fontWeight: 800 }}>{marks[platform] ?? "↗"}</span>;
}

export default function SocialLinksView({ locale }: { locale: Locale }) {
  const t = labels[locale];
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/social-links", { cache: "no-store" }).then(async r => {
      if (!r.ok) throw new Error("load");
      const p = await r.json();
      if (active) setItems(Array.isArray(p.data) ? p.data : []);
    }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  const nav = t.nav as readonly (readonly [string,string])[];
  return <main id="main-content" tabIndex={-1} className="qam-page qam-social-page" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
    <SiteHeader locale={locale} nav={nav}/>
    <section style={{ maxWidth: 1120, margin: "0 auto", padding: "clamp(56px,9vw,110px) clamp(20px,5vw,64px) 90px" }}>
      <p className="qam-eyebrow"><span/>{t.eyebrow}</p>
      <h1 style={{ maxWidth: "14ch", fontSize: "clamp(2.6rem,6vw,5.4rem)" }}>{t.title}</h1>
      <p style={{ maxWidth: 650, marginTop: 22, color: "#5b6470", lineHeight: 1.9 }}>{t.intro}</p>
      {loading ? <p role="status" style={{ marginTop: 42 }}>{t.loading}</p> : failed ? <div role="alert" style={{ marginTop: 42, color: "#b00020" }}><p>{t.failed}</p><button type="button" onClick={() => { setFailed(false); setLoading(true); setAttempt(value => value + 1); }} style={{ minHeight: 44, marginTop: 12, padding: "0 18px", border: "1px solid currentColor", borderRadius: 999, background: "transparent", color: "inherit", cursor: "pointer" }}>{t.retry} ↻</button></div> : items.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,250px),1fr))", gap: 14, marginTop: 42 }}>
        {items.map(item => <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 16, minHeight: 112, padding: 20, border: "1px solid #d9dedf", borderRadius: 18, background: "rgba(255,255,255,.55)", transition: "transform .2s ease, border-color .2s ease" }}>
          <span aria-hidden="true" style={{ width: 52, height: 52, display: "grid", placeItems: "center", flex: "0 0 auto", borderRadius: 16, background: "#002d62", color: "#fff" }}><SocialPlatformIcon platform={item.platform}/></span>
          <span style={{ display: "grid", gap: 5, minWidth: 0 }}><strong>{item.displayName}</strong><span style={{ color: "#667085", fontSize: 13, overflowWrap: "anywhere" }}>{item.username}</span></span><span aria-hidden="true" style={{ marginInlineStart: "auto", color: "#b00020" }}>↗</span>
        </a>)}
      </div> : <p style={{ marginTop: 42, padding: 22, border: "1px dashed #c8cdd3", borderRadius: 16, color: "#667085" }}>{t.empty}</p>}
      <Link href={"/" + locale} style={{ display: "inline-flex", marginTop: 38, color: "#002d62" }}>{t.back} ↗</Link>
    </section>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale}/><nav aria-label={locale === "ar" ? "روابط ذات صلة" : locale === "ru" ? "Связанные страницы" : "Related pages"} className="qam-related-links"><Link href={"/"+locale+"/about"}>{locale === "ar" ? "عنّي" : locale === "ru" ? "Обо мне" : "About"} ↗</Link><Link href={"/"+locale+"/projects"}>{locale === "ar" ? "المشاريع" : locale === "ru" ? "Проекты" : "Projects"} ↗</Link><Link href={"/"+locale+"/contact"}>{locale === "ar" ? "تواصل" : locale === "ru" ? "Контакты" : "Contact"} ↗</Link><Link href={"/"+locale+"/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/"+locale+"/brand"}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/"+locale+"/experience"}>{locale === "ar" ? "المسار" : locale === "ru" ? "Опыт" : "Experience"} ↗</Link></nav></footer>
  </main>;
}
