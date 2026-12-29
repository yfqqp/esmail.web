import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../components/site-header";
import QamariyaHeritage from "../components/qamariya-heritage";
import LegalFooterLinks from "../components/legal-footer-links";
import { portfolio } from "../../lib/portfolio";

const content = {
  en: {
    eyebrow: "FOUNDER & DEVELOPER",
    title: "Ideas shaped into meaningful work.",
    intro: "I'm Esmail Almekhlafi — an engineering-minded creator interested in robotics, artificial intelligence and building useful digital experiences.",
    primary: "Explore my work",
    secondary: "Meet the founder",
    nav: [["About", "/en/about"], ["Projects", "/en/projects"], ["Journey", "/en/experience"], ["Contact", "/en/contact"]],
    label: "QAMARIYA / PERSONAL PLATFORM",
    foot: "A place for curiosity, craft and continuous progress.",
    workEyebrow: "SELECTED WORK",
    workTitle: "Five ideas, explored through making.",
    workIntro: "A closer look at robotics, embedded systems and practical experiments. Each project is presented honestly as a prototype or learning exploration.",
    contentEyebrow: "THE QAMARIYA LIBRARY",
    contentTitle: "A growing record of ideas, milestones and notes.",
    contentIntro: "Explore achievements, published articles and useful pages in one calm, organised space.",
    contentLinks: [["01", "Achievements", "Milestones, awards and certificates.", "/achievements", "Explore achievements"], ["02", "Articles", "Notes, reflections and ideas worth sharing.", "/articles", "Read articles"], ["03", "Pages", "Curated information and useful resources.", "/pages", "Browse pages"]],
    viewProject: "View case study",
    allProjects: "Explore all projects",
    approachEyebrow: "HOW I WORK",
    approachTitle: "Curiosity first. Then a clear path forward.",
    approach: [
      ["01", "Understand", "Define the problem, the people it affects and what a useful result should look like."],
      ["02", "Prototype", "Turn the idea into a small experiment, connecting components and testing assumptions."],
      ["03", "Improve", "Learn from what happens, refine the approach and make the next version clearer."]
    ],
    focusEyebrow: "AREAS OF INTEREST",
    focusTitle: "Where engineering meets useful experiences.",
    focus: ["Mechatronics & robotics", "Embedded systems", "Artificial intelligence", "Digital products & interfaces"],
    journeyEyebrow: "THE JOURNEY",
    journeyTitle: "Learning by building — and building to learn.",
    journeyText: "From early robotics competitions to preparatory studies in Russia and independent digital projects, the journey is still in progress.",
    journeyAction: "Explore my journey",
    aboutAction: "More about me",
    contactEyebrow: "OPEN TO A GOOD CONVERSATION",
    contactTitle: "Have an idea worth exploring?",
    contactText: "For thoughtful collaboration, engineering conversations or digital product ideas, get in touch.",
    contactAction: "Start a conversation",
    projectStatus: "Prototype / learning project"
  },
  ar: {
    eyebrow: "المؤسس والمطوّر",
    title: "أفكار تتحوّل إلى أعمال لها معنى.",
    intro: "أنا إسماعيل المخلافي، مهتم بالهندسة والروبوتات والذكاء الاصطناعي، وبناء تجارب رقمية مفيدة تجمع بين الفكرة والتنفيذ.",
    primary: "اكتشف أعمالي",
    secondary: "تعرّف على المؤسس",
    nav: [["عنّي", "/ar/about"], ["المشاريع", "/ar/projects"], ["المسار", "/ar/experience"], ["تواصل", "/ar/contact"]],
    label: "قمرية / منصة شخصية",
    foot: "مساحة للفضول والإبداع والتطوّر المستمر.",
    workEyebrow: "أعمال مختارة",
    workTitle: "خمس أفكار نكتشفها بالتجربة والبناء.",
    workIntro: "نظرة أقرب إلى الروبوتات والأنظمة المدمجة والتجارب العملية. أعرض كل مشروع بوضوح كنموذج أولي أو تجربة تعليمية.",
    contentEyebrow: "مكتبة قمرية",
    contentTitle: "مساحة تحفظ الإنجازات وتوثّق الأفكار.",
    contentIntro: "اكتشف الشهادات والإنجازات والمقالات والصفحات المفيدة في مكان واحد، بتجربة مرتبة وسهلة.",
    contentLinks: [["01", "الإنجازات", "محطات مهمة وجوائز وشهادات.", "/achievements", "استكشف الإنجازات"], ["02", "المقالات", "أفكار وملاحظات وتجارب تستحق المشاركة.", "/articles", "اقرأ المقالات"], ["03", "الصفحات", "معلومات وموارد مختارة.", "/pages", "تصفّح الصفحات"]],
    viewProject: "عرض تفاصيل المشروع",
    allProjects: "استكشف جميع المشاريع",
    approachEyebrow: "طريقة العمل",
    approachTitle: "يبدأ الأمر بالفضول، ثم نرسم طريقاً واضحاً.",
    approach: [
      ["01", "فهم الفكرة", "تحديد المشكلة والأشخاص المعنيين، وما الذي يجعل النتيجة مفيدة فعلاً."],
      ["02", "بناء نموذج", "تحويل الفكرة إلى تجربة صغيرة، وربط المكونات واختبار الافتراضات."],
      ["03", "التطوير", "التعلّم من النتائج، وتحسين النهج، وجعل النسخة التالية أوضح."]
    ],
    focusEyebrow: "مجالات الاهتمام",
    focusTitle: "حيث تلتقي الهندسة بالتجارب المفيدة.",
    focus: ["الميكاترونكس والروبوتات", "الأنظمة المدمجة", "الذكاء الاصطناعي", "المنتجات الرقمية والواجهات"],
    journeyEyebrow: "المسار",
    journeyTitle: "نتعلّم بالبناء، ونبني لنتعلّم أكثر.",
    journeyText: "من مسابقات الروبوتات الأولى إلى الدراسة التحضيرية في روسيا والمشاريع الرقمية المستقلة؛ ما زالت الرحلة مستمرة.",
    journeyAction: "اكتشف المسار",
    aboutAction: "تعرّف عليّ أكثر",
    contactEyebrow: "نرحّب بالأفكار الجيدة",
    contactTitle: "هل لديك فكرة تستحق التجربة؟",
    contactText: "للتعاون المناسب أو النقاشات الهندسية أو أفكار المنتجات الرقمية، يسعدني التواصل.",
    contactAction: "ابدأ محادثة",
    projectStatus: "نموذج أولي / تجربة تعليمية"
  },
  ru: {
    eyebrow: "ОСНОВАТЕЛЬ И РАЗРАБОТЧИК",
    title: "Идеи, превращённые в значимые проекты.",
    intro: "Я Исмаил Аль-Мехляфи. Меня интересуют инженерия, робототехника, искусственный интеллект и создание полезных цифровых продуктов.",
    primary: "Мои проекты",
    secondary: "Об основателе",
    nav: [["Обо мне", "/ru/about"], ["Проекты", "/ru/projects"], ["Путь", "/ru/experience"], ["Контакты", "/ru/contact"]],
    label: "QAMARIYA / ЛИЧНАЯ ПЛАТФОРМА",
    foot: "Пространство любознательности, мастерства и постоянного развития.",
    workEyebrow: "ИЗБРАННЫЕ ПРОЕКТЫ",
    workTitle: "Пять идей, проверенных на практике.",
    workIntro: "Знакомство с робототехникой, встроенными системами и практическими экспериментами. Каждый проект честно представлен как прототип или учебное исследование.",
    contentEyebrow: "БИБЛИОТЕКА QAMARIYA",
    contentTitle: "История идей, достижений и заметок.",
    contentIntro: "Здесь собраны достижения, опубликованные статьи и полезные страницы в одном удобном пространстве.",
    contentLinks: [["01", "Достижения", "Важные этапы, награды и сертификаты.", "/achievements", "Все достижения"], ["02", "Статьи", "Заметки, размышления и идеи.", "/articles", "Читать статьи"], ["03", "Страницы", "Подборки информации и полезных ресурсов.", "/pages", "Открыть страницы"]],
    viewProject: "Подробнее о проекте",
    allProjects: "Все проекты",
    approachEyebrow: "ПОДХОД К РАБОТЕ",
    approachTitle: "Сначала любопытство, затем ясный план.",
    approach: [
      ["01", "Понять", "Определить проблему, людей, которых она касается, и полезный результат."],
      ["02", "Создать прототип", "Превратить идею в небольшой эксперимент, соединить компоненты и проверить предположения."],
      ["03", "Улучшить", "Изучить результат, уточнить подход и сделать следующую версию понятнее."]
    ],
    focusEyebrow: "ОБЛАСТИ ИНТЕРЕСА",
    focusTitle: "На стыке инженерии и полезных решений.",
    focus: ["Мехатроника и робототехника", "Встроенные системы", "Искусственный интеллект", "Цифровые продукты и интерфейсы"],
    journeyEyebrow: "ПУТЬ",
    journeyTitle: "Учусь, создавая, и создаю, чтобы учиться.",
    journeyText: "От первых соревнований по робототехнике до подготовительного обучения в России и самостоятельных цифровых проектов — путь продолжается.",
    journeyAction: "Мой путь",
    aboutAction: "Подробнее обо мне",
    contactEyebrow: "ОТКРЫТ К ИНТЕРЕСНОМУ ОБЩЕНИЮ",
    contactTitle: "Есть идея, которую стоит исследовать?",
    contactText: "Буду рад обсудить сотрудничество, инженерные задачи или идеи цифровых продуктов.",
    contactAction: "Связаться",
    projectStatus: "Прототип / учебный проект"
  }
} as const;

