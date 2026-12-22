import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { portfolio, type PortfolioLocale } from "../../../lib/portfolio";
import { siteUrl } from "../../../lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(portfolio, locale)) return {};
  const titles = { ar: "المسار والإنجازات", en: "Experience & achievements", ru: "Опыт и достижения" };
  const descriptions = {
    ar: "المسار التعليمي ومشاركات الروبوتات والإنجازات لإسماعيل المخلافي.",
    en: "The learning journey, robotics competitions and achievements of Esmail Almekhlafi.",
    ru: "Образовательный путь, конкурсы по робототехнике и достижения Исмаила Аль-Мехляфи."
  };
  const title = titles[locale as PortfolioLocale];
  const description = descriptions[locale as PortfolioLocale];
  return {
    title,
    description,
    alternates: { canonical: "/" + locale + "/experience", languages: { ar: "/ar/experience", en: "/en/experience", ru: "/ru/experience", "x-default": "/en/experience" } },
    openGraph: {
      title,
      description,
      url: siteUrl + "/" + locale + "/experience",
      type: "website",
      locale: locale === "ar" ? "ar_SA" : locale === "ru" ? "ru_RU" : "en_US"
    },
    twitter: { card: "summary_large_image", title, description }
  };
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
    <section className="qam-achievements-section" aria-labelledby="qam-achievements-title">
      <div className="qam-section-heading">
        <span>Q / RECOGNITION</span>
        <h2 id="qam-achievements-title">{locale === "ar" ? "شهادات ووثائق الإنجاز" : locale === "ru" ? "Сертификаты и награды" : "Certificates & recognition"}</h2>
        <p>{locale === "ar" ? "مجموعة من الوثائق التي توثّق المشاركات والإنجازات التعليمية." : locale === "ru" ? "Документы, подтверждающие участие и учебные достижения." : "A collection of documents recording educational participation and achievements."}</p>
      </div>
      <div className="qam-certificate-grid">
        {Array.from({ length: 12 }, (_, index) => {
          const number = String(index + 1).padStart(2, "0");
          const label = locale === "ar" ? "وثيقة إنجاز" : locale === "ru" ? "Документ о достижении" : "Achievement document";
          const src = "/assets/achievements/cert" + (index + 1) + ".webp";
          return (
            <a className="qam-certificate-card" href={src} target="_blank" rel="noreferrer" key={number} aria-label={label + " " + number}>
              <div className="qam-certificate-image">
                <img src={src} alt={label + " " + number} loading="lazy" decoding="async" />
                <span aria-hidden="true">↗</span>
              </div>
              <div className="qam-certificate-caption"><span>{number}</span><strong>{label}</strong></div>
            </a>
          );
        })}
      </div>
      <p className="qam-certificate-disclaimer">{locale === "ar" ? "تُعرض الوثائق كما هي دون إعادة صياغة محتواها أو إضافة تفاصيل غير ظاهرة فيها. اضغط على أي وثيقة لفتحها بحجمها الكامل." : locale === "ru" ? "Документы показаны без изменения содержания и без добавления неподтверждённых сведений. Нажмите на документ, чтобы открыть его в полном размере." : "Documents are shown without rewriting their contents or adding unverified details. Select any item to open it at full size."}</p>
    </section>
    <section className="qam-achievements-section qam-courses-section" aria-labelledby="qam-courses-title">
      <div className="qam-section-heading">
        <span>Q / CONTINUOUS LEARNING</span>
        <h2 id="qam-courses-title">{locale === "ar" ? "الدورات والتعلّم المستمر" : locale === "ru" ? "Курсы и непрерывное обучение" : "Courses & continuous learning"}</h2>
        <p>{locale === "ar" ? "وثائق الدورات التي توثّق مسار التعلّم وتطوير المهارات." : locale === "ru" ? "Документы о курсах, отражающие обучение и развитие навыков." : "Course documents that record learning and ongoing skill development."}</p>
      </div>
      <div className="qam-certificate-grid qam-course-grid">
        {Array.from({ length: 7 }, (_, index) => {
          const number = String(index + 1).padStart(2, "0");
          const label = locale === "ar" ? "شهادة دورة" : locale === "ru" ? "Сертификат курса" : "Course certificate";
          const src = "/assets/courses/course" + (index + 1) + ".webp";
          return (
            <a className="qam-certificate-card" href={src} target="_blank" rel="noreferrer" key={number} aria-label={label + " " + number}>
              <div className="qam-certificate-image">
                <img src={src} alt={label + " " + number} loading="lazy" decoding="async" />
                <span aria-hidden="true">↗</span>
              </div>
              <div className="qam-certificate-caption"><span>{number}</span><strong>{label}</strong></div>
            </a>
          );
        })}
      </div>
      <p className="qam-certificate-disclaimer">{locale === "ar" ? "تُعرض الشهادات الأصلية دون إضافة أسماء دورات أو جهات غير موثّقة. اضغط على أي شهادة لفتحها كاملة." : locale === "ru" ? "Оригиналы сертификатов показаны без добавления неподтверждённых названий курсов или организаций. Нажмите, чтобы открыть документ полностью." : "Original certificates are shown without adding unverified course or provider names. Select a certificate to open it in full."}</p>
    </section>
    <div className="qam-experience-actions">
      <Link className="qam-button qam-button-primary" href={"/" + locale + "/projects"}>{locale === "ar" ? "استكشف المشاريع" : locale === "ru" ? "Смотреть проекты" : "Explore projects"} ↗</Link>
      <Link className="qam-button qam-button-quiet" href={"/" + locale + "/contact"}>{t.nav.contact} ↗</Link>
    </div>
    <aside className="qam-portfolio-note"><span>i</span><p>{t.experience.note}</p></aside>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><Link href={"/" + locale + "/projects"}>{t.nav.projects} ↗</Link></footer>
  </main>;
}
