import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../../components/site-header";
import LegalFooterLinks from "../../../components/legal-footer-links";
import ProjectCaseStudyNavigation from "../../../components/project-case-study-navigation";
import { portfolio, type PortfolioLocale } from "../../../../lib/portfolio";
import { siteUrl } from "../../../../lib/site";
import { isIndexingAllowed } from "../../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../../lib/static-page-metadata.mjs";
import { CmsPublicDetail } from "../../../../lib/cms/cms-public-detail";
import { getCmsPublicMetadata } from "../../../../lib/cms/cms-public-metadata";
import { getCmsPublicContent } from "../../../../lib/cms/cms-public-content";

const slugs = ["smart-tank","smart-farm","doctor-assistant-robot","safe-home","autonomous-navigation-robot"] as const;
type ProjectSlug = (typeof slugs)[number];

// Unknown published CMS projects are resolved at request time via an uncached API fetch.
export const dynamic = "force-dynamic";

const copy = {
  ar: {
    back: "جميع المشاريع", overview: "نظرة عامة", challenge: "التحدي", approach: "كيف بُنيت الفكرة", outcome: "ما الذي توضحه التجربة", sections: "انتقل إلى القسم",
    process: "منهج العمل", processBody: "بدأ العمل بتحديد المهمة الأساسية، ثم تقسيمها إلى مدخلات وقرارات واستجابة يمكن اختبارها. هذا الوصف يشرح النموذج التعليمي كما هو، ولا يفترض وجود مواصفات أو نتائج لم يتم توثيقها.",
    scope: "نطاق المشروع", scopeBody: "هذا العمل نموذج أولي أو تصور تعليمي، وليس منتجاً تجارياً جاهزاً. التفاصيل المعروضة تقتصر على الفكرة والمكونات والنهج المعروف.",
    next: "الخطوة التالية", nextBody: "الخطوة المنطقية التالية هي توثيق نسخة البناء الفعلية بالصور والمخططات ونتائج الاختبار، ثم مقارنة الأداء بالهدف الأصلي قبل إضافة مزايا جديدة.",
    status: "نموذج أولي / تجربة تعليمية", contact: "ناقش مشروعاً مشابهاً"
  },
  en: {
    back: "All projects", overview: "Overview", challenge: "The challenge", approach: "How the concept works", outcome: "What the experiment demonstrates", sections: "On this page",
    process: "Working approach", processBody: "The work starts by defining the core task, then separating it into inputs, decisions and a response that can be tested. This describes the educational concept without claiming undocumented specifications or results.",
    scope: "Project scope", scopeBody: "This is a prototype or learning concept, not a production-ready commercial product. The page is intentionally limited to the known idea, components and approach.",
    next: "Next iteration", nextBody: "The next useful step is to document the actual build with photographs, diagrams and test results, then compare observed performance with the original goal before expanding the feature set.",
    status: "Prototype / learning project", contact: "Discuss a similar project"
  },
  ru: {
    back: "Все проекты", overview: "Обзор", challenge: "Задача", approach: "Принцип работы", outcome: "Результат эксперимента", sections: "Разделы страницы",
    process: "Подход к работе", processBody: "Сначала определяется основная задача, затем она разделяется на входные данные, решения и проверяемую реакцию. Описание отражает учебную концепцию и не заявляет неподтверждённые характеристики или результаты.",
    scope: "Границы проекта", scopeBody: "Это прототип или учебная концепция, а не готовый коммерческий продукт. Страница содержит только известную идею, компоненты и подход.",
    next: "Следующая итерация", nextBody: "Следующий полезный шаг — задокументировать реальную сборку фотографиями, схемами и результатами испытаний, а затем сравнить их с исходной целью.",
    status: "Прототип / учебный проект", contact: "Обсудить похожий проект"
  }
} as const;