type Locale = keyof typeof content;
const projectSlugs = ["smart-tank", "smart-farm", "doctor-assistant-robot", "safe-home", "autonomous-navigation-robot"] as const;

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!(raw in content)) notFound();
  const locale = raw as Locale;
  const t = content[locale];
  const projects = portfolio[locale].projects.items;

  return (
    <main id="main-content" tabIndex={-1} className="qam-page">
      <SiteHeader locale={locale} nav={t.nav} />

      <section className="qam-hero" aria-labelledby="hero-title">
        <div className="qam-hero-copy">
          <p className="qam-eyebrow"><span />{t.eyebrow}</p>
          <p className="qam-kicker">{t.label}</p>
          <h1 id="hero-title">{t.title}</h1>
          <p className="qam-intro">{t.intro}</p>
          <div className="qam-actions">
            <Link className="qam-button qam-button-primary" href={"/" + locale + "/projects"}>{t.primary}<span aria-hidden="true">↗</span></Link>
            <Link className="qam-button qam-button-quiet" href={"/" + locale + "/about"}>{t.secondary}</Link>
          </div>
          <p className="qam-footnote">{t.foot}</p>
        </div>

        <div className="qam-portrait-stage">
          <div className="qam-portrait-arch" aria-hidden="true">
            <span className="qam-glass qam-glass-blue" />
            <span className="qam-glass qam-glass-red" />
            <span className="qam-glass qam-glass-gold" />
            <span className="qam-glass qam-glass-green" />
          </div>
          <span className="qam-portrait-word qam-word-top" aria-hidden="true">ESMAIL</span>
          <span className="qam-portrait-word qam-word-bottom" aria-hidden="true">ALMEKHLAFI</span>
          <div className="qam-portrait">
            <Image src="/assets/profile-placeholder.svg" alt={locale === "ar" ? "مساحة مؤقتة لإضافة صورة المؤسس الشخصية" : locale === "ru" ? "Временное место для портрета основателя" : "Temporary placeholder for the founder portrait"} width={900} height={1125} sizes="(max-width: 900px) 90vw, 48vw" priority unoptimized />
          </div>
          <span className="qam-portrait-caption">{locale === "ar" ? "المؤسس • المطوّر" : locale === "ru" ? "ОСНОВАТЕЛЬ • РАЗРАБОТЧИК" : "FOUNDER • DEVELOPER"}</span>
        </div>
      </section>

      <QamariyaHeritage locale={locale} />

      <section className="qam-home-work" aria-labelledby="home-work-title">
        <div className="qam-home-section-head">
          <div>
            <p className="qam-eyebrow"><span />{t.workEyebrow}</p>
            <h2 id="home-work-title">{t.workTitle}</h2>
            <p>{t.workIntro}</p>
          </div>
          <Link className="qam-home-text-link" href={"/" + locale + "/projects"}>{t.allProjects}<span aria-hidden="true">↗</span></Link>
        </div>
        <div className="qam-home-project-grid">
          {projects.map((project, index) => (
            <article className="qam-home-project-card" key={project.number}>
              <div className="qam-home-project-top">
                <span>{project.number}</span>
                <span className="qam-home-project-status">{t.projectStatus}</span>
              </div>
              <p className="qam-home-project-category">{project.category}</p>
              <h3><Link href={"/" + locale + "/projects/" + projectSlugs[index]}>{project.name}</Link></h3>
              <p className="qam-home-project-summary">{project.summary}</p>
              <div className="qam-home-project-tags">
                {project.tags.map((tag) => <span key={tag}>{tag}</span>)}
              </div>
              <Link className="qam-home-project-link" href={"/" + locale + "/projects/" + projectSlugs[index]}>{t.viewProject}<span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </div>
      </section>

      <section className="qam-home-library" aria-labelledby="home-library-title">
        <div className="qam-home-library-heading">
          <div>
            <p className="qam-eyebrow"><span />{t.contentEyebrow}</p>
            <h2 id="home-library-title">{t.contentTitle}</h2>
            <p>{t.contentIntro}</p>
          </div>
        </div>
        <div className="qam-home-library-grid">
          {t.contentLinks.map(([number, title, description, path, action]) => (
            <article className="qam-home-library-card" key={path}>
              <span className="qam-home-library-number">{number}</span>
              <div>
                <h3><Link href={`/${locale}${path}`}>{title}</Link></h3>
                <p>{description}</p>
                <Link className="qam-home-library-action" href={`/${locale}${path}`}>{action}<span aria-hidden="true">↗</span></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="qam-home-approach" aria-labelledby="home-approach-title">
        <div className="qam-home-section-head qam-home-section-head-compact">
          <div>
            <p className="qam-eyebrow"><span />{t.approachEyebrow}</p>
            <h2 id="home-approach-title">{t.approachTitle}</h2>
          </div>
        </div>
        <div className="qam-home-approach-grid">
          {t.approach.map(([number, title, description]) => (
            <article className="qam-home-approach-card" key={number}>
              <span>{number}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="qam-home-focus" aria-labelledby="home-focus-title">
        <div className="qam-home-focus-heading">
          <p className="qam-eyebrow"><span />{t.focusEyebrow}</p>
          <h2 id="home-focus-title">{t.focusTitle}</h2>
        </div>
        <ul className="qam-home-focus-list">
          {t.focus.map((item, index) => <li key={item}><span>0{index + 1}</span>{item}</li>)}
        </ul>
      </section>

      <section className="qam-home-journey" aria-labelledby="home-journey-title">
        <div className="qam-home-journey-mark" aria-hidden="true">Q</div>
        <div>
          <p className="qam-eyebrow"><span />{t.journeyEyebrow}</p>
          <h2 id="home-journey-title">{t.journeyTitle}</h2>
          <p>{t.journeyText}</p>
          <div className="qam-home-journey-actions">
            <Link className="qam-button qam-button-primary" href={"/" + locale + "/experience"}>{t.journeyAction}<span aria-hidden="true">↗</span></Link>
            <Link className="qam-button qam-button-quiet" href={"/" + locale + "/about"}>{t.aboutAction}</Link>
          </div>
        </div>
      </section>

      <section className="qam-home-contact" aria-labelledby="home-contact-title">
        <p className="qam-eyebrow"><span />{t.contactEyebrow}</p>
        <h2 id="home-contact-title">{t.contactTitle}</h2>
        <p>{t.contactText}</p>
        <Link className="qam-button qam-button-primary" href={"/" + locale + "/contact"}>{t.contactAction}<span aria-hidden="true">↗</span></Link>
      </section>

      <footer className="qam-footer">
        <span>© {new Date().getFullYear()} QAMARIYA</span>
        <LegalFooterLinks locale={locale} />
        <nav aria-label={locale === "ar" ? "روابط إضافية" : locale === "ru" ? "Дополнительные страницы" : "More pages"} className="qam-related-links"><Link href={"/" + locale + "/brand"}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/" + locale + "/social"}>{locale === "ar" ? "حساباتي" : locale === "ru" ? "Мои аккаунты" : "My links"} ↗</Link><Link href={"/" + locale + "/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/" + locale + "/achievements"}>{locale === "ar" ? "الإنجازات" : locale === "ru" ? "Достижения" : "Achievements"} ↗</Link><Link href={"/" + locale + "/experience"}>{locale === "ar" ? "المسار" : locale === "ru" ? "Опыт" : "Experience"} ↗</Link></nav>
        <span>El Messiri · Rubik · {locale.toUpperCase()}</span>
      </footer>
    </main>
  );
}
