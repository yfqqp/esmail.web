import Link from "next/link";
import { notFound } from "next/navigation";
import { siteUrl } from "../../../lib/site";
import { isIndexingAllowed } from "../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../lib/static-page-metadata.mjs";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { CmsPublicExplorer } from "../../../lib/cms/cms-public-explorer";

const labels = {
  ar: { title: "المقالات", intro: "أفكار وملاحظات وتجارب منشورة حول الهندسة والتقنية والتصميم.", nav: ["الرئيسية", "عنّي", "المشاريع", "المسار", "تواصل"] },
  en: { title: "Articles", intro: "Published ideas, notes and explorations across engineering, technology and design.", nav: ["Home", "About", "Projects", "Experience", "Contact"] },
  ru: { title: "Статьи", intro: "Опубликованные идеи, заметки и исследования в области инженерии, технологий и дизайна.", nav: ["Главная", "Обо мне", "Проекты", "Опыт", "Контакты"] }
} as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(labels, locale)) return {};
  const label = labels[locale as keyof typeof labels];
  return createStaticPageMetadata({ locale: locale as keyof typeof labels, path: "/" + locale + "/articles", title: label.title, description: label.intro, siteUrl, indexingAllowed: isIndexingAllowed() });
}

export default async function ArticlesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(labels, locale)) notFound();
  const code = locale as keyof typeof labels;
  const t = labels[code];
  const nav = [[t.nav[0], "/" + locale], [t.nav[1], "/" + locale + "/about"], [t.nav[2], "/" + locale + "/projects"], [t.nav[3], "/" + locale + "/experience"], [t.nav[4], "/" + locale + "/contact"]] as const;
  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page">
    <SiteHeader locale={code} nav={nav} />
    <section className="qam-page-intro"><p className="qam-eyebrow"><span />Q / JOURNAL</p><h1>{t.title}</h1><p>{t.intro}</p></section>
    <CmsPublicExplorer locale={code} type="article" />
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={code} /><nav aria-label={code === "ar" ? "روابط ذات صلة" : code === "ru" ? "Связанные страницы" : "Related pages"} className="qam-related-links"><Link href={"/" + code + "/projects"}>{t.nav[2]} ↗</Link><Link href={"/" + code + "/experience"}>{t.nav[3]} ↗</Link><Link href={"/" + code + "/contact"}>{t.nav[4]} ↗</Link><Link href={"/" + code + "/achievements"}>{code === "ar" ? "الإنجازات" : code === "ru" ? "Достижения" : "Achievements"} ↗</Link><Link href={"/" + code + "/social"}>{code === "ar" ? "حساباتي" : code === "ru" ? "Мои аккаунты" : "My links"} ↗</Link><Link href={"/" + code + "/brand"}>{code === "ar" ? "هوية قمرية" : code === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/" + code + "/pages"}>{code === "ar" ? "الصفحات" : code === "ru" ? "Страницы" : "Pages"} ↗</Link></nav></footer>
  </main>;
}
