import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

const copy = {
  ar: {
    eyebrow: "QAMARIYA · BRAND IDENTITY",
    title: "هوية تنطلق من الضوء، وتبني جسورًا بين الفكرة والأثر.",
    intro: "قمرية مساحة شخصية مستقلة للتعلّم والهندسة وصناعة التجارب الرقمية. هويتها تستلهم القمر والعمارة الهندسية والزخارف المتناظرة، وتجمع بين جذور عربية وروح تقنية معاصرة.",
    storyTitle: "لماذا قمرية؟",
    story: "القمر لا يصنع ضوءه، لكنه يعكسه ويمنح العتمة ملامح. هذه الفكرة تلخّص روح قمرية: التقاط المعرفة، تحويلها إلى عمل واضح، ومشاركة أثرها. الاسم عربي، لكن التجربة منفتحة على العالم ومتعددة اللغات.",
    markTitle: "العلامات الأساسية",
    arch: "القوس · علامة الواجهة",
    archBody: "إطار معماري يرمز إلى المساحة والاحتواء والبداية. يستخدم في الواجهات والعناوين والمساحات التحريرية.",
    rosette: "الوردة الهندسية · العلامة الرمزية",
    rosetteBody: "تناظر دائري وطبقات لونية ترمز إلى الترابط والاستكشاف. تستخدم كأيقونة وختم وعلامة مستقلة.",
    paletteTitle: "ألوان الهوية",
    palette: [["أزرق قمري","#002D62","الثقة والعمق"],["قرمزي","#B00020","الجرأة والتركيز"],["ذهبي","#FFBF00","الضوء والاكتشاف"],["أخضر زمردي","#097969","النمو والاتزان"],["فيروزي","#00A36C","الحركة والحياة"],["حبر","#0E1117","الوضوح والثبات"],["عاجي","#F7F4EC","الدفء والمساحة"]],
    typeTitle: "الصوت البصري",
    typeBody: "العناوين تستخدم El Messiri بطابع عربي تحريري واضح، والنصوص تستخدم Rubik لقراءة مريحة ومتوازنة. المساحات الواسعة، التباين الهادئ، والحدود الدقيقة أهم من الزخرفة الزائدة.",
    principlesTitle: "مبادئ الاستخدام",
    principles: [["وضوح قبل الزخرفة","لا تُضحّى سهولة القراءة من أجل شكل لافت."],["هوية واحدة، لغات متعددة","تظل العلامة متماسكة في العربية والإنجليزية والروسية."],["بساطة ذات معنى","كل لون وعنصر ومساحة لها وظيفة واضحة."],["تصميم إنساني","تجربة سريعة ومفهومة، تعمل بوضوح على الهاتف والحاسوب."]],
    back: "العودة إلى قمرية",
    about: "عن المؤسس",
    admin: "مساحة الإدارة",
    footer: "QAMARIYA · هوية العلامة · إصدار تأسيسي"
  },
  en: {
    eyebrow: "QAMARIYA · BRAND IDENTITY",
    title: "A quiet light between ideas and the things we make.",
    intro: "QAMARIYA is an independent space for learning, engineering and thoughtful digital experiences. Its identity draws on the moon, architectural geometry and radial patterns—bringing an Arabic point of view into a contemporary, multilingual world.",
    storyTitle: "Why QAMARIYA?",
    story: "The moon does not create its own light; it reflects it and gives shape to the dark. That is the spirit of QAMARIYA: gather knowledge, turn it into clear work, and share what it makes possible. The name is Arabic; the experience is open to the world.",
    markTitle: "Core marks",
    arch: "The arch · Interface mark",
    archBody: "An architectural frame representing space, welcome and beginnings. Used across the website, editorial layouts and section introductions.",
    rosette: "The rosette · Symbol mark",
    rosetteBody: "A radial, layered geometry representing connection and exploration. Used as an icon, seal and standalone brand symbol.",
    paletteTitle: "Brand colours",
    palette: [["Lunar blue","#002D62","Trust & depth"],["Crimson","#B00020","Courage & focus"],["Amber","#FFBF00","Light & discovery"],["Emerald","#097969","Growth & balance"],["Turquoise","#00A36C","Movement & life"],["Ink","#0E1117","Clarity & stability"],["Ivory","#F7F4EC","Warmth & space"]],
    typeTitle: "Visual voice",
    typeBody: "El Messiri gives Arabic headings an editorial character, while Rubik keeps body text clear and comfortable. Generous space, calm contrast and precise lines matter more than decoration.",
    principlesTitle: "Design principles",
    principles: [["Clarity before ornament","Never trade readability for a decorative effect."],["One identity, many languages","The brand stays coherent in Arabic, English and Russian."],["Meaningful simplicity","Every colour, element and space has a clear purpose."],["Human by design","Fast, understandable experiences on phones and desktops."]],
    back: "Back to QAMARIYA",
    about: "About the founder",
    admin: "Admin workspace",
    footer: "QAMARIYA · Brand identity · Foundational edition"
  },
  ru: {
    eyebrow: "QAMARIYA · ФИРМЕННЫЙ СТИЛЬ",
    title: "Тихий свет между идеями и тем, что мы создаём.",
    intro: "QAMARIYA — независимое пространство для обучения, инженерии и продуманных цифровых проектов. В основе стиля — луна, архитектурная геометрия и радиальные орнаменты: арабские корни в современном многоязычном мире.",
    storyTitle: "Почему QAMARIYA?",
    story: "Луна не создаёт собственный свет — она отражает его и придаёт очертания темноте. Такова идея QAMARIYA: собирать знания, превращать их в ясную работу и делиться результатом. Название арабское, а пространство открыто всему миру.",
    markTitle: "Основные знаки",
    arch: "Арка · Знак интерфейса",
    archBody: "Архитектурная форма, символизирующая пространство, гостеприимство и начало. Используется в интерфейсе и редакционных блоках.",
    rosette: "Розетка · Символ бренда",
    rosetteBody: "Радиальная многослойная геометрия, символизирующая связь и исследование. Используется как иконка, печать и самостоятельный знак.",
    paletteTitle: "Цвета бренда",
    palette: [["Лунный синий","#002D62","Доверие и глубина"],["Малиновый","#B00020","Смелость и фокус"],["Янтарный","#FFBF00","Свет и открытия"],["Изумрудный","#097969","Рост и баланс"],["Бирюзовый","#00A36C","Движение и жизнь"],["Чернильный","#0E1117","Ясность и устойчивость"],["Слоновая кость","#F7F4EC","Тепло и пространство"]],
    typeTitle: "Визуальный голос",
    typeBody: "El Messiri придаёт арабским заголовкам редакционный характер, а Rubik обеспечивает комфортное чтение. Пространство, спокойный контраст и точные линии важнее лишнего декора.",
    principlesTitle: "Принципы дизайна",
    principles: [["Сначала ясность","Читаемость важнее декоративного эффекта."],["Один стиль, много языков","Бренд сохраняет целостность на арабском, английском и русском."],["Осмысленная простота","У каждого цвета и элемента есть своя функция."],["Человечный дизайн","Понятный и быстрый интерфейс на телефоне и компьютере."]],
    back: "На главную QAMARIYA",
    about: "Об основателе",
    admin: "Панель управления",
    footer: "QAMARIYA · Фирменный стиль · Базовая редакция"
  }
} as const;

