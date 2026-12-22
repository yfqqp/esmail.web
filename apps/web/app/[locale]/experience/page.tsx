import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import { portfolio, type PortfolioLocale } from "../../../lib/portfolio";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(portfolio, locale)) return {};
  const titles = { ar: "المسار والإنجازات", en: "Experience & achievements", ru: "Опыт и достижения" };
  const descriptions = {
    ar: "المسار التعليمي ومشاركات الروبوتات والإنجازات لإسماعيل المخلافي.",
    en: "The learning journey, robotics competitions and achievements of Esmail Almekhlafi.",
    ru: "Образовательный путь, конкурсы по робототехнике и достижения Исмаила Аль-Мехляфи."
  };
  return { title: titles[locale as PortfolioLocale], description: descriptions[locale as PortfolioLocale], alternates: { canonical: "/" + locale + "/experience", languages: { ar: "/ar/experience", en: "/en/experience", ru: "/ru/experience", "x-default": "/en/experience" } } };
}

export default async function ExperiencePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!Object.hasOwn(portfolio, raw)) notFound();
  const locale = raw as PortfolioLocale;
  const t = portfolio[locale];
  const nav = [[t.nav.home, "/" + locale], [t.nav.about, "/" + locale + "/about"], [t.nav.projects, "/" + locale + "/projects"], [t.nav.contact, "/" + locale + "/contact"]] as const;

  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page">
    <SiteHeader locale={locale} nav={nav} />
    <section className="qam-page-intro">
      <p className="qam-eyebrow"><span />{t.experience.eyebrow}</p>
      <h1>{t.experience.title}</h1>
      <p>{t.experience.intro}</p>
    </section>
    <section className="qam-timeline-section">
      <div className="qam-section-heading"><span>Q / JOURNEY</span><h2>{locale === "ar" ? "محطات بارزة" : locale === "ru" ? "Основные этапы" : "Selected milestones"}</h2></div>
      <ol className="qam-timeline">
        {t.experience.timeline.map((item, index) => <li key={item.date + item.title}>
          <div className="qam-timeline-marker" aria-hidden="true">{String(index + 1).padStart(2, "0")}</div>
          <div className="qam-timeline-content"><time>{item.date}</time><h3>{item.title}</h3><p>{item.description}</p></div>
        </li>)}
      </ol>
    </section>
    <section className="qam-skills-section">
      <div className="qam-section-heading"><span>Q / PRACTICE</span><h2>{t.experience.skillsTitle}</h2></div>
      <ul className="qam-skill-grid">{t.experience.skills.map((skill, index) => <li key={skill}><span>{String(index + 1).padStart(2, "0")}</span>{skill}</li>)}</ul>
    </section>
    <aside className="qam-portfolio-note"><span>i</span><p>{t.experience.note}</p></aside>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><Link href={"/" + locale + "/projects"}>{t.nav.projects} ↗</Link></footer>
  </main>;
}
