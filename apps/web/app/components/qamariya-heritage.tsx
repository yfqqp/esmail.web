import Image from "next/image";
import Link from "next/link";

const copy = {
  ar: {
    eyebrow: "حكاية قمرية",
    photoSlotLabel: "موضع صورة — أضف الصورة الأصلية",
    engravingLabel: "نقشٌ من الذاكرة",
    janbiyaPhotoPrompt: "ضع هنا صورة أصلية واضحة لتفصيل الجنبية اليمنية أو غمدها.",
    qamariyaPhotoPrompt: "ضع هنا صورة قمرية يمنية أصلية كاملة داخل قوس معماري.",
    janbiyaStudyPhotoPrompt: "ضع هنا لوحة لأنواع الجنبية اليمنية وتفاصيل مقابضها.",
    sashPhotoPrompt: "ضع هنا صورة قريبة لنقش حزام الجنبية وتطريزه.",
    qamariyaStudyPhotoPrompt: "ضع هنا صورة مستقلة ثانية لتكوينات القمرية والزجاج الملوّن.",
    title: "من نافذةٍ يمنية، إلى مساحةٍ تتّسع للحلم.",
    intro: "قمرية ليست اسماً عابراً؛ إنها نافذة الضوء في البيت اليمني، حيث يعبر النهار من الزجاج الملوّن ويتحوّل إلى حكاية من ألوان وظلال.",
    body: "استلهمنا من القمرية قوسها وتكويناتها الزجاجية؛ ومن الجنبية خطوط النقش ودقّة الحرفة ووقار التفاصيل. لم نأخذ الرمز بوصفه زينة، بل جعلناه لغة تصميم: ضوءٌ يفتح الطريق، ونقشٌ يحفظ الأثر، ومساحة تجمعهما.",
    home: "ومن عدن واليمن تبدأ الحكاية: جذورٌ لا تُختصر في صورة، وبيتٌ نحمله معنا أينما اتّسعت خطانا. هنا تلتقي الذاكرة بالمعرفة، والحرفة بالتقنية، لتصبح قمرية بيتاً رقمياً للأفكار والإنجازات والمشاريع.",
    signature: "ضوءٌ من البيت. أثرٌ من الجذور. وأفقٌ مفتوح.",
    action: "اكتشف حكاية الهوية",
    actionHref: "/brand",
    alt: "تفاصيل هوية قمرية والزجاج المعماري الملوّن",
    references: ["القمرية اليمنية", "زخارف العمارة اليمنية", "أنواع الجنبية اليمنية", "نقوش حزام الجنبية"],
    referenceNote: "مفردات مستلهمة من المراجع المصوّرة: القوس الزجاجي، الوردة الهندسية، زخارف الحزام، وتفاصيل غمد الجنبية.",
    janbiyaCaption: "موضع لصورة قريبة تُظهر زخرفة الجنبية وحرفية النقش.",
    janbiyaAlt: "تفصيل قريب لنقش زخرفي على الجنبية اليمنية",
    qamariyaCaption: "صورة قمرية يمنية أصلية تُظهر الضوء الملوّن داخل القوس المعماري.",
    qamariyaAlt: "نافذة قمرية يمنية بزجاج ملوّن داخل قوس أبيض",
    janbiyaStudyCaption: "دراسة تصميمية تُظهر تنوّع أشكال الجنبية وتفاصيلها.",
    janbiyaStudyAlt: "لوحة مرجعية لأشكال الخناجر والجنبية اليمنية.",
    sashAlt: "تفصيل زخرفي لحزام الجنبية بوحدات هندسية متكررة.",
    qamariyaStudyAlt: "لوحة مرجعية لتصاميم النوافذ القمرية اليمنية والزجاج الملوّن.",
    sashCaption: "نقش الحزام: تكرار هندسي وألوان مستوحاة من الحرفة اليمنية.",
    qamariyaStudyCaption: "دراسة ثانية لتكوينات القمرية والزجاج الملوّن.",
  },
  en: {
    eyebrow: "THE QAMARIYA STORY",
    photoSlotLabel: "IMAGE SLOT — ADD ORIGINAL PHOTO",
    engravingLabel: "A MARK FROM MEMORY",
    janbiyaPhotoPrompt: "Add a clear original photo of a Yemeni Janbiya or its sheath.",
    qamariyaPhotoPrompt: "Add a complete original Yemeni Qamariya window within its architectural arch.",
    janbiyaStudyPhotoPrompt: "Add a reference sheet of Yemeni Janbiya forms and handle details.",
    sashPhotoPrompt: "Add a close-up photo of Janbiya belt engraving and embroidery.",
    qamariyaStudyPhotoPrompt: "Add a second, separate photo of Qamariya forms and coloured glass.",
    title: "From a Yemeni window to a space made for possibility.",
    intro: "Qamariya is more than a name. It is the light-filled stained-glass fanlight found in Yemeni homes, where daylight becomes a quiet composition of colour and shadow.",
    body: "The Qamariya lends us its arch and glass geometry; the Janbiya lends us the rhythm of its engraving, the patience of its craft and the dignity of its details. These are not decorations added at the end. They form a visual language: light that opens a path, patterns that carry memory, and a space where both belong.",
    home: "The story begins in Aden and Yemen: roots that cannot be reduced to a single image, and a sense of home carried wherever the journey leads. Here, memory meets learning, craft meets technology, and QAMARIYA becomes a digital home for ideas, milestones and work in progress.",
    signature: "Light from home. A mark of heritage. An open horizon.",
    action: "Explore the brand story",
    actionHref: "/brand",
    alt: "QAMARIYA identity details and coloured architectural glass",
    references: ["Yemeni Qamariya", "Yemeni architectural ornament", "Janbiya forms", "Janbiya belt engraving"],
    referenceNote: "Visual vocabulary drawn from the supplied references: stained-glass arches, geometric rosettes, belt ornament and Janbiya sheath details.",
    janbiyaCaption: "A reserved space for a close-up photo of Janbiya ornament and engraving craft.",
    janbiyaAlt: "Close-up detail of Yemeni Janbiya ornamental engraving",
    qamariyaCaption: "A reserved space for an original Yemeni Qamariya showing coloured light within its arch.",
    qamariyaAlt: "Yemeni stained-glass Qamariya window set within a white arch",
    janbiyaStudyCaption: "A design study exploring Janbiya forms and details.",
    janbiyaStudyAlt: "Reference sheet showing different Yemeni Janbiya dagger forms.",
    sashAlt: "Decorative Yemeni Janbiya belt detail with repeating geometric motifs.",
    qamariyaStudyAlt: "Reference sheet of Yemeni Qamariya windows and stained-glass patterns.",
    sashCaption: "Belt ornament: repeated geometry and colours drawn from Yemeni craft.",
    qamariyaStudyCaption: "A second study of Qamariya forms and coloured glass.",
  },
  ru: {
    eyebrow: "ИСТОРИЯ QAMARIYA",
    photoSlotLabel: "МЕСТО ДЛЯ ФОТО — ДОБАВЬТЕ ОРИГИНАЛ",
    engravingLabel: "ЗНАК ПАМЯТИ",
    janbiyaPhotoPrompt: "Добавьте оригинальное фото йеменской джамбии или её ножен.",
    qamariyaPhotoPrompt: "Добавьте полное оригинальное фото йеменской камарии в архитектурной арке.",
    janbiyaStudyPhotoPrompt: "Добавьте подборку форм йеменской джамбии и деталей рукоятей.",
    sashPhotoPrompt: "Добавьте крупный план гравировки и вышивки пояса джамбии.",
    qamariyaStudyPhotoPrompt: "Добавьте отдельное второе фото форм камарии и цветного стекла.",
    title: "Из йеменского окна — в пространство новых возможностей.",
    intro: "Qamariya — это не просто имя. Это цветное стеклянное окно-фрамуга в йеменском доме, через которое дневной свет превращается в тихую композицию цвета и тени.",
    body: "У Qamariya мы заимствуем арку и геометрию цветного стекла; у джамбии — ритм гравировки, терпение ремесла и достоинство деталей. Это не просто украшения: они становятся визуальным языком — свет открывает путь, орнамент хранит память, а пространство соединяет их.",
    home: "Эта история начинается в Адене и Йемене: корни невозможно свести к одной картинке, а чувство дома мы несём с собой, куда бы ни вела дорога. Здесь память встречается с познанием, ремесло — с технологиями, а QAMARIYA становится цифровым домом для идей, достижений и новых проектов.",
    signature: "Свет родного дома. След наследия. Открытый горизонт.",
    action: "История фирменного стиля",
    actionHref: "/brand",
    alt: "Элементы айдентики QAMARIYA и цветное архитектурное стекло",
    references: ["Йеменская камария", "Йеменский архитектурный орнамент", "Формы джамбии", "Гравировка пояса джамбии"],
    referenceNote: "Визуальный язык основан на цветных стеклянных арках, геометрических розетках, орнаменте пояса и деталях ножен джамбии.",
    janbiyaCaption: "Место для крупного фото орнамента джамбии и мастерства гравировки.",
    janbiyaAlt: "Крупный план декоративной гравировки йеменской джамбии",
    qamariyaCaption: "Место для оригинального фото йеменской камарии с цветным светом в архитектурной арке.",
    qamariyaAlt: "Йеменское окно камария с цветным стеклом в белой арке",
    janbiyaStudyCaption: "Дизайн-исследование форм и деталей джамбии.",
    janbiyaStudyAlt: "Таблица с различными формами йеменской джамбии.",
    sashAlt: "Декоративная деталь пояса джамбии с повторяющимся геометрическим узором.",
    qamariyaStudyAlt: "Подборка йеменских окон камария и узоров цветного стекла.",
    sashCaption: "Орнамент пояса: повторяющаяся геометрия и цвета йеменского ремесла.",
    qamariyaStudyCaption: "Второе исследование форм камарии и цветного стекла.",
  }
} as const;

