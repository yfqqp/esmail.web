import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import ProjectsExplorer from "../../components/projects-explorer";
import ProjectComparison from "../../components/project-comparison";
import { CmsPublicExplorer } from "../../../lib/cms/cms-public-explorer";
import { portfolio, type PortfolioLocale } from "../../../lib/portfolio";
import { siteUrl } from "../../../lib/site";
import { isIndexingAllowed } from "../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../lib/static-page-metadata.mjs";


export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(portfolio, locale)) return {};
  const titles = { ar: "المشاريع", en: "Projects", ru: "Проекты" };
  const descriptions = {
    ar: "نماذج وتجارب إسماعيل المخلافي في الروبوتات والإلكترونيات والأنظمة الذكية.",
    en: "Robotics, electronics and intelligent-system experiments by Esmail Almekhlafi.",
    ru: "Проекты Исмаила Аль-Мехляфи в области робототехники, электроники и интеллектуальных систем."
  };
  return createStaticPageMetadata({ locale: locale as PortfolioLocale, path: "/" + locale + "/projects", title: titles[locale as PortfolioLocale], description: descriptions[locale as PortfolioLocale], siteUrl, indexingAllowed: isIndexingAllowed() });
}

export default async function ProjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!Object.hasOwn(portfolio, raw)) notFound();
  const locale = raw as PortfolioLocale;
  const t = portfolio[locale];
  const nav = [[t.nav.home, "/" + locale], [t.nav.about, "/" + locale + "/about"], [t.nav.projects, "/" + locale + "/projects"], [t.nav.experience, "/" + locale + "/experience"], [t.nav.contact, "/" + locale + "/contact"]] as const;

  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page">
    <SiteHeader locale={locale} nav={nav} />
    <section className="qam-page-intro">
      <p className="qam-eyebrow"><span />{t.projects.eyebrow}</p>
      <h1>{t.projects.title}</h1>
      <p>{t.projects.intro}</p>
    </section>
    <section className="qam-projects-list" aria-labelledby="projects-heading">
      <div className="qam-section-heading"><span>Q / 01—05</span><h2 id="projects-heading">{t.projects.featured}</h2></div>
      <ProjectsExplorer locale={locale} items={t.projects.items} status={t.projects.status} />
    <p className="qam-project-compare-jump"><Link href="#project-comparison">{locale === "ar" ? "تقدر تقارن المشاريع جنباً إلى جنب" : locale === "ru" ? "Сравните проекты рядом" : "Compare projects side by side"} <span aria-hidden="true">↓</span></Link></p>
    </section>
    <section className="qam-cms-public-section" aria-labelledby="published-projects-heading">
      <div className="qam-section-heading"><span>Q / PUBLISHED</span><h2 id="published-projects-heading">{locale === "ar" ? "مشاريع منشورة من لوحة قمرية" : locale === "ru" ? "Опубликованные проекты QAMARIYA" : "Projects published from QAMARIYA"}</h2></div>
      <CmsPublicExplorer locale={locale} type="project" />
    </section>
    <ProjectComparison locale={locale} items={t.projects.items} />
    <aside className="qam-portfolio-note"><span>✳</span><div><h2>{t.projects.noteTitle}</h2><p>{t.projects.note}</p></div></aside>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><nav aria-label={locale === "ar" ? "استكشف المزيد" : locale === "ru" ? "Узнать больше" : "Explore more"} className="qam-related-links"><Link href={"/" + locale + "/experience"}>{t.nav.experience} ↗</Link><Link href={"/" + locale + "/about"}>{t.nav.about} ↗</Link><Link href={"/" + locale + "/contact"}>{t.nav.contact} ↗</Link><Link href={"/" + locale + "/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/" + locale + "/achievements"}>{locale === "ar" ? "الإنجازات" : locale === "ru" ? "Достижения" : "Achievements"} ↗</Link><Link href={"/" + locale + "/social"}>{locale === "ar" ? "حساباتي" : locale === "ru" ? "Мои аккаунты" : "My links"} ↗</Link><Link href={"/" + locale + "/brand"}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/" + locale + "/pages"}>{locale === "ar" ? "الصفحات" : locale === "ru" ? "Страницы" : "Pages"} ↗</Link></nav></footer>
  </main>;
}
