import Link from "next/link";
import { notFound } from "next/navigation";

const content = {
  en: {
    eyebrow: "FOUNDER & DEVELOPER",
    title: "Ideas shaped into meaningful work.",
    intro: "I'm Esmail Almekhlafi — an engineering-minded creator interested in robotics, artificial intelligence and building useful digital experiences.",
    primary: "Explore my work",
    secondary: "Meet the founder",
    nav: [["About", "/en/about"], ["Projects", "/en#projects"], ["Journal", "/en#journal"]],
    label: "QAMARIYA / PERSONAL PLATFORM",
    foot: "A place for curiosity, craft and continuous progress."
  },
  ar: {
    eyebrow: "المؤسس والمطوّر",
    title: "أفكار تتحوّل إلى أعمال لها معنى.",
    intro: "أنا إسماعيل المخلافي، مهتم بالهندسة والروبوتات والذكاء الاصطناعي، وبناء تجارب رقمية مفيدة تجمع بين الفكرة والتنفيذ.",
    primary: "اكتشف أعمالي",
    secondary: "تعرّف على المؤسس",
    nav: [["عنّي", "/ar/about"], ["المشاريع", "/ar#projects"], ["المدوّنة", "/ar#journal"]],
    label: "قمرية / منصة شخصية",
    foot: "مساحة للفضول والإبداع والتطوّر المستمر."
  },
  ru: {
    eyebrow: "ОСНОВАТЕЛЬ И РАЗРАБОТЧИК",
    title: "Идеи, превращённые в значимые проекты.",
    intro: "Я Исмаил Аль-Мехляфи. Меня интересуют инженерия, робототехника, искусственный интеллект и создание полезных цифровых продуктов.",
    primary: "Мои проекты",
    secondary: "Об основателе",
    nav: [["Обо мне", "/ru/about"], ["Проекты", "/ru#projects"], ["Журнал", "/ru#journal"]],
    label: "QAMARIYA / ЛИЧНАЯ ПЛАТФОРМА",
    foot: "Пространство любознательности, мастерства и постоянного развития."
  }
} as const;

type Locale = keyof typeof content;

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!(raw in content)) notFound();
  const locale = raw as Locale;
  const t = content[locale];
  const rtl = locale === "ar";

  return (
    <main className="qam-page">
      <header className="qam-header">
        <Link className="qam-brand" href={`/${locale}`} aria-label="QAMARIYA home">
          <img src="https://yfqqp.github.io/esmail.web/assets/brand/emblem-rosette.png" alt="" width="38" height="38" />
          <span><strong>QAMARIYA</strong><small>{rtl ? "إسماعيل المخلافي" : "ESMAIL ALMEKHLAFI"}</small></span>
        </Link>
        <nav className="qam-nav" aria-label="Main navigation">
          {t.nav.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
        </nav>
        <div className="qam-languages" aria-label="Choose language">
          <Link aria-current={locale === "ar" ? "page" : undefined} href="/ar">ع</Link>
          <Link aria-current={locale === "en" ? "page" : undefined} href="/en">EN</Link>
          <Link aria-current={locale === "ru" ? "page" : undefined} href="/ru">РУ</Link>
        </div>
      </header>

      <section className="qam-hero" aria-labelledby="hero-title">
        <div className="qam-hero-copy">
          <p className="qam-eyebrow"><span />{t.eyebrow}</p>
          <p className="qam-kicker">{t.label}</p>
          <h1 id="hero-title">{t.title}</h1>
          <p className="qam-intro">{t.intro}</p>
          <div className="qam-actions">
            <Link className="qam-button qam-button-primary" href={`/${locale}#projects`}>{t.primary}<span aria-hidden="true">↗</span></Link>
            <Link className="qam-button qam-button-quiet" href={`/${locale}/about`}>{t.secondary}</Link>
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
            <img
              src="https://yfqqp.github.io/esmail.web/assets/profile.webp"
              alt={rtl ? "صورة إسماعيل المخلافي، مؤسس ومطوّر قمرية" : "Esmail Almekhlafi, founder and developer of QAMARIYA"}
              fetchPriority="high"
            />
          </div>
          <span className="qam-portrait-caption">{rtl ? "المؤسس • المطوّر" : "FOUNDER • DEVELOPER"}</span>
        </div>
      </section>

      <section className="qam-teaser" id="projects">
        <span className="qam-teaser-mark" aria-hidden="true">✳</span>
        <p>{locale === "ar" ? "من التجارب الهندسية إلى المنتجات الرقمية — هذه بداية مساحة تجمع الرحلة وما ينتج عنها." : locale === "ru" ? "От инженерных экспериментов до цифровых продуктов — пространство, объединяющее путь и его результаты." : "From engineering experiments to digital products — a space bringing the journey and its outcomes together."}</p>
        <Link href={`/${locale}/about`}>{locale === "ar" ? "اكتشف القصة" : locale === "ru" ? "Узнать историю" : "Discover the story"} ↗</Link>
      </section>

      <footer className="qam-footer">
        <span>© {new Date().getFullYear()} QAMARIYA</span>
        <span>El Messiri · Rubik · {locale.toUpperCase()}</span>
      </footer>
    </main>
  );
}