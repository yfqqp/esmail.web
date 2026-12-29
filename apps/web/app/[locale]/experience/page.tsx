import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { portfolio, type PortfolioLocale } from "../../../lib/portfolio";
import { siteUrl } from "../../../lib/site";
import { isIndexingAllowed } from "../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../lib/static-page-metadata.mjs";
import CertificateGallery from "../../components/certificate-gallery";
import { CmsPublicExplorer } from "../../../lib/cms/cms-public-explorer";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(portfolio, locale)) return {};
  const titles = { ar: "المسار والإنجازات", en: "Experience & achievements", ru: "Опыт и достижения" };
  const descriptions = {
    ar: "المسار التعليمي ومشاركات الروبوتات والإنجازات لإسماعيل المخلافي.",
    en: "The learning journey, robotics competitions and achievements of Esmail Almekhlafi.",
    ru: "Образовательный путь, конкурсы по робототехнике и достижения Исмаила Аль-Мехляфи."
  };
  const code = locale as PortfolioLocale;
  return createStaticPageMetadata({ locale: code, path: "/" + locale + "/experience", title: titles[code], description: descriptions[code], siteUrl, indexingAllowed: isIndexingAllowed() });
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
    <section className="qam-cms-public-section" aria-labelledby="published-experience-heading">
      <div className="qam-section-heading"><span>Q / PUBLISHED</span><h2 id="published-experience-heading">{locale === "ar" ? "محطات منشورة" : locale === "ru" ? "Опубликованные материалы об опыте" : "Published experience"}</h2></div>
      <CmsPublicExplorer locale={locale} type="experience" />
    </section>
    <section className="qam-timeline-section">
      <div className="qam-section-heading"><span>Q / JOURNEY</span><h2>{locale === "ar" ? "محطات بارزة" : locale === "ru" ? "Основные этапы" : "Selected milestones"}</h2></div>
      <ol className="qam-timeline">
        {t.experience.timeline.map((item, index) => <li key={item.date + item.title}>
          <div className="qam-timeline-marker" aria-hidden="true">{String(index + 1).padStart(2, "0")}</div>
          <div className="qam-timeline-content"><time>{item.date}</time><h3>{item.achievementSlug ? <Link className="qam-timeline-achievement-link" href={"/" + locale + "/achievements/" + item.achievementSlug}>{item.title} ↗</Link> : item.title}</h3><p>{item.description}</p></div>
        </li>)}
      </ol>
    </section>
    <section className="qam-skills-section">
      <div className="qam-section-heading"><span>Q / PRACTICE</span><h2>{t.experience.skillsTitle}</h2></div>
      <ul className="qam-skill-grid">{t.experience.skills.map((skill, index) => <li key={skill}><span>{String(index + 1).padStart(2, "0")}</span>{skill}</li>)}</ul>
    </section>
    <section id="achievement-documents" className="qam-achievements-section" aria-labelledby="qam-achievements-title">
      <div className="qam-section-heading">
        <span>Q / RECOGNITION</span>
        <h2 id="qam-achievements-title">{locale === "ar" ? "شهادات ووثائق الإنجاز" : locale === "ru" ? "Сертификаты и награды" : "Certificates & recognition"}</h2>
        <p>{locale === "ar" ? "مجموعة من الوثائق التي توثّق المشاركات والإنجازات التعليمية." : locale === "ru" ? "Документы, подтверждающие участие и учебные достижения." : "A collection of documents recording educational participation and achievements."}</p>
      </div>
      <CertificateGallery locale={locale} kind="achievement" count={12} />
      <p className="qam-certificate-disclaimer">{locale === "ar" ? "تُعرض الوثائق كما هي دون إعادة صياغة محتواها أو إضافة تفاصيل غير ظاهرة فيها. اضغط على أي وثيقة لعرضها هنا والتنقّل بين الوثائق." : locale === "ru" ? "Документы показаны без изменения содержания и без добавления неподтверждённых сведений. Откройте документ в галерее и переходите между изображениями." : "Documents are shown without rewriting their contents or adding unverified details. Select any item to view it here and move between documents."}</p>
    </section>
    <section className="qam-achievements-section qam-courses-section" aria-labelledby="qam-courses-title">
      <div className="qam-section-heading">
        <span>Q / CONTINUOUS LEARNING</span>
        <h2 id="qam-courses-title">{locale === "ar" ? "الدورات والتعلّم المستمر" : locale === "ru" ? "Курсы и непрерывное обучение" : "Courses & continuous learning"}</h2>
        <p>{locale === "ar" ? "وثائق الدورات التي توثّق مسار التعلّم وتطوير المهارات." : locale === "ru" ? "Документы о курсах, отражающие обучение и развитие навыков." : "Course documents that record learning and ongoing skill development."}</p>
      </div>
      <CertificateGallery locale={locale} kind="course" count={7} />
      <p className="qam-certificate-disclaimer">{locale === "ar" ? "تُعرض الشهادات الأصلية دون إضافة أسماء دورات أو جهات غير موثّقة. اضغط على أي شهادة لعرضها والتنقّل بينها." : locale === "ru" ? "Оригиналы сертификатов показаны без добавления неподтверждённых названий курсов или организаций. Откройте сертификат в галерее и переходите между изображениями." : "Original certificates are shown without adding unverified course or provider names. Select a certificate to view it and move between items."}</p>
    </section>
    <div className="qam-experience-actions">
      <Link className="qam-button qam-button-primary" href={"/" + locale + "/projects"}>{locale === "ar" ? "استكشف المشاريع" : locale === "ru" ? "Смотреть проекты" : "Explore projects"} ↗</Link>
      <Link className="qam-button qam-button-quiet" href={"/" + locale + "/contact"}>{t.nav.contact} ↗</Link>
    </div>
    <aside className="qam-portfolio-note"><span>i</span><p>{t.experience.note}</p></aside>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><nav aria-label={locale === "ar" ? "روابط ذات صلة" : locale === "ru" ? "Связанные страницы" : "Related pages"} className="qam-related-links"><Link href={"/" + locale + "/achievements"}>{locale === "ar" ? "الإنجازات" : locale === "ru" ? "Достижения" : "Achievements"} ↗</Link><Link href={"/" + locale + "/about"}>{t.nav.about} ↗</Link><Link href={"/" + locale + "/contact"}>{t.nav.contact} ↗</Link><Link href={"/" + locale + "/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/" + locale + "/social"}>{locale === "ar" ? "حساباتي" : locale === "ru" ? "Мои аккаунты" : "My links"} ↗</Link><Link href={"/" + locale + "/brand"}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/" + locale + "/pages"}>{locale === "ar" ? "الصفحات" : locale === "ru" ? "Страницы" : "Pages"} ↗</Link></nav></footer>
  </main>;
}
