import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { CmsPublicExplorer } from "../../../lib/cms/cms-public-explorer";

const copy = {
  ar: { title: "الإنجازات", intro: "سجل الإنجازات والمشاركات التي تم اعتماد نشرها.", home: "الرئيسية", about: "عنّي", projects: "المشاريع", contact: "تواصل" },
  en: { title: "Achievements", intro: "A record of achievements and participation approved for publication.", home: "Home", about: "About", projects: "Projects", contact: "Contact" },
  ru: { title: "Достижения", intro: "Опубликованные достижения и сведения об участии.", home: "Главная", about: "Обо мне", projects: "Проекты", contact: "Контакты" }
} as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(copy, locale)) return {};
  const t = copy[locale as keyof typeof copy];
  return { title: t.title, description: t.intro, alternates: { canonical: "/" + locale + "/achievements", languages: { ar: "/ar/achievements", en: "/en/achievements", ru: "/ru/achievements" } } };
}

export default async function AchievementsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(copy, locale)) notFound();
  const code = locale as keyof typeof copy;
  const t = copy[code];
  const nav = [[t.home, "/" + code], [t.about, "/" + code + "/about"], [t.projects, "/" + code + "/projects"], [t.contact, "/" + code + "/contact"]] as const;
  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page">
    <SiteHeader locale={code} nav={nav} />
    <section className="qam-page-intro"><p className="qam-eyebrow"><span />Q / RECORD</p><h1>{t.title}</h1><p>{t.intro}</p></section>
    <CmsPublicExplorer locale={code} type="achievement" />
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={code} /><span>{t.title}</span></footer>
  </main>;
}