export default function QamariyaHeritage({ locale, compact = false }: { locale: "ar" | "en" | "ru"; compact?: boolean }) {
  const t = copy[locale];
  const base = `/${locale}`;
  return (
    <section className={compact ? "qam-heritage qam-heritage-compact" : "qam-heritage"} aria-labelledby="qam-heritage-title">
      <div className="qam-heritage-art" aria-label={t.alt}>
        <div className="qam-heritage-art-frame">
          <Image className="qam-heritage-arch" src="/assets/brand/emblem-arch.svg" alt="" width={720} height={560} />
          <Image className="qam-heritage-rosette" src="/assets/brand/emblem-rosette.svg" alt="" width={320} height={320} />
          <Image className="qam-heritage-composition" src="/assets/brand/og-image.svg" alt={t.alt} width={1200} height={630} />
        </div>
        <figure className="qam-heritage-source-detail">
          <div className="qam-photo-placeholder" role="img" aria-label={t.janbiyaPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.janbiyaPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div>
          <figcaption>{t.janbiyaCaption}</figcaption>
        </figure>
        <figure className="qam-heritage-source-detail qam-heritage-qamariya-detail">
          <div className="qam-photo-placeholder" role="img" aria-label={t.qamariyaPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.qamariyaPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div>
          <figcaption>{t.qamariyaCaption}</figcaption>
        </figure>
        <div className="qam-janbiya-engraving" aria-hidden="true">
          <svg viewBox="0 0 100 300" role="presentation">
            <path className="qam-janbiya-outline" d="M50 12 C39 12 35 25 39 38 L44 55 L44 85 C27 108 19 135 22 169 C24 208 35 249 50 284 C65 249 76 208 78 169 C81 135 73 108 56 85 L56 55 L61 38 C65 25 61 12 50 12Z" />
            <path className="qam-janbiya-detail" d="M39 39 Q50 48 61 39 M44 59 Q50 68 56 59 M29 126 Q50 139 71 126 M25 153 Q50 166 75 153 M28 181 Q50 194 72 181 M34 211 Q50 224 66 211 M42 242 Q50 250 58 242" />
            <path className="qam-janbiya-detail" d="M50 91 L50 267 M38 112 L50 124 L62 112 M32 145 L50 158 L68 145 M34 176 L50 189 L66 176 M40 207 L50 220 L60 207" />
          </svg>
          <span>{t.engravingLabel}</span>
        </div>
      </div>
      <div className="qam-heritage-copy">
        <p className="qam-eyebrow"><span />{t.eyebrow}</p>
        <h2 id="qam-heritage-title">{t.title}</h2>
        <p className="qam-heritage-lead">{t.intro}</p>
        <p>{t.body}</p>
        <p>{t.home}</p>
        <div className="qam-heritage-reference" aria-label={t.referenceNote}>
          <p>{t.referenceNote}</p>
          <ul>{t.references.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div className="qam-heritage-gallery" aria-label={t.referenceNote}>
          <figure><div className="qam-photo-placeholder" role="img" aria-label={t.janbiyaStudyPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.janbiyaStudyPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div><figcaption>{t.janbiyaStudyCaption}</figcaption></figure>
          <figure><div className="qam-photo-placeholder" role="img" aria-label={t.sashPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.sashPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div><figcaption>{t.sashCaption}</figcaption></figure>
          <figure><div className="qam-photo-placeholder" role="img" aria-label={t.qamariyaStudyPhotoPrompt}><span>{t.photoSlotLabel}</span><strong>{t.qamariyaStudyPhotoPrompt}</strong><small>QAMARIYA · HERITAGE ARCHIVE</small></div><figcaption>{t.qamariyaStudyCaption}</figcaption></figure>
        </div>
        <div className="qam-heritage-divider" aria-hidden="true" />
        <p className="qam-heritage-signature">{t.signature}</p>
        <Link className="qam-button qam-button-quiet" href={base + t.actionHref}>{t.action}<span aria-hidden="true">↗</span></Link>
      </div>
    </section>
  );
}
