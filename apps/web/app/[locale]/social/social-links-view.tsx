"use client";

import { SocialPlatformIcon } from "../../../components/social-platform-icon";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";

type Locale = "ar" | "en" | "ru";
type Item = { id: string; platform: string; displayName: string; username: string; url: string; sortOrder: number };
const platformNames: Record<string, string> = { github: "GitHub", instagram: "Instagram", linkedin: "LinkedIn", telegram: "Telegram", youtube: "YouTube", x: "X", tiktok: "TikTok", vk: "VK", tellonym: "Tellonym", website: "Website", other: "Other" };
function isSafeExternalUrl(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password; }
  catch { return false; }
}
const labels = {
  ar: { nav: [["الرئيسية","/ar"],["من أنا","/ar/about"],["المشاريع","/ar/projects"],["الخبرة","/ar/experience"]], eyebrow: "QAMARIYA / CONNECT", title: "مساحات أشاركك فيها عملي وأفكاري.", intro: "حساباتي وروابطي العامة. اختر المنصة التي تفضلها للتواصل أو متابعة المشاريع.", empty: "لا توجد حسابات معروضة حاليًا.", failed: "تعذر تحميل الحسابات الآن. حاول مرة أخرى.", retry: "إعادة المحاولة", loading: "جارٍ تحميل الحسابات…", back: "العودة إلى قمرية", search: "ابحث بالاسم أو اسم المستخدم أو المنصة", all: "الكل", noMatches: "لا توجد حسابات تطابق بحثك.", clear: "مسح البحث" },
  en: { nav: [["Home","/en"],["About","/en/about"],["Projects","/en/projects"],["Experience","/en/experience"]], eyebrow: "QAMARIYA / CONNECT", title: "Find me across the places I share my work.", intro: "My public profiles and links. Choose a platform to follow projects or get in touch.", empty: "No public accounts are available yet.", failed: "Accounts could not be loaded. Please try again.", retry: "Try again", loading: "Loading public accounts…", back: "Back to QAMARIYA", search: "Search by name, username or platform", all: "All", noMatches: "No accounts match your search.", clear: "Clear search" },
  ru: { nav: [["Главная","/ru"],["Обо мне","/ru/about"],["Проекты","/ru/projects"],["Опыт","/ru/experience"]], eyebrow: "QAMARIYA / CONNECT", title: "Мои площадки для общения и проектов.", intro: "Публичные профили и ссылки. Выберите платформу, чтобы следить за проектами или связаться со мной.", empty: "Публичных аккаунтов пока нет.", failed: "Не удалось загрузить аккаунты.", retry: "Повторить", loading: "Загрузка аккаунтов…", back: "На главную QAMARIYA", search: "Поиск по имени, логину или платформе", all: "Все", noMatches: "По вашему запросу аккаунты не найдены.", clear: "Очистить поиск" }
} as const;

