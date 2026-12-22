import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { siteUrl } from "../../../lib/site";

const about = {
  en: {
    eyebrow: "THE PERSON BEHIND QAMARIYA",
    title: "Curiosity is where the work begins.",
    p1: "I'm Esmail Almekhlafi, an aspiring engineer and independent developer with a long-standing interest in robotics, artificial intelligence and the systems that shape everyday life.",
    p2: "My journey began with hands-on robotics projects and competitions. Those experiences taught me to experiment, solve problems under pressure and turn ideas into working prototypes. Today, I continue that path through engineering studies and the development of QAMARIYA.",
    p3: "QAMARIYA is both a personal platform and a continuing creative project: a place to document learning, present meaningful work and connect technical thinking with thoughtful design.",
    role: "Founder & Developer",
    home: "Back to home",
    contact: "Get in touch"
  },
  ar: {
    eyebrow: "الشخص الذي يقف خلف قمرية",
    title: "كل شيء يبدأ بفضول ورغبة في التجربة.",
    p1: "أنا إسماعيل المخلافي، طالب هندسة ومطوّر مستقل، لدي اهتمام مستمر بالروبوتات والذكاء الاصطناعي والأنظمة التي تؤثر في حياتنا اليومية.",
    p2: "بدأت رحلتي بمشاريع الروبوتات والمشاركة في المسابقات. علّمتني هذه التجارب كيف أجرّب، وأحل المشكلات تحت الضغط، وأحوّل الأفكار إلى نماذج أولية تعمل. وأواصل اليوم هذا المسار من خلال دراستي الهندسية وتطوير قمرية.",
    p3: "قمرية منصة شخصية ومشروع إبداعي مستمر؛ مساحة أوثّق فيها التعلّم، وأعرض الأعمال ذات المعنى، وأجمع بين التفكير التقني والتصميم المدروس.",
    role: "المؤسس والمطوّر",
    home: "العودة للرئيسية",
    contact: "تواصل معي"
  },
  ru: {
    eyebrow: "ЧЕЛОВЕК ЗА ПРОЕКТОМ QAMARIYA",
    title: "Всё начинается с любознательности.",
    p1: "Я Исмаил Аль-Мехляфи, начинающий инженер и независимый разработчик. Меня давно интересуют робототехника, искусственный интеллект и системы, влияющие на повседневную жизнь.",
    p2: "Мой путь начался с практических проектов в робототехнике и участия в конкурсах. Этот опыт научил меня экспериментировать, решать задачи в условиях давления и превращать идеи в работающие прототипы. Сейчас я продолжаю этот путь через инженерное образование и разработку QAMARIYA.",
    p3: "QAMARIYA — личная платформа и постоянный творческий проект: место, где можно документировать обучение, представлять значимые работы и объединять инженерное мышление с продуманным дизайном.",
    role: "Основатель и разработчик",
    home: "На главную",
    contact: "Связаться"
  }
} as const;

type Locale = keyof typeof about;

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!Object.hasOwn(about, locale)) return {};

  const titles: Record<Locale, string> = {
    ar: "عن إسماعيل المخلافي",
    en: "About Esmail Almekhlafi",
    ru: "Об Исмаиле Аль-Мехляфи"
  };
  const descriptions: Record<Locale, string> = {
    ar: "تعرّف على إسماعيل المخلافي، مؤسس ومطوّر قمرية، واهتماماته في الهندسة والروبوتات والذكاء الاصطناعي.",
    en: "Meet Esmail Almekhlafi, founder and developer of QAMARIYA, and explore his interests in engineering, robotics and AI.",
    ru: "Познакомьтесь с Исмаилом Аль-Мехляфи, основателем и разработчиком QAMARIYA."
  };

  return {
    title: titles[locale as Locale],
    description: descriptions[locale as Locale],
    alternates: {
      canonical: `/${locale}/about`,
      languages: {
        ar: "/ar/about",
        en: "/en/about",
        ru: "/ru/about",
        "x-default": "/en/about"
      }
    },
    openGraph: {
      title: titles[locale as Locale],
      description: descriptions[locale as Locale],
      url: `${siteUrl}/${locale}/about`,
      locale: locale === "ar" ? "ar_SA" : locale === "ru" ? "ru_RU" : "en_US"
    }
  };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!(raw in about)) notFound();
  const locale = raw as Locale;
  const t = about[locale];

  return (
    <main id="main-content" tabIndex={-1} className="qam-page qam-about-page">
      <SiteHeader locale={locale} nav={[[locale === "ar" ? "الرئيسية" : locale === "ru" ? "Главная" : "Home", "/" + locale], [locale === "ar" ? "المشاريع" : locale === "ru" ? "Проекты" : "Projects", "/" + locale + "/projects"], [locale === "ar" ? "المسار" : locale === "ru" ? "Путь" : "Journey", "/" + locale + "/experience"], [locale === "ar" ? "تواصل" : locale === "ru" ? "Контакты" : "Contact", "/" + locale + "/contact"]]} />
      <section className="qam-about-hero">
        <div className="qam-about-image">
          <div className="qam-about-ring" aria-hidden="true" />
          <Image
            src="/assets/profile.webp"
            alt={locale === "ar" ? "صورة إسماعيل المخلافي" : "Portrait of Esmail Almekhlafi"}
            width={880}
            height={1100}
            sizes="(max-width: 900px) 78vw, 440px"
            priority
          />
          <span>{t.role}</span>
        </div>
        <article className="qam-about-copy">
          <p className="qam-eyebrow"><span />{t.eyebrow}</p>
          <h1>{t.title}</h1>
          <p>{t.p1}</p>
          <p>{t.p2}</p>
          <p>{t.p3}</p>
          <div className="qam-actions">
            <Link className="qam-button qam-button-primary" href={`/${locale}`}>{t.home} ↗</Link>
            <a className="qam-button qam-button-quiet" href={"/" + locale + "/contact"}>{t.contact}</a>
          </div>
        </article>
      </section>
      <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><span>{t.role}</span></footer>
    </main>
  );
}