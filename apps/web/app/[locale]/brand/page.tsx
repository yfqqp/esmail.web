import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import QamariyaHeritage from "../../components/qamariya-heritage";

const copy = {
  ar: {
    eyebrow: "QAMARIYA · BRAND IDENTITY",
    metaRoots: "جذور عربية", metaPromise: "فضول يصنع المستقبل",
    craftEyebrow: "03 — الحرفة", windowEyebrow: "04 — النافذة", marksEyebrow: "05 — العلامات", colorsEyebrow: "06 — الألوان", typographyEyebrow: "07 — الخطوط", experienceEyebrow: "08 — التجربة",
    photoSlotLabel: "موضع صورة — أضف الصورة الأصلية",
    craftPhotoPrompt: "ضع هنا صورة أصلية عالية الدقة لتفصيل الجنبية اليمنية أو غمدها، لقطة قريبة وواضحة للنقش.",
    craftStudyPhotoPrompt: "ضع هنا لوحة مرجعية واضحة لأنواع الجنبية اليمنية ومقابضها وأغمادها.",
    beltPhotoPrompt: "ضع هنا صورة قريبة لحزام الجنبية وتطريزه وخيوطه الذهبية أو الفضية.",
    qamariyaPhotoPrompt: "ضع هنا صورة قمرية يمنية أصلية كاملة، يظهر فيها القوس والزجاج الملوّن بوضوح.",
    qamariyaDetailPhotoPrompt: "ضع هنا صورة ثانية مستقلة لتفاصيل الزجاج الملوّن أو تقسيمات القمرية.",
    title: "هوية تنطلق من الضوء، وتبني جسورًا بين الفكرة والأثر.",
    intro: "قمرية مساحة شخصية مستقلة للتعلّم والهندسة وصناعة التجارب الرقمية. هويتها تستلهم القمر والعمارة الهندسية والزخارف المتناظرة، وتجمع بين جذور عربية وروح تقنية معاصرة.",
    storyTitle: "لماذا قمرية؟",
    story: "القمر لا يصنع ضوءه، لكنه يعكسه ويمنح العتمة ملامح. هذه الفكرة تلخّص روح قمرية: التقاط المعرفة، تحويلها إلى عمل واضح، ومشاركة أثرها. الاسم عربي، لكن التجربة منفتحة على العالم ومتعددة اللغات.",
    craftTitle: "من النقش إلى لغة الهوية",
    craftBody: "تفاصيل الجنبية اليمنية ليست زخرفة عابرة؛ إنها أثر يدٍ تعرف المادة والصبر والتوازن. نقرأ في هذا التفصيل إيقاع الخطوط وتكرار الوحدات ودقة الحفر، ثم نترجم هذه المبادئ إلى فواصل الموقع وإطاراته وتفاصيله الصغيرة. هكذا تبقى الحرفة حاضرة في التجربة الرقمية من دون أن تتحول إلى زينة تطغى على المحتوى.",
    craftCaption: "هذا الموضع مخصّص للصورة الأصلية التي ستضيفها لاحقاً؛ وستكون مرجعاً بصرياً للحرفة والنقش.",
    craftAlt: "تفصيل زخرفي أصلي من دراسة تصميم الجنبية اليمنية",
    craftStudyCaption: "دراسة شكل الجنبية وتفاصيلها الزخرفية.",
    craftStudyAlt: "لوحة مرجعية تضم أشكال الجنبية اليمنية وتفاصيل مقابضها وأغمادها.",
    beltStudyAlt: "نقش حزام الجنبية اليمني بوحدات زخرفية متكررة.",
    beltStudyCaption: "تفاصيل زخرفة الحزام وتكرار الوحدات الهندسية.",
    qamariyaStudyTitle: "القمرية بوصفها عمارةً للضوء",
    qamariyaStudyBody: "القوس والزجاج الملوّن ليسا مجرد شكل؛ إنهما طريقة يمنية لصناعة الضوء داخل البيت. ستُستخدم الصورة الأصلية التي ستضيفها مرجعاً لتكوينات القوس وتدرّج الألوان، إلى جانب مرجع الحرفة والنقش.",
    qamariyaStudyCaption: "موضع للصورة الأصلية للقمرية اليمنية — مرجع لدراسة القوس والزجاج الملوّن.",
    qamariyaStudyAlt: "تصميم قمرية يمنية بزجاج ملوّن داخل قوس معماري",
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
    metaRoots: "ARABIC ROOTS", metaPromise: "ENGINEERED FOR CURIOSITY",
    craftEyebrow: "03 — THE CRAFT", windowEyebrow: "04 — THE WINDOW", marksEyebrow: "05 — THE MARKS", colorsEyebrow: "06 — THE COLOURS", typographyEyebrow: "07 — TYPOGRAPHY", experienceEyebrow: "08 — THE EXPERIENCE",
    photoSlotLabel: "IMAGE SLOT — ADD ORIGINAL PHOTO",
    craftPhotoPrompt: "Add a high-resolution original close-up of a Yemeni Janbiya, sheath or engraved detail.",
    craftStudyPhotoPrompt: "Add a clear reference image showing Yemeni Janbiya forms, handles and sheaths.",
    beltPhotoPrompt: "Add a close-up of a Janbiya belt, its embroidery and gold or silver threads.",
    qamariyaPhotoPrompt: "Add a complete original Yemeni Qamariya window showing its arch and coloured glass.",
    qamariyaDetailPhotoPrompt: "Add a separate detail image of the coloured glass or Qamariya divisions.",
    title: "A quiet light between ideas and the things we make.",
    intro: "QAMARIYA is an independent space for learning, engineering and thoughtful digital experiences. Its identity draws on the moon, architectural geometry and radial patterns—bringing an Arabic point of view into a contemporary, multilingual world.",
    storyTitle: "Why QAMARIYA?",
    story: "The moon does not create its own light; it reflects it and gives shape to the dark. That is the spirit of QAMARIYA: gather knowledge, turn it into clear work, and share what it makes possible. The name is Arabic; the experience is open to the world.",
    craftTitle: "From engraving to a visual language",
    craftBody: "The details of the Yemeni Janbiya are not incidental decoration. They carry the trace of a hand trained by material, patience and balance. In this original detail, we read the rhythm of lines, repeated units and careful engraving, then translate those principles into the site’s dividers, frames and small interface details. Craft remains part of the digital experience without overpowering its content.",
    craftCaption: "This space is reserved for the original photo you will add later, serving as a visual reference for craft and engraving.",
    craftAlt: "Original ornamental detail from a Yemeni Janbiya design study",
    craftStudyCaption: "A study of Janbiya forms and their ornamental details.",
    craftStudyAlt: "Reference sheet of Yemeni Janbiya forms, handles and sheaths.",
    beltStudyAlt: "Yemeni Janbiya belt engraving with repeated ornamental motifs.",
    beltStudyCaption: "Belt ornament details and repeated geometric units.",
    qamariyaStudyTitle: "The Qamariya as an architecture of light",
    qamariyaStudyBody: "The arch and coloured glass are more than a shape: they are a Yemeni way of shaping daylight inside the home. The original photo you add will guide the arch proportions and colour rhythm, alongside the craft and engraving reference.",
    qamariyaStudyCaption: "Reserved for an original Yemeni Qamariya photo — a reference for the arch and coloured-glass study.",
    qamariyaStudyAlt: "Yemeni Qamariya window design with coloured glass in an architectural arch",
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
    metaRoots: "АРАБСКИЕ КОРНИ", metaPromise: "ИНТЕРЕС К НОВОМУ",
    craftEyebrow: "03 — РЕМЕСЛО", windowEyebrow: "04 — ОКНО", marksEyebrow: "05 — ЗНАКИ", colorsEyebrow: "06 — ЦВЕТА", typographyEyebrow: "07 — ТИПОГРАФИКА", experienceEyebrow: "08 — ОПЫТ",
    photoSlotLabel: "МЕСТО ДЛЯ ФОТО — ДОБАВЬТЕ ОРИГИНАЛ",
    craftPhotoPrompt: "Добавьте оригинальное фото высокого разрешения: крупный план йеменской джамбии, ножен или гравировки.",
    craftStudyPhotoPrompt: "Добавьте наглядную подборку форм йеменской джамбии, рукоятей и ножен.",
    beltPhotoPrompt: "Добавьте крупный план пояса джамбии, вышивки и золотых или серебряных нитей.",
    qamariyaPhotoPrompt: "Добавьте полное оригинальное фото йеменской камарии с аркой и цветным стеклом.",
    qamariyaDetailPhotoPrompt: "Добавьте отдельное фото деталей цветного стекла или переплётов камарии.",
    title: "Тихий свет между идеями и тем, что мы создаём.",
    intro: "QAMARIYA — независимое пространство для обучения, инженерии и продуманных цифровых проектов. В основе стиля — луна, архитектурная геометрия и радиальные орнаменты: арабские корни в современном многоязычном мире.",
    storyTitle: "Почему QAMARIYA?",
    story: "Луна не создаёт собственный свет — она отражает его и придаёт очертания темноте. Такова идея QAMARIYA: собирать знания, превращать их в ясную работу и делиться результатом. Название арабское, а пространство открыто всему миру.",
    craftTitle: "От гравировки к языку айдентики",
    craftBody: "Детали йеменской джамбии — не случайное украшение. В них сохраняется след руки, знающей материал, терпение и равновесие. В этом фрагменте мы видим ритм линий, повторение элементов и точность гравировки, а затем переносим эти принципы в разделители, рамки и небольшие детали интерфейса. Так ремесло остаётся частью цифрового опыта, не заслоняя содержание.",
    craftCaption: "Это место предназначено для оригинального фото, которое вы добавите позже: визуального источника для темы ремесла и гравировки.",
    craftAlt: "Оригинальная декоративная деталь из эскиза йеменской джамбии",
    craftStudyCaption: "Исследование формы джамбии и декоративных деталей.",
    craftStudyAlt: "Подборка форм йеменской джамбии, рукоятей и ножен.",
    beltStudyAlt: "Гравировка пояса йеменской джамбии с повторяющимися орнаментами.",
    beltStudyCaption: "Детали орнамента пояса и повторяющиеся геометрические элементы.",
    qamariyaStudyTitle: "Камария как архитектура света",
    qamariyaStudyBody: "Арка и цветное стекло — это не просто форма, а йеменский способ создавать свет внутри дома. Добавленное вами оригинальное фото поможет определить пропорции арки и ритм цвета наряду с визуальным источником ремесла и гравировки.",
    qamariyaStudyCaption: "Место для оригинального фото йеменской камарии — визуального источника для изучения арки и цветного стекла.",
    qamariyaStudyAlt: "Йеменская камария с цветным стеклом в архитектурной арке",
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
      <SiteHeader locale={locale} nav={[[t.back, `/${locale}`] as const, [t.about, `/${locale}/about`] as const]} />
      <section className="brand-hero">
        <div><p className="brand-eyebrow">{t.eyebrow}</p><h1>{t.title}</h1><p className="brand-intro">{t.intro}</p><div className="brand-meta"><span>{t.metaRoots}</span><span aria-hidden="true">·</span><span>{t.metaPromise}</span></div></div>
        <div className="brand-hero-art"><Image src="/assets/brand/emblem-rosette.svg" alt="QAMARIYA radial emblem" width={512} height={512} priority /><span>01 / THE SYMBOL</span></div>
      </section>
      <QamariyaHeritage locale={locale} compact />
      <section className="brand-craft-story" aria-labelledby="brand-craft-title">
        <div className="brand-craft-image">
          <div className="brand-photo-placeholder" role="img" aria-label={t.craftPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.craftPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div>
          <span>HERITAGE STUDY · 01</span>
        </div>
        <div className="brand-craft-copy">
          <p className="brand-eyebrow">{t.craftEyebrow}</p>
          <h2 id="brand-craft-title">{t.craftTitle}</h2>
          <p>{t.craftBody}</p>
          <p className="brand-craft-caption">{t.craftCaption}</p>
          <div className="brand-craft-rule" aria-hidden="true" />
          <div className="brand-craft-reference-grid">
            <figure><div className="brand-photo-placeholder" role="img" aria-label={t.craftStudyPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.craftStudyPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div><figcaption>{t.craftStudyCaption}</figcaption></figure>
            <figure><div className="brand-photo-placeholder" role="img" aria-label={t.beltPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.beltPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div><figcaption>{t.beltStudyCaption}</figcaption></figure>
          </div>
        </div>
      </section>
      <section className="brand-qamariya-study" aria-labelledby="brand-qamariya-study-title">
        <div className="brand-qamariya-study-image">
          <div className="brand-photo-placeholder" role="img" aria-label={t.qamariyaPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.qamariyaPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div>
          <div className="brand-photo-placeholder" role="img" aria-label={t.qamariyaDetailPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.qamariyaDetailPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div>
          <span>HERITAGE STUDY · 02</span>
        </div>
        <div className="brand-qamariya-study-copy">
          <p className="brand-eyebrow">{t.windowEyebrow}</p>
          <h2 id="brand-qamariya-study-title">{t.qamariyaStudyTitle}</h2>
          <p>{t.qamariyaStudyBody}</p>
          <p className="brand-craft-caption">{t.qamariyaStudyCaption}</p>
          <div className="brand-craft-rule" aria-hidden="true" />
        </div>
      </section>
      <section className="brand-marks"><div className="brand-section-head"><p className="brand-eyebrow">{t.marksEyebrow}</p><h2>{t.markTitle}</h2></div>
        <article className="brand-mark-card arch-card"><div className="mark-art"><Image src="/assets/brand/emblem-arch.svg" alt="QAMARIYA arch emblem" width={320} height={176} /></div><div><h3>{t.arch}</h3><p>{t.archBody}</p></div></article>
        <article className="brand-mark-card rosette-card"><div className="mark-art"><Image src="/assets/brand/emblem-rosette.svg" alt="QAMARIYA rosette emblem" width={240} height={240} /></div><div><h3>{t.rosette}</h3><p>{t.rosetteBody}</p></div></article>
        <div className="brand-logo-row"><div><Image src="/assets/brand/logo-dark.svg" alt="QAMARIYA dark logo" width={640} height={320} /></div><div><Image src="/assets/brand/logo-light.svg" alt="QAMARIYA light logo" width={640} height={320} /></div></div>
      </section>
      <section className="brand-palette"><div className="brand-section-head"><p className="brand-eyebrow">{t.colorsEyebrow}</p><h2>{t.paletteTitle}</h2></div><div className="palette-grid">{t.palette.map(([name,hex,meaning])=><article className="swatch" key={hex}><div className="swatch-colour" style={{backgroundColor:hex}}/><strong>{name}</strong><code>{hex}</code><small>{meaning}</small></article>)}</div></section>
      <section className="brand-type"><div><p className="brand-eyebrow">{t.typographyEyebrow}</p><h2>{t.typeTitle}</h2><p>{t.typeBody}</p></div><div className="type-specimen"><span>قمرية</span><strong>QAMARIYA</strong><small>El Messiri · Rubik</small></div></section>
      <section className="brand-principles"><div className="brand-section-head"><p className="brand-eyebrow">{t.experienceEyebrow}</p><h2>{t.principlesTitle}</h2></div><div className="principle-grid">{t.principles.map(([title,body],i)=><article key={title}><span>0{i+1}</span><h3>{title}</h3><p>{body}</p></article>)}</div></section>
      <footer className="brand-footer"><span>{t.footer}</span><nav aria-label={locale === "ar" ? "روابط ذات صلة" : locale === "ru" ? "Связанные страницы" : "Related pages"}><Link href={`/${locale}/about`}>{t.about}</Link><Link href={`/${locale}/projects`}>{locale === "ar" ? "المشاريع" : locale === "ru" ? "Проекты" : "Projects"}</Link><Link href={`/${locale}/contact`}>{locale === "ar" ? "تواصل" : locale === "ru" ? "Контакты" : "Contact"}</Link><Link href={`/${locale}/experience`}>{locale === "ar" ? "المسار" : locale === "ru" ? "Опыт" : "Experience"}</Link><Link href={`/${locale}/articles`}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"}</Link><Link href={`/${locale}/social`}>{locale === "ar" ? "حساباتي" : locale === "ru" ? "Мои аккаунты" : "My links"}</Link><Link href={`/${locale}`}>{t.back} ↗</Link></nav></footer>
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
        .brand-craft-story{display:grid;grid-template-columns:minmax(220px,.7fr) 1.3fr;gap:clamp(34px,7vw,100px);align-items:center;padding:clamp(64px,9vw,120px) clamp(24px,10vw,150px);background:#fff;border-block:1px solid #0e11171b}
        .brand-craft-image{position:relative;justify-self:center;width:min(100%,290px);padding:12px 12px 38px;background:#F7F4EC;border:1px solid #0e11171b;box-shadow:0 24px 60px #0e11171a;transform:rotate(-2deg)}
        .brand-craft-image::before{content:"";position:absolute;inset:7px;border:1px solid #B0002038;pointer-events:none}
        .brand-photo-placeholder{min-height:220px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px;padding:24px;text-align:center;background:linear-gradient(145deg,#fff,#F1EBDD);border:1px dashed #002D625e;color:#002D62;position:relative;overflow:hidden}
        .brand-photo-placeholder:before{content:"";position:absolute;inset:14px;border:1px solid #B0002026;pointer-events:none}
        .brand-photo-placeholder:after{content:"";position:absolute;width:170px;height:170px;border:1px solid #002D621c;border-radius:50%;box-shadow:0 0 0 18px #002D6208,0 0 0 36px #002D6205}
        .brand-photo-placeholder>*{position:relative;z-index:1}
        .brand-photo-placeholder span{font-size:8px;letter-spacing:.18em;color:#B00020;font-weight:700}
        .brand-photo-placeholder strong{max-width:34ch;font-size:13px;line-height:1.9;font-weight:600}
        .brand-photo-placeholder small{font-size:8px;letter-spacing:.14em;color:#0E111780}
        .brand-craft-image .brand-photo-placeholder{min-height:390px}
        .brand-craft-reference-grid .brand-photo-placeholder{min-height:210px}
        .brand-qamariya-study-image .brand-photo-placeholder{min-height:280px}
        .brand-craft-image img{display:block;width:100%;height:auto;max-height:430px;object-fit:contain;background:#fff}
        .brand-craft-image span{position:absolute;inset-inline:12px;bottom:12px;text-align:center;color:#002D62;font-size:8px;letter-spacing:.18em}
        .brand-craft-copy{max-width:760px}.brand-craft-copy h2{max-width:14ch}.brand-craft-copy>p:not(.brand-eyebrow){color:#0e1117b8;font-size:15px;line-height:2}
        .brand-craft-caption{padding-inline-start:14px;border-inline-start:2px solid #FFBF00;font-size:12px!important}
        .brand-craft-rule{height:18px;max-width:260px;margin-top:28px;background:url("/assets/heritage/janbiya-belt.svg") center / auto 18px repeat-x}
        .brand-qamariya-study{display:grid;grid-template-columns:1.1fr .9fr;gap:clamp(34px,7vw,100px);align-items:center;padding:clamp(64px,9vw,120px) clamp(24px,10vw,150px);background:#F7F4EC;border-bottom:1px solid #0e11171b}
        .brand-qamariya-study-image{position:relative;max-width:680px;padding:14px;background:#fff;border:1px solid #0e11171b;box-shadow:0 24px 60px #0e11171a;display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:center}
        .brand-qamariya-study-image img{display:block;width:100%;height:100%;max-height:340px;aspect-ratio:4/5;object-fit:contain;background:#F7F4EC}
        .brand-qamariya-study-image .brand-qamariya-study-secondary{max-height:340px;object-fit:contain}
        .brand-qamariya-study-image span{grid-column:1/-1;display:block;padding:12px 4px 2px;text-align:center;color:#002D62;font-size:8px;letter-spacing:.18em}
        .brand-qamariya-study-copy{max-width:680px}.brand-qamariya-study-copy h2{max-width:14ch}.brand-qamariya-study-copy>p:not(.brand-eyebrow){color:#0e1117b8;font-size:15px;line-height:2}
        .brand-footer{min-height:78px;padding:20px clamp(24px,6vw,90px);display:flex;align-items:center;justify-content:space-between;gap:20px;border-top:1px solid #0e11171b;color:#0e11177a;font-size:10px;letter-spacing:.08em}.brand-footer nav{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:clamp(14px,2.4vw,30px)}.brand-footer nav a{min-height:40px;display:inline-flex;align-items:center;color:#002D62}.brand-footer nav a:hover{color:#B00020}
        [dir=rtl] .brand-page h1,[dir=rtl] .brand-page h2,[dir=rtl] .brand-page h3{letter-spacing:0;line-height:1.35}[dir=rtl] .brand-eyebrow{letter-spacing:0}
        .brand-page a:focus-visible{outline:3px solid var(--red);outline-offset:4px}
        @media(max-width:800px){.brand-qamariya-study-image{max-width:560px;gap:8px;padding:10px}.brand-qamariya-study-image img,.brand-qamariya-study-image .brand-qamariya-study-secondary{max-height:280px}.brand-header{align-items:flex-start}.brand-header nav{flex-wrap:wrap;justify-content:flex-end;font-size:11px}.brand-hero{min-height:auto;grid-template-columns:1fr;gap:28px;padding-top:68px;padding-bottom:62px}.brand-craft-image{width:min(72vw,260px)}.brand-hero-art{min-height:260px}.brand-hero-art img{width:min(72vw,280px)}.brand-story,.brand-type,.brand-craft-story,.brand-qamariya-study{grid-template-columns:1fr;gap:24px;padding-top:62px;padding-bottom:62px}.brand-marks,.brand-palette,.brand-principles{padding-top:66px;padding-bottom:66px}.brand-mark-card{grid-template-columns:1fr;gap:24px}.palette-grid{grid-template-columns:repeat(2,1fr)}.principle-grid{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:480px){.brand-header{flex-direction:column}.brand-header nav{justify-content:flex-start}.brand-meta{font-size:8px}.brand-logo-row{grid-template-columns:1fr}.principle-grid{grid-template-columns:1fr}.swatch-colour{height:92px}.brand-footer{align-items:flex-start;flex-direction:column}}
        /* Keep brand-story copy in a readable measure instead of stretching to the section edge. */
        .brand-story,.brand-craft-story,.brand-qamariya-study,.brand-type{min-width:0}
        .brand-story>*,.brand-craft-story>*,.brand-qamariya-study>*,.brand-type>*{min-width:0}
        .brand-story h2,.brand-craft-copy h2,.brand-qamariya-study-copy h2,.brand-section-head h2{max-width:18ch;text-wrap:balance;overflow-wrap:anywhere}
        .brand-story p:not(.brand-eyebrow),.brand-craft-copy>p:not(.brand-eyebrow),.brand-qamariya-study-copy>p:not(.brand-eyebrow),.brand-type>div>p:not(.brand-eyebrow){max-width:66ch;text-wrap:pretty;overflow-wrap:anywhere}
        .brand-footer{justify-content:center;flex-wrap:wrap;text-align:center;gap:12px 28px;letter-spacing:0}
        .brand-footer nav{justify-content:center;max-width:100%;gap:6px clamp(12px,2.4vw,28px)}
        .brand-footer nav a{white-space:normal}
        @media(max-width:800px){
          .brand-story,.brand-craft-story,.brand-qamariya-study,.brand-type{padding-inline:clamp(22px,6vw,48px)}
          .brand-story>div,.brand-craft-copy,.brand-qamariya-study-copy,.brand-type>div{width:100%;max-width:760px;margin-inline:auto}
          .brand-footer{padding-inline:20px;align-items:center}
        }
        @media(max-width:480px){
          .brand-footer{flex-direction:column;align-items:center}
          .brand-footer nav{justify-content:center}
          .brand-story h2,.brand-craft-copy h2,.brand-qamariya-study-copy h2,.brand-section-head h2{max-width:100%}
        }
      `}</style>
    </main>
  );
}
