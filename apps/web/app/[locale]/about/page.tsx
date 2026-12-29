import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { siteUrl } from "../../../lib/site";
import { isIndexingAllowed } from "../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../lib/static-page-metadata.mjs";

const about = {
  en: {
    eyebrow: "THE PERSON BEHIND QAMARIYA",
    title: "Curiosity is where the work begins.",
    intro: "I'm Esmail Almekhlafi, an aspiring engineer and independent developer interested in robotics, artificial intelligence and the systems that shape everyday life.",
    story: [
      "My journey began with hands-on robotics projects and competitions. Those experiences taught me to experiment, solve problems under pressure and turn ideas into working prototypes.",
      "Today, I continue that path through preparatory studies in Russia, preparing for further study in mechatronics, robotics and intelligent systems. Alongside my studies, I build QAMARIYA as a place to document learning and develop thoughtful digital work."
    ],
    role: "Founder & Developer",
    approachTitle: "How I approach a problem",
    approachIntro: "I like to move from a clear question to a small experiment, then improve the result through observation and iteration.",
    approach: [
      { number: "01", title: "Understand", body: "Define the real problem, the people it affects and what a useful result should look like." },
      { number: "02", title: "Prototype", body: "Break the idea into manageable parts and build the smallest version that can be tested." },
      { number: "03", title: "Improve", body: "Observe what works, identify limitations and make the next iteration more reliable." }
    ],
    focusTitle: "Areas I keep exploring",
    focusIntro: "A connected set of interests across physical systems and digital experiences.",
    focus: [
      { title: "Mechatronics & robotics", body: "The relationship between mechanical movement, electronics, sensing and control.", path: "projects", link: "Explore robotics projects" },
      { title: "Embedded systems", body: "Microcontrollers, sensors and practical automation for real-world tasks.", path: "projects/smart-tank", link: "See an embedded prototype" },
      { title: "Artificial intelligence", body: "Useful applications of intelligent systems, approached with curiosity and care.", path: "achievements", link: "View related achievements" },
      { title: "Digital products", body: "Building accessible, multilingual web experiences with a strong attention to detail.", path: "brand", link: "Explore the QAMARIYA identity" }
    ],
    workTitle: "A few places to explore",
    workIntro: "The projects and learning record offer a closer look at the work behind these interests.",
    projects: "Explore projects",
    journey: "View learning & experience",
    contactTitle: "Good work often starts with a conversation.",
    contactBody: "If you have a technical idea, a project to discuss or a useful perspective to share, I'd be glad to hear from you.",
    contact: "Get in touch",
    home: "Back to home",
    note: "The work shown here reflects learning, experiments and personal projects. Prototype descriptions are kept separate from claims about finished or certified products."
  },
  ar: {
    eyebrow: "الشخص الذي يقف خلف قمرية",
    title: "كل شيء يبدأ بفضول ورغبة في التجربة.",
    intro: "أنا إسماعيل المخلافي، طالب هندسة ومطوّر مستقل، أهتم بالروبوتات والذكاء الاصطناعي والأنظمة التي تؤثر في حياتنا اليومية.",
    story: [
      "بدأت رحلتي بمشاريع الروبوتات والمشاركة في المسابقات. علّمتني هذه التجارب كيف أجرّب، وأحل المشكلات، وأحوّل الأفكار إلى نماذج أولية يمكن اختبارها.",
      "أواصل اليوم هذا المسار من خلال دراستي التحضيرية في روسيا، استعداداً للتخصص في الميكاترونكس والروبوتات والأنظمة الذكية. وبجانب الدراسة، أعمل على قمرية لتوثيق التعلّم وتطوير أعمال رقمية تجمع بين الفكرة والتنفيذ."
    ],
    role: "المؤسس والمطوّر",
    approachTitle: "كيف أتعامل مع الفكرة",
    approachIntro: "أفضّل أن أبدأ بسؤال واضح، ثم تجربة صغيرة، وبعدها أحسّن النتيجة بناءً على الملاحظة والتطوير.",
    approach: [
      { number: "01", title: "الفهم", body: "تحديد المشكلة الفعلية، ومن يتأثر بها، وما النتيجة المفيدة التي نريد الوصول إليها." },
      { number: "02", title: "النموذج الأولي", body: "تقسيم الفكرة إلى أجزاء واضحة وبناء أبسط نسخة يمكن تجربتها." },
      { number: "03", title: "التحسين", body: "ملاحظة ما نجح، ومعرفة نقاط الضعف، ثم تطوير النسخة التالية لتكون أكثر موثوقية." }
    ],
    focusTitle: "مجالات أواصل استكشافها",
    focusIntro: "اهتمامات مترابطة تجمع بين الأنظمة المادية والتجارب الرقمية.",
    focus: [
      { title: "الميكاترونكس والروبوتات", body: "العلاقة بين الحركة الميكانيكية والإلكترونيات والاستشعار والتحكم.", path: "projects", link: "استكشف مشاريع الروبوتات" },
      { title: "الأنظمة المدمجة", body: "المتحكمات الدقيقة والحساسات والأتمتة العملية للمهام اليومية.", path: "projects/smart-tank", link: "شاهد نموذجاً للأنظمة المدمجة" },
      { title: "الذكاء الاصطناعي", body: "استكشاف تطبيقات مفيدة للأنظمة الذكية بعقلية فضولية ومسؤولة.", path: "achievements", link: "شاهد الإنجازات المرتبطة" },
      { title: "المنتجات الرقمية", body: "تطوير تجارب ويب متعددة اللغات، سهلة الاستخدام، مع الاهتمام بالتفاصيل.", path: "brand", link: "استكشف هوية قمرية" }
    ],
    workTitle: "مساحات يمكنك استكشافها",
    workIntro: "تعطيك المشاريع وسجل التعلّم صورة أقرب عن الأعمال والتجارب خلف هذه الاهتمامات.",
    projects: "استكشف المشاريع",
    journey: "شاهد المسار والتعلّم",
    contactTitle: "أحياناً يبدأ العمل الجيد بمحادثة.",
    contactBody: "إذا كانت لديك فكرة تقنية أو مشروع ترغب في مناقشته أو تجربة تستحق تبادل الآراء حولها، يسعدني التواصل معك.",
    contact: "تواصل معي",
    home: "العودة للرئيسية",
    note: "الأعمال المعروضة هنا توثّق التعلّم والتجارب والمشاريع الشخصية. ونميّز دائماً بين النموذج الأولي والمنتج النهائي أو المعتمد."
  },
  ru: {
    eyebrow: "ЧЕЛОВЕК ЗА ПРОЕКТОМ QAMARIYA",
    title: "Всё начинается с любознательности.",
    intro: "Я Исмаил Аль-Мехляфи, начинающий инженер и независимый разработчик. Меня интересуют робототехника, искусственный интеллект и системы, влияющие на повседневную жизнь.",
    story: [
      "Мой путь начался с практических проектов в робототехнике и участия в конкурсах. Этот опыт научил меня экспериментировать, решать задачи и превращать идеи в прототипы, которые можно проверить.",
      "Сейчас я прохожу подготовительное обучение в России, готовясь к дальнейшему изучению мехатроники, робототехники и интеллектуальных систем. Параллельно я развиваю QAMARIYA как пространство для документирования обучения и создания продуманных цифровых проектов."
    ],
    role: "Основатель и разработчик",
    approachTitle: "Как я подхожу к задачам",
    approachIntro: "Мне нравится начинать с чёткого вопроса, проводить небольшой эксперимент и улучшать результат на основе наблюдений.",
    approach: [
      { number: "01", title: "Понять", body: "Определить настоящую проблему, кого она затрагивает и каким должен быть полезный результат." },
      { number: "02", title: "Создать прототип", body: "Разделить идею на понятные части и собрать минимальную версию для проверки." },
      { number: "03", title: "Улучшить", body: "Оценить результат, выявить ограничения и сделать следующую версию надёжнее." }
    ],
    focusTitle: "Области постоянного интереса",
    focusIntro: "Связанные направления на стыке физических систем и цифрового опыта.",
    focus: [
      { title: "Мехатроника и робототехника", body: "Связь механического движения, электроники, датчиков и систем управления.", path: "projects", link: "Посмотреть проекты по робототехнике" },
      { title: "Встроенные системы", body: "Микроконтроллеры, датчики и практическая автоматизация повседневных задач.", path: "projects/smart-tank", link: "Посмотреть прототип встроенной системы" },
      { title: "Искусственный интеллект", body: "Полезные применения интеллектуальных систем с вниманием к ограничениям и ответственности.", path: "achievements", link: "Посмотреть достижения" },
      { title: "Цифровые продукты", body: "Создание доступных многоязычных веб-интерфейсов с вниманием к деталям.", path: "brand", link: "Изучить стиль QAMARIYA" }
    ],
    workTitle: "Что ещё можно посмотреть",
    workIntro: "Проекты и раздел об обучении подробнее показывают практическую сторону этих интересов.",
    projects: "Посмотреть проекты",
    journey: "Обучение и опыт",
    contactTitle: "Хорошая работа часто начинается с разговора.",
    contactBody: "Если у вас есть техническая идея, проект для обсуждения или полезный опыт, буду рад связаться.",
    contact: "Связаться",
    home: "На главную",
    note: "Здесь представлены учебные работы, эксперименты и личные проекты. Прототипы не выдаются за готовые или сертифицированные продукты."
  }
} as const;

