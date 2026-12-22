import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { portfolio, type PortfolioLocale } from "../../../lib/portfolio";

const projectSlugs = ["smart-tank", "smart-farm", "doctor-assistant-robot", "safe-home", "autonomous-navigation-robot"] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(portfolio, locale)) return {};
  const titles = { ar: "المشاريع", en: "Projects", ru: "Проекты" };
  const descriptions = {
    ar: "نماذج وتجارب إسماعيل المخلافي في الروبوتات والإلكترونيات والأنظمة الذكية.",
    en: "Robotics, electronics and intelligent-system experiments by Esmail Almekhlafi.",
    ru: "Проекты Исмаила Аль-Мехляфи в области робототехники, электроники и интеллектуальных систем."
  };
  return { title: titles[locale as PortfolioLocale], description: descriptions[locale as PortfolioLocale], alternates: { canonical: "/" + locale + "/projects", languages: { ar: "/ar/projects", en: "/en/projects", ru: "/ru/projects", "x-default": "/en/projects" } } };
}

export default async function ProjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!Object.hasOwn(portfolio, raw)) notFound();
  const locale = raw as PortfolioLocale;
  const t = portfolio[locale];
  const nav = [[t.nav.home, "/" + locale], [t.nav.about, "/" + locale + "/about"], [t.nav.experience, "/" + locale + "/experience"], [t.nav.contact, "/" + locale + "/contact"]] as const;

  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page">
    <SiteHeader locale={locale} nav={nav} />
    <section className="qam-page-intro">
      <p className="qam-eyebrow"><span />{t.projects.eyebrow}</p>
      <h1>{t.projects.title}</h1>
      <p>{t.projects.intro}</p>
    </section>
    <section className="qam-projects-list" aria-labelledby="projects-heading">
      <div className="qam-section-heading"><span>Q / 01—05</span><h2 id="projects-heading">{t.projects.featured}</h2></div>
      {t.projects.items.map((project, index) => <article className="qam-project-card" key={project.number}>
        <div className="qam-project-index">{project.number}</div>
        <div className="qam-project-main">
          <p className="qam-project-category">{project.category}</p>
          <h2><Link href={"/" + locale + "/projects/" + projectSlugs[index]}>{project.name} ↗</Link></h2>
          <p className="qam-project-summary">{project.summary}</p>
          <Link className="qam-project-open" href={"/" + locale + "/projects/" + projectSlugs[index]}>{locale === "ar" ? "اقرأ دراسة المشروع" : locale === "ru" ? "Открыть описание проекта" : "Read project case study"} ↗</Link>
          <div className="qam-project-details">
            <div><h3>{locale === "ar" ? "التحدي" : locale === "ru" ? "Задача" : "Challenge"}</h3><p>{project.challenge}</p></div>
            <div><h3>{locale === "ar" ? "النهج" : locale === "ru" ? "Подход" : "Approach"}</h3><p>{project.approach}</p></div>
            <div><h3>{locale === "ar" ? "النتيجة" : locale === "ru" ? "Результат" : "Outcome"}</h3><p>{project.outcome}</p></div>
          </div>
          <ul className="qam-tags">{project.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
        </div>
        <div className="qam-project-status">{t.projects.status}</div>
      </article>)}
    </section>
    <aside className="qam-portfolio-note"><span>✳</span><div><h2>{t.projects.noteTitle}</h2><p>{t.projects.note}</p></div></aside>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><Link href={"/" + locale + "/contact"}>{t.nav.contact} ↗</Link></footer>
  </main>;
}