export default function SocialLinksView({ locale }: { locale: Locale }) {
  const t = labels[locale];
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  useEffect(() => {
    let active = true;
    fetch("/api/social-links", { cache: "no-store" }).then(async r => {
      if (!r.ok) throw new Error("load");
      const p = await r.json();
      if (active) setItems(Array.isArray(p.data) ? p.data : []);
    }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  const publicItems = items.filter(item => isSafeExternalUrl(item.url));
  const availablePlatforms = Array.from(new Set(publicItems.map(item => item.platform)));
  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
  const filteredItems = publicItems.filter(item => {
    const matchesPlatform = platformFilter === "all" || item.platform === platformFilter;
    const searchable = [item.displayName, item.username, item.platform, platformNames[item.platform] ?? ""].join(" ").toLocaleLowerCase(locale);
    return matchesPlatform && (!normalizedQuery || searchable.includes(normalizedQuery));
  });
  const nav = t.nav as readonly (readonly [string,string])[];
  return <main id="main-content" tabIndex={-1} className="qam-page qam-social-page" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
    <SiteHeader locale={locale} nav={nav}/>
    <section style={{ maxWidth: 1120, margin: "0 auto", padding: "clamp(56px,9vw,110px) clamp(20px,5vw,64px) 90px" }}>
      <p className="qam-eyebrow"><span/>{t.eyebrow}</p>
      <h1 style={{ maxWidth: "14ch", fontSize: "clamp(2.6rem,6vw,5.4rem)" }}>{t.title}</h1>
      <p style={{ maxWidth: 650, marginTop: 22, color: "#5b6470", lineHeight: 1.9 }}>{t.intro}</p>
      {loading ? <p role="status" style={{ marginTop: 42 }}>{t.loading}</p> : failed ? <div role="alert" style={{ marginTop: 42, color: "#b00020" }}><p>{t.failed}</p><button type="button" onClick={() => { setFailed(false); setLoading(true); setAttempt(value => value + 1); }} style={{ minHeight: 44, marginTop: 12, padding: "0 18px", border: "1px solid currentColor", borderRadius: 999, background: "transparent", color: "inherit", cursor: "pointer" }}>{t.retry} ↻</button></div> : publicItems.length ? <>
        <label style={{ display: "grid", gap: 7, marginTop: 38, color: "#344054", fontSize: 13 }}>
          <span>{t.search}</span>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t.search} style={{ width: "100%", minHeight: 48, padding: "0 15px", border: "1px solid #d9dedf", borderRadius: 14, background: "rgba(255,255,255,.7)", color: "#0e1117" }} />
        </label>
        <div role="group" aria-label={t.all} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
          {[["all", t.all] as const, ...availablePlatforms.map(platform => [platform, platformNames[platform] ?? platform] as const)].map(([value, label]) => <button key={value} type="button" aria-pressed={platformFilter === value} onClick={() => setPlatformFilter(value)} style={{ minHeight: 36, padding: "0 13px", border: "1px solid " + (platformFilter === value ? "#002d62" : "#d9dedf"), borderRadius: 999, background: platformFilter === value ? "#002d62" : "transparent", color: platformFilter === value ? "#fff" : "#344054", cursor: "pointer", fontSize: 12 }}>{label}</button>)}
        </div>
        <p aria-live="polite" style={{ marginTop: 12, color: "#667085", fontSize: 12 }}>{filteredItems.length} / {publicItems.length}</p>
        {filteredItems.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,250px),1fr))", gap: 14, marginTop: 22 }}>
        {filteredItems.map(item => <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 16, minHeight: 112, padding: 20, border: "1px solid #d9dedf", borderRadius: 18, background: "rgba(255,255,255,.55)", transition: "transform .2s ease, border-color .2s ease" }}>
          <span aria-hidden="true" style={{ width: 52, height: 52, display: "grid", placeItems: "center", flex: "0 0 auto", borderRadius: 16, background: "#002d62", color: "#fff" }}><SocialPlatformIcon platform={item.platform} size={25}/></span>
          <span style={{ display: "grid", gap: 5, minWidth: 0 }}><small style={{ color: "#097969", fontSize: 10, letterSpacing: ".08em" }}>{platformNames[item.platform] ?? "Website"}</small><strong>{item.displayName}</strong><span style={{ color: "#667085", fontSize: 13, overflowWrap: "anywhere" }}>{item.username}</span></span><span aria-hidden="true" style={{ marginInlineStart: "auto", color: "#b00020" }}>↗</span>
        </a>)}
      </div> : <div role="status" style={{ marginTop: 22, padding: 24, border: "1px dashed #c8cdd3", borderRadius: 16, color: "#667085" }}><p>{t.noMatches}</p><button type="button" onClick={() => { setQuery(""); setPlatformFilter("all"); }} style={{ marginTop: 10, padding: "8px 12px", border: 0, borderRadius: 999, background: "#002d62", color: "#fff", cursor: "pointer" }}>{t.clear}</button></div>}
      </> : <p style={{ marginTop: 42, padding: 22, border: "1px dashed #c8cdd3", borderRadius: 16, color: "#667085" }}>{t.empty}</p>}
      <Link href={"/" + locale} style={{ display: "inline-flex", marginTop: 38, color: "#002d62" }}>{t.back} ↗</Link>
    </section>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale}/><nav aria-label={locale === "ar" ? "روابط ذات صلة" : locale === "ru" ? "Связанные страницы" : "Related pages"} className="qam-related-links"><Link href={"/"+locale+"/about"}>{locale === "ar" ? "عنّي" : locale === "ru" ? "Обо мне" : "About"} ↗</Link><Link href={"/"+locale+"/projects"}>{locale === "ar" ? "المشاريع" : locale === "ru" ? "Проекты" : "Projects"} ↗</Link><Link href={"/"+locale+"/contact"}>{locale === "ar" ? "تواصل" : locale === "ru" ? "Контакты" : "Contact"} ↗</Link><Link href={"/"+locale+"/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/"+locale+"/brand"}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/"+locale+"/experience"}>{locale === "ar" ? "المسار" : locale === "ru" ? "Опыт" : "Experience"} ↗</Link></nav></footer>
  </main>;
}