export function generateStaticParams() {
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!Object.hasOwn(portfolio, locale) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return {};
  if (!slugs.includes(slug as ProjectSlug)) {
    const fallbackTitle = locale === "ar" ? "مشروع منشور" : locale === "ru" ? "Опубликованный проект" : "Published project";
    return getCmsPublicMetadata({ locale: locale as "ar" | "en" | "ru", type: "project", slug, fallbackTitle });
  }
  const language = locale as PortfolioLocale;
  const index = slugs.indexOf(slug as ProjectSlug);
  const project = portfolio[language].projects.items[index];
  return createStaticPageMetadata({ locale: language === "ar" ? "ar" : language === "ru" ? "ru" : "en", path: "/" + locale + "/projects/" + slug, title: project.name, description: project.summary, siteUrl, type: "article", indexingAllowed: isIndexingAllowed() });
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: rawLocale, slug } = await params;
  if (!Object.hasOwn(portfolio, rawLocale) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) notFound();
  const locale = rawLocale as PortfolioLocale;
  if (!slugs.includes(slug as ProjectSlug)) {
    let published;
    try { published = await getCmsPublicContent({ locale, type: "project", slug }); } catch { published = undefined; }
    if (published === null) notFound();
    const nav = [[portfolio[locale].nav.home, "/" + locale], [portfolio[locale].nav.about, "/" + locale + "/about"], [portfolio[locale].nav.projects, "/" + locale + "/projects"], [portfolio[locale].nav.contact, "/" + locale + "/contact"]] as const;
    return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page">
      <SiteHeader locale={locale} nav={nav} />
      <CmsPublicDetail locale={locale} type="project" slug={slug} />
      <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><nav aria-label={locale === "ar" ? "روابط المشروع" : locale === "ru" ? "Связанные страницы проекта" : "Project navigation"} className="qam-related-links"><Link href={"/" + locale + "/projects"}>{locale === "ar" ? "كل المشاريع" : locale === "ru" ? "Все проекты" : "All projects"} ↗</Link><Link href={"/" + locale + "/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/" + locale + "/contact"}>{locale === "ar" ? "تواصل" : locale === "ru" ? "Контакты" : "Contact"} ↗</Link><Link href={"/" + locale + "/brand"}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/" + locale + "/pages"}>{locale === "ar" ? "الصفحات" : locale === "ru" ? "Страницы" : "Pages"} ↗</Link></nav></footer>
    </main>;
  }
  const index = slugs.indexOf(slug as ProjectSlug);
  const project = portfolio[locale].projects.items[index];
  const t = copy[locale];
  const nav = [[portfolio[locale].nav.home, "/" + locale], [portfolio[locale].nav.about, "/" + locale + "/about"], [portfolio[locale].nav.projects, "/" + locale + "/projects"], [portfolio[locale].nav.contact, "/" + locale + "/contact"]] as const;

  return (
    <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-project-detail-page">
      <SiteHeader locale={locale} nav={nav} />
      <section className="qam-project-detail-hero">
        <Link className="qam-project-back" href={"/" + locale + "/projects"}>← {t.back}</Link>
        <p className="qam-eyebrow"><span />{project.category}</p>
        <div className="qam-project-detail-heading">
          <span className="qam-project-detail-number">Q / {project.number}</span>
          <h1>{project.name}</h1>
          <p>{project.summary}</p>
          <span className="qam-project-detail-status">{t.status}</span>
          <p className="qam-project-detail-count">{locale === "ar" ? "المشروع" : locale === "ru" ? "Проект" : "Project"} {index + 1} / {slugs.length}</p>
          <div className="qam-project-progress" role="progressbar" aria-label={locale === "ar" ? "موضع المشروع ضمن المجموعة" : locale === "ru" ? "Положение проекта в подборке" : "Project position in the collection"} aria-valuemin={1} aria-valuemax={slugs.length} aria-valuenow={index + 1}><span style={{ width: ((index + 1) / slugs.length * 100) + "%" }} /></div>
        </div>
      </section>
      <nav className="qam-project-section-nav" aria-label={t.sections}><a href="#project-overview">{t.overview}</a><a href="#project-challenge">{t.challenge}</a><a href="#project-approach">{t.approach}</a><a href="#project-outcome">{t.outcome}</a></nav>
      <section className="qam-project-detail-body" id="project-overview">
        <div className="qam-project-detail-overview">
          <p className="qam-project-detail-label">{t.overview}</p>
          <h2>{project.name}</h2>
          <p>{project.summary}</p>
          <ul className="qam-tags">{project.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
        </div>
        <div className="qam-project-detail-facts">
          <article id="project-challenge"><span>01</span><h2>{t.challenge}</h2><p>{project.challenge}</p></article>
          <article id="project-approach"><span>02</span><h2>{t.approach}</h2><p>{project.approach}</p></article>
          <article id="project-outcome"><span>03</span><h2>{t.outcome}</h2><p>{project.outcome}</p></article>
        </div>
        <div className="qam-project-detail-notes">
          <article><span>Q / PROCESS</span><h2>{t.process}</h2><p>{t.processBody}</p></article>
          <article><span>Q / SCOPE</span><h2>{t.scope}</h2><p>{t.scopeBody}</p></article>
          <article><span>Q / NEXT</span><h2>{t.next}</h2><p>{t.nextBody}</p></article>
        </div>
      </section>
      <ProjectCaseStudyNavigation locale={locale} currentIndex={index} projects={portfolio[locale].projects.items} />
      <section className="qam-project-detail-cta">
        <p>{locale === "ar" ? "هل لديك فكرة تقنية مشابهة؟" : locale === "ru" ? "Есть похожая техническая идея?" : "Working on a related technical idea?"}</p>
        <Link className="qam-button qam-button-primary" href={"/" + locale + "/contact"}>{t.contact} ↗</Link>
        <Link className="qam-button qam-button-quiet" href={"/" + locale + "/projects"}>{t.back}</Link>
      </section>
      <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><nav aria-label={locale === "ar" ? "روابط المشروع" : locale === "ru" ? "Связанные страницы проекта" : "Project navigation"} className="qam-related-links"><Link href={"/" + locale + "/projects"}>{t.back} ↗</Link><Link href={"/" + locale + "/experience"}>{locale === "ar" ? "المسار والإنجازات" : locale === "ru" ? "Опыт и достижения" : "Experience & achievements"} ↗</Link><Link href={"/" + locale + "/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/" + locale + "/contact"}>{locale === "ar" ? "تواصل" : locale === "ru" ? "Контакты" : "Contact"} ↗</Link></nav></footer>
    </main>
  );
}