type Locale = keyof typeof copy;

export function generateStaticParams() {
  return Object.keys(copy).map(locale => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(copy, locale)) return {};
  const titles: Record<Locale, string> = { ar: "هوية قمرية", en: "QAMARIYA Brand Identity", ru: "Фирменный стиль QAMARIYA" };
  return { title: titles[locale as Locale], description: copy[locale as Locale].intro, robots: { index: false, follow: true } };
}

export default async function BrandIdentityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!Object.hasOwn(copy, raw)) notFound();
  const locale = raw as Locale;
  const t = copy[locale];
  const rtl = locale === "ar";
  return (
    <main className="brand-page" dir={rtl ? "rtl" : "ltr"} lang={locale}>
      <header className="brand-header">
        <Link href={`/${locale}`} className="brand-wordmark"><Image src="/assets/brand/emblem-rosette.svg" alt="" width={42} height={42} /><span>QAMARIYA<small>PERSONAL PLATFORM</small></span></Link>
        <nav aria-label={locale === "ar" ? "روابط الهوية" : locale === "ru" ? "Навигация по бренду" : "Brand navigation"}>
          <Link href={`/${locale}`}>{t.back}</Link><Link href={`/${locale}/about`}>{t.about}</Link><Link href={`/${locale}/admin`}>{t.admin}</Link>
          <div className="brand-locale-switch" aria-label={locale === "ar" ? "لغة الموقع" : locale === "ru" ? "Язык сайта" : "Site language"}>
            {(["ar", "en", "ru"] as const).map(item => <Link key={item} href={`/${item}/brand`} aria-current={locale === item ? "page" : undefined}>{item.toUpperCase()}</Link>)}
          </div>
        </nav>
      </header>
      <section className="brand-hero">
        <div><p className="brand-eyebrow">{t.eyebrow}</p><h1>{t.title}</h1><p className="brand-intro">{t.intro}</p><div className="brand-meta"><span>ARABIC ROOTS</span><span>·</span><span>ENGINEERED FOR CURIOSITY</span></div></div>
        <div className="brand-hero-art"><Image src="/assets/brand/emblem-rosette.svg" alt="QAMARIYA radial emblem" width={512} height={512} priority /><span>01 / THE SYMBOL</span></div>
      </section>
      <section className="brand-story"><p className="brand-eyebrow">01 — THE IDEA</p><div><h2>{t.storyTitle}</h2><p>{t.story}</p></div></section>
      <section className="brand-marks"><div className="brand-section-head"><p className="brand-eyebrow">02 — THE MARKS</p><h2>{t.markTitle}</h2></div>
        <article className="brand-mark-card arch-card"><div className="mark-art"><Image src="/assets/brand/emblem-arch.svg" alt="QAMARIYA arch emblem" width={320} height={176} /></div><div><h3>{t.arch}</h3><p>{t.archBody}</p></div></article>
        <article className="brand-mark-card rosette-card"><div className="mark-art"><Image src="/assets/brand/emblem-rosette.svg" alt="QAMARIYA rosette emblem" width={240} height={240} /></div><div><h3>{t.rosette}</h3><p>{t.rosetteBody}</p></div></article>
        <div className="brand-logo-row"><div><Image src="/assets/brand/logo-dark.png" alt="QAMARIYA dark logo" width={640} height={320} /></div><div><Image src="/assets/brand/logo-light.png" alt="QAMARIYA light logo" width={640} height={320} /></div></div>
      </section>
      <section className="brand-palette"><div className="brand-section-head"><p className="brand-eyebrow">03 — THE COLOURS</p><h2>{t.paletteTitle}</h2></div><div className="palette-grid">{t.palette.map(([name,hex,meaning])=><article className="swatch" key={hex}><div className="swatch-colour" style={{backgroundColor:hex}}/><strong>{name}</strong><code>{hex}</code><small>{meaning}</small></article>)}</div></section>
      <section className="brand-type"><div><p className="brand-eyebrow">04 — TYPOGRAPHY</p><h2>{t.typeTitle}</h2><p>{t.typeBody}</p></div><div className="type-specimen"><span>قمرية</span><strong>QAMARIYA</strong><small>El Messiri · Rubik</small></div></section>
      <section className="brand-principles"><div className="brand-section-head"><p className="brand-eyebrow">05 — THE EXPERIENCE</p><h2>{t.principlesTitle}</h2></div><div className="principle-grid">{t.principles.map(([title,body],i)=><article key={title}><span>0{i+1}</span><h3>{title}</h3><p>{body}</p></article>)}</div></section>
      <footer className="brand-footer"><span>{t.footer}</span><Link href={`/${locale}`}>{t.back} ↗</Link></footer>
      <style>{`
        .brand-page{--ivory:#F7F4EC;--ink:#0E1117;--blue:#002D62;--red:#B00020;--gold:#FFBF00;--green:#097969;min-height:100svh;background:var(--ivory);color:var(--ink);font-family:var(--font-body,Arial,sans-serif)}
        .brand-header{min-height:82px;padding:14px clamp(20px,5vw,76px);display:flex;align-items:center;justify-content:space-between;gap:24px;border-bottom:1px solid #0e11171b}
        .brand-wordmark{display:flex;align-items:center;gap:12px;font-weight:700;letter-spacing:.14em;font-size:13px}.brand-wordmark img{width:42px;height:42px}.brand-wordmark span{display:grid;gap:4px}.brand-wordmark small{font-size:8px;letter-spacing:.18em;color:var(--green)}
        .brand-header nav{display:flex;align-items:center;flex-wrap:wrap;gap:clamp(10px,2vw,24px);font-size:12px;color:#0e1117a8}.brand-header nav>a{min-height:42px;display:inline-flex;align-items:center;padding:0 3px}.brand-locale-switch{display:flex;align-items:center;gap:2px;padding:3px;border:1px solid #0e11171f;border-radius:999px;background:#ffffff80}.brand-locale-switch a{min-width:36px;min-height:34px;display:grid;place-items:center;border-radius:999px;font-size:10px;font-weight:650}.brand-locale-switch a[aria-current=page]{color:#fff;background:var(--blue)}
        .brand-hero{max-width:1440px;margin:auto;min-height:610px;padding:90px clamp(24px,8vw,120px);display:grid;grid-template-columns:1.15fr .85fr;align-items:center;gap:60px;background:radial-gradient(ellipse at 82% 46%,#002d6210,transparent 36%),var(--ivory)}
        .brand-eyebrow{margin:0 0 22px;color:var(--green);font-size:10px;font-weight:700;letter-spacing:.16em}
        .brand-page h1{max-width:12ch;margin:0;font:600 clamp(42px,6.2vw,82px)/1.12 var(--font-display,Georgia,serif);letter-spacing:-.04em}
        .brand-intro{max-width:600px;margin:26px 0 0;color:#0e1117b8;font-size:16px;line-height:2}
        .brand-meta{display:flex;gap:10px;align-items:center;margin-top:38px;color:#002d62;font-size:9px;letter-spacing:.15em}
        .brand-hero-art{position:relative;display:grid;place-items:center;min-height:390px}.brand-hero-art img{width:min(100%,360px);height:auto;filter:drop-shadow(0 26px 36px #002d621c)}.brand-hero-art span{position:absolute;bottom:2px;right:0;font-size:9px;letter-spacing:.16em;color:#0e11177a}
        .brand-story{padding:90px clamp(24px,10vw,150px);display:grid;grid-template-columns:.65fr 1.35fr;gap:70px;background:#fff}
        .brand-page h2{margin:0;font:600 clamp(30px,4vw,48px)/1.2 var(--font-display,Georgia,serif)}.brand-story p:not(.brand-eyebrow),.brand-type p:not(.brand-eyebrow){max-width:780px;color:#0e1117b8;font-size:16px;line-height:2}
        .brand-marks,.brand-palette,.brand-principles{max-width:1440px;margin:auto;padding:100px clamp(24px,8vw,110px)}
        .brand-section-head{margin-bottom:38px}.brand-mark-card{display:grid;grid-template-columns:.8fr 1.2fr;align-items:center;gap:50px;padding:38px 0;border-top:1px solid #0e11171b}.mark-art{min-height:220px;display:grid;place-items:center;background:#002d6208;border-radius:4px}.mark-art img{max-width:80%;height:auto}.brand-mark-card h3,.principle-grid h3{margin:0 0 12px;font:600 24px var(--font-display,Georgia,serif)}.brand-mark-card p,.principle-grid p{margin:0;color:#0e1117a8;line-height:1.9;font-size:14px}
        .rosette-card .mark-art{background:#0e1117}.rosette-card h3{color:var(--blue)}
        .brand-logo-row{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:34px}.brand-logo-row div{min-height:180px;display:grid;place-items:center;padding:24px;background:#fff}.brand-logo-row div+div{background:var(--ink)}.brand-logo-row img{width:min(100%,420px);height:auto;object-fit:contain}
        .brand-palette{border-top:1px solid #0e11171b}.palette-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px}.swatch{display:grid;gap:9px;font-size:12px}.swatch-colour{height:120px;border-radius:3px;border:1px solid #0e11171b}.swatch code{font-size:11px;color:#0e11177a}.swatch small{color:#0e1117a8}
        .brand-type{padding:90px clamp(24px,10vw,150px);display:grid;grid-template-columns:1fr 1fr;gap:70px;align-items:center;background:#002D62;color:white}.brand-type .brand-eyebrow{color:#FFBF00}.brand-type p:not(.brand-eyebrow){color:#ffffffb8}.type-specimen{display:grid;gap:12px;text-align:center}.type-specimen span{font:600 clamp(60px,10vw,120px) var(--font-display,serif)}.type-specimen strong{font-size:clamp(24px,4vw,42px);letter-spacing:.16em}.type-specimen small{color:#ffffff8c;letter-spacing:.14em}
        .brand-principles{padding-top:100px;padding-bottom:100px}.principle-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:26px}.principle-grid article{padding-top:18px;border-top:1px solid #0e11174a}.principle-grid article>span{display:block;margin-bottom:32px;color:var(--red);font-size:11px;letter-spacing:.12em}
        .brand-footer{min-height:78px;padding:20px clamp(24px,6vw,90px);display:flex;align-items:center;justify-content:space-between;gap:20px;border-top:1px solid #0e11171b;color:#0e11177a;font-size:10px;letter-spacing:.08em}
        [dir=rtl] .brand-page h1,[dir=rtl] .brand-page h2,[dir=rtl] .brand-page h3{letter-spacing:0;line-height:1.35}[dir=rtl] .brand-eyebrow{letter-spacing:0}
        .brand-page a:focus-visible{outline:3px solid var(--red);outline-offset:4px}
        @media(max-width:800px){.brand-header{align-items:flex-start}.brand-header nav{flex-wrap:wrap;justify-content:flex-end;font-size:11px}.brand-hero{min-height:auto;grid-template-columns:1fr;gap:28px;padding-top:68px;padding-bottom:62px}.brand-hero-art{min-height:260px}.brand-hero-art img{width:min(72vw,280px)}.brand-story,.brand-type{grid-template-columns:1fr;gap:24px;padding-top:62px;padding-bottom:62px}.brand-marks,.brand-palette,.brand-principles{padding-top:66px;padding-bottom:66px}.brand-mark-card{grid-template-columns:1fr;gap:24px}.palette-grid{grid-template-columns:repeat(2,1fr)}.principle-grid{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:480px){.brand-header{flex-direction:column}.brand-header nav{justify-content:flex-start}.brand-meta{font-size:8px}.brand-logo-row{grid-template-columns:1fr}.principle-grid{grid-template-columns:1fr}.swatch-colour{height:92px}.brand-footer{align-items:flex-start;flex-direction:column}}
      `}</style>
    </main>
  );
}