type Locale = keyof typeof about;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(about, locale)) return {};
  const titles: Record<Locale, string> = { ar: "عن إسماعيل المخلافي", en: "About Esmail Almekhlafi", ru: "Об Исмаиле Аль-Мехляфи" };
  const descriptions: Record<Locale, string> = {
    ar: "تعرّف على إسماعيل المخلافي، مؤسس ومطوّر قمرية، واهتماماته في الميكاترونكس والروبوتات والذكاء الاصطناعي.",
    en: "Meet Esmail Almekhlafi, founder and developer of QAMARIYA, and explore his interests in mechatronics, robotics and artificial intelligence.",
    ru: "Познакомьтесь с Исмаилом Аль-Мехляфи, основателем QAMARIYA и его интересами в мехатронике, робототехнике и ИИ."
  };
  return createStaticPageMetadata({ locale: locale as Locale, path: "/" + locale + "/about", title: titles[locale as Locale], description: descriptions[locale as Locale], siteUrl, type: "profile", indexingAllowed: isIndexingAllowed() });
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!Object.hasOwn(about, raw)) notFound();
  const locale = raw as Locale;
  const t = about[locale];
  const nav = [
    [locale === "ar" ? "الرئيسية" : locale === "ru" ? "Главная" : "Home", `/${locale}`],
    [locale === "ar" ? "المشاريع" : locale === "ru" ? "Проекты" : "Projects", `/${locale}/projects`],
    [locale === "ar" ? "المسار" : locale === "ru" ? "Путь" : "Journey", `/${locale}/experience`],
    [locale === "ar" ? "تواصل" : locale === "ru" ? "Контакты" : "Contact", `/${locale}/contact`]
  ] as const;

  return (
    <main id="main-content" tabIndex={-1} className="qam-page qam-about-page">
      <SiteHeader locale={locale} nav={nav} />
      <section className="qam-about-hero" aria-labelledby="about-title">
        <div className="qam-about-image">
          <div className="qam-about-ring" aria-hidden="true" />
          <Image
            src="/assets/profile-placeholder.svg"
            alt={locale === "ar" ? "مساحة مؤقتة لإضافة صورة المؤسس الشخصية" : locale === "ru" ? "Временное место для портрета основателя" : "Temporary placeholder for the founder portrait"}
            width={880}
            height={1100}
            sizes="(max-width: 900px) 78vw, 440px"
            priority
            unoptimized
          />
          <span>{t.role}</span>
        </div>
        <article className="qam-about-copy">
          <p className="qam-eyebrow"><span />{t.eyebrow}</p>
          <h1 id="about-title">{t.title}</h1>
          <p className="qam-about-lead">{t.intro}</p>
          {t.story.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <div className="qam-actions">
            <Link className="qam-button qam-button-primary" href={`/${locale}/projects`}>{t.projects} ↗</Link>
            <Link className="qam-button qam-button-quiet" href={`/${locale}`}>{t.home}</Link>
          </div>
        </article>
      </section>


      <section className="qam-about-section qam-about-approach" aria-labelledby="about-approach-title">
        <div className="qam-about-section-heading">
          <p className="qam-eyebrow"><span />Q / METHOD</p>
          <h2 id="about-approach-title">{t.approachTitle}</h2>
          <p>{t.approachIntro}</p>
        </div>
        <div className="qam-about-approach-grid">
          {t.approach.map((item) => (
            <article className="qam-about-method-card" key={item.number}>
              <span>{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="qam-about-section qam-about-focus" aria-labelledby="about-focus-title">
        <div className="qam-about-section-heading">
          <p className="qam-eyebrow"><span />Q / INTERESTS</p>
          <h2 id="about-focus-title">{t.focusTitle}</h2>
          <p>{t.focusIntro}</p>
        </div>
        <div className="qam-about-focus-grid">
          {t.focus.map((item, index) => (
            <article className="qam-about-focus-card" key={item.title}>
              <span>0{index + 1}</span>
              <div><h3>{item.title}</h3><p>{item.body}</p><Link className="qam-about-focus-link" href={`/${locale}/${item.path}`}>{item.link} <span aria-hidden="true">↗</span></Link></div>
            </article>
          ))}
        </div>
      </section>

      <section className="qam-about-work" aria-labelledby="about-work-title">
        <div>
          <p className="qam-eyebrow"><span />Q / EXPLORE</p>
          <h2 id="about-work-title">{t.workTitle}</h2>
          <p>{t.workIntro}</p>
        </div>
        <div className="qam-about-work-links">
          <Link href={`/${locale}/projects`}>{t.projects} <span aria-hidden="true">↗</span></Link>
          <Link href={`/${locale}/experience`}>{t.journey} <span aria-hidden="true">↗</span></Link>
        </div>
      </section>

      <section className="qam-about-cta" aria-labelledby="about-contact-title">
        <div><p className="qam-eyebrow"><span />Q / CONTACT</p><h2 id="about-contact-title">{t.contactTitle}</h2><p>{t.contactBody}</p></div>
        <Link className="qam-button qam-button-primary" href={`/${locale}/contact`}>{t.contact} ↗</Link>
      </section>

      <p className="qam-about-note">{t.note}</p>
      <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><nav aria-label={locale === "ar" ? "روابط ذات صلة" : locale === "ru" ? "Связанные страницы" : "Related pages"} className="qam-related-links"><Link href={`/${locale}/brand`}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Стиль QAMARIYA" : "Brand identity"} ↗</Link><Link href={`/${locale}/achievements`}>{locale === "ar" ? "الإنجازات" : locale === "ru" ? "Достижения" : "Achievements"} ↗</Link><Link href={`/${locale}/contact`}>{t.contact} ↗</Link><Link href={`/${locale}/articles`}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={`/${locale}/social`}>{locale === "ar" ? "حساباتي" : locale === "ru" ? "Мои аккаунты" : "My links"} ↗</Link></nav></footer>
    </main>
  );
}
