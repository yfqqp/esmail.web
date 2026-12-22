import Link from "next/link";
import { notFound } from "next/navigation";

const copy = {
  en: {
    eyebrow: "A personal platform, thoughtfully built",
    title: "Knowledge, work and ideas — brought together.",
    description: "QAMARIYA is being developed as a multilingual home for projects, learning, achievements and the work behind them.",
    status: "Development preview",
    note: "The existing public portfolio remains unchanged while this new platform is built and verified.",
    nav: ["About", "Projects", "Journal"],
    language: "Language"
  },
  ar: {
    eyebrow: "منصة شخصية تُبنى بعناية",
    title: "المعرفة والعمل والأفكار في مكان واحد.",
    description: "قمرية منصة متعددة اللغات تجمع المشاريع والتعلّم والإنجازات والعمل الذي يقف خلفها.",
    status: "معاينة التطوير",
    note: "سيبقى الموقع العام الحالي كما هو حتى يكتمل بناء المنصة الجديدة واختبارها.",
    nav: ["عنّي", "المشاريع", "المدوّنة"],
    language: "اللغة"
  },
  ru: {
    eyebrow: "Личная платформа, созданная с вниманием",
    title: "Знания, работа и идеи — в одном месте.",
    description: "QAMARIYA создаётся как многоязычная платформа для проектов, обучения, достижений и работы над ними.",
    status: "Предварительная версия",
    note: "Текущий публичный сайт останется без изменений, пока новая платформа разрабатывается и проходит проверку.",
    nav: ["Обо мне", "Проекты", "Журнал"],
    language: "Язык"
  }
} as const;

type Locale = keyof typeof copy;

export default async function HomePage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!(rawLocale in copy)) notFound();
  const locale = rawLocale as Locale;
  const t = copy[locale];

  return (
    <main className="page-shell">
      <header className="site-header">
        <Link className="wordmark" href={`/${locale}`} aria-label="QAMARIYA home">
          <span className="wordmark-mark" aria-hidden="true">ق</span>
          <span>QAMARIYA</span>
        </Link>
        <nav className="main-nav" aria-label="Primary navigation">
          {t.nav.map((item) => <span key={item}>{item}</span>)}
        </nav>
        <div className="language-switch" aria-label={t.language}>
          <Link aria-current={locale === "ar" ? "page" : undefined} href="/ar">ع</Link>
          <Link aria-current={locale === "en" ? "page" : undefined} href="/en">EN</Link>
          <Link aria-current={locale === "ru" ? "page" : undefined} href="/ru">РУ</Link>
        </div>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" />{t.eyebrow}</p>
          <h1 id="hero-title">{t.title}</h1>
          <p className="hero-description">{t.description}</p>
          <div className="hero-meta">
            <span className="status-pill">{t.status}</span>
            <span className="hero-note">{t.note}</span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="arch arch-outer" />
          <div className="arch arch-inner" />
          <div className="glass-pane pane-one" />
          <div className="glass-pane pane-two" />
          <div className="glass-pane pane-three" />
          <div className="glass-pane pane-four" />
          <div className="arch-base" />
        </div>
      </section>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} QAMARIYA</span>
        <span>Designed with intention.</span>
      </footer>
    </main>
  );
}