import Link from "next/link";
import { notFound } from "next/navigation";
import { isIndexingAllowed } from "../../../../lib/indexing-policy.mjs";
import SiteHeader from "../../../components/site-header";
import { siteUrl } from "../../../../lib/site";
import { createStaticPageMetadata } from "../../../../lib/static-page-metadata.mjs";

const legal = {
  ar: {
    nav: [["الرئيسية", "/ar"], ["عنّي", "/ar/about"], ["المشاريع", "/ar/projects"], ["تواصل", "/ar/contact"]],
    privacy: {
      title: "سياسة الخصوصية", description: "كيف تتعامل قمرية مع المعلومات عند زيارة الموقع أو التواصل مع المؤسس.",
      intro: "تشرح هذه الصفحة المعلومات التي قد تُعالج عند استخدام منصة قمرية، وما الذي يحدث عندما تختار التواصل معنا.",
      sections: [
        ["1. المعلومات التي تقدمها", ["الموقع العام لا يطلب إنشاء حساب ولا يحتوي حالياً على نموذج يرسل بياناتك إلى خادم قمرية.", "أداة تجهيز رسالة التواصل تعمل داخل متصفحك وتُنشئ مسودة عبر تطبيق البريد الذي تختاره. لا ترسل الأداة الرسالة بنفسها ولا تحفظ محتوياتها في الموقع.", "إذا أرسلت رسالة بالبريد الإلكتروني، فسيتلقى المؤسس عنوانك ومحتوى الرسالة والبيانات التي تختار تضمينها."]],
        ["2. المعلومات التقنية", ["قد يعالج مزود الاستضافة وشبكة توصيل المحتوى بيانات تقنية اعتيادية لازمة لتقديم الموقع وحمايته، مثل عنوان IP ونوع المتصفح ووقت الطلب وعنوان الصفحة المطلوبة. تختلف السجلات ومدد الاحتفاظ بحسب إعدادات مزود الخدمة.", "لا يتضمن إصدار الموقع العام الحالي أدوات تحليلات إعلانية أو ملفات تعريف ارتباط لتتبّع سلوك الزوار."]],
        ["3. الخدمات الخارجية", ["قد يحمّل المتصفح الخطوط من Google Fonts، كما قد تفتح روابط خارجية مثل البريد الإلكتروني أو GitHub. عند استخدام خدمة خارجية، تخضع البيانات التي تعالجها لسياسة الخصوصية الخاصة بمزودها.", "لا نتحكم في ممارسات الخصوصية أو سياسات الاحتفاظ لدى تلك الخدمات."]],
        ["4. استخدام المعلومات ومشاركتها", ["تُستخدم الرسائل التي تختار إرسالها للرد على استفسارك أو مناقشة التعاون الذي طلبته. لا يبيع الموقع بيانات الزوار ولا يستخدمها لبناء ملفات إعلانية.", "لا تُشارك بيانات الرسائل عمداً مع جهات أخرى، باستثناء ما يلزم لتشغيل البريد أو الاستضافة أو الامتثال لالتزام قانوني."]],
        ["5. الاحتفاظ والأمان", ["تظل رسائل البريد في حسابات وخدمات البريد المستخدمة لمعالجتها، وفق إعدادات تلك الخدمات. لا توجد قاعدة بيانات لحسابات الزوار أو رسائل نماذج التواصل في الواجهة العامة الحالية.", "نستخدم ممارسات تقنية معقولة لحماية الموقع، لكن لا يمكن ضمان أمان مطلق لأي نقل أو تخزين عبر الإنترنت."]],
        ["6. خياراتك وحقوقك", ["يمكنك تجنب إرسال معلومات شخصية عبر الموقع، أو التواصل مباشرة لطلب توضيح أو حذف رسالة سبق أن أرسلتها. قد نحتاج إلى الاحتفاظ ببعض المعلومات إذا فرض القانون ذلك أو لحماية الحقوق.", "قد تختلف حقوق الخصوصية المتاحة بحسب بلد إقامتك والقانون المنطبق."]],
        ["7. تحديث السياسة والتواصل", ["قد تتغير هذه السياسة عند إضافة ميزات أو خدمات جديدة. ستُنشر النسخة المعدلة في هذه الصفحة مع تحديث تاريخ المراجعة.", "للاستفسارات المتعلقة بالخصوصية: esmailll.safwan@gmail.com."]]
      ]
    },
    terms: {
      title: "شروط الاستخدام", description: "الشروط الأساسية لاستخدام موقع قمرية ومحتواه ومشاريعه.",
      intro: "باستخدامك هذا الموقع، فإنك توافق على الالتزام بالشروط التالية. إذا لم توافق عليها، يرجى التوقف عن استخدام الموقع.",
      sections: [
        ["1. طبيعة الموقع", ["قمرية منصة شخصية تعرض معلومات عن المؤسس واهتماماته ومشاريعه وتجربته التعليمية. المحتوى تعريفي وتعليمي عام، وقد يتغير أو يُحدّث دون إشعار مسبق.", "لا يشكل أي محتوى استشارة هندسية أو مهنية أو قانونية أو مالية، ولا يُعد عرضاً ملزماً لتقديم خدمة."]],
        ["2. الملكية الفكرية", ["ما لم يُذكر خلاف ذلك، فإن النصوص والتصميم والعناصر المرئية الأصلية المنشورة في قمرية تعود إلى مؤسس الموقع أو تُستخدم بإذن أو وفق ترخيص مناسب.", "لا يجوز نسخ المحتوى الأصلي أو إعادة نشره تجارياً أو نسبته إلى طرف آخر دون إذن مسبق. يمكنك مشاركة رابط الصفحة والإشارة إلى المصدر.", "قد تتضمن الصفحات أسماء أو شعارات أو مواد تخص أطرافاً أخرى؛ تظل حقوقها لأصحابها وتخضع لشروطهم."]],
        ["3. الاستخدام المقبول", ["تتعهد بعدم محاولة تعطيل الموقع أو الوصول غير المصرح به إلى أنظمته أو اختبارها بطريقة تضر بتوافرها أو أمنها.", "لا تستخدم الموقع لنشر برمجيات ضارة أو إرسال رسائل مسيئة أو انتهاك حقوق الآخرين أو القوانين المعمول بها."]],
        ["4. المشاريع والمعلومات", ["تُعرض بعض المشاريع بوصفها تجارب أو نماذج تعليمية. قد تكون بعض الأفكار أولية أو غير مكتملة، ولا ينبغي الاعتماد عليها في تطبيقات حقيقية دون مراجعة واختبارات مستقلة.", "نبذل جهداً معقولاً لتقديم معلومات دقيقة، لكننا لا نضمن خلو المحتوى من الأخطاء أو اكتماله أو ملاءمته لغرض معين."]],
        ["5. الروابط والخدمات الخارجية", ["قد يحتوي الموقع على روابط إلى مواقع أو خدمات لا نديرها. إدراج الرابط لا يعني ضمان محتوى الجهة الخارجية أو تأييد جميع ممارساتها.", "استخدامك لتلك المواقع يخضع لشروطها وسياسات الخصوصية الخاصة بها."]],
        ["6. حدود المسؤولية", ["إلى الحد الذي يسمح به القانون، يُقدّم الموقع ومحتواه كما هو، ولا يتحمل القائم عليه مسؤولية الأضرار غير المباشرة الناتجة عن استخدام الموقع أو عدم القدرة على استخدامه.", "لا تستبعد هذه الشروط أي مسؤولية لا يسمح القانون باستبعادها."]],
        ["7. التعديلات والقانون", ["يجوز تحديث الموقع أو هذه الشروط من وقت لآخر. تسري النسخة المنشورة في هذه الصفحة من تاريخ عرضها.", "تُفسر هذه الشروط وفق القوانين الإلزامية المنطبقة. ولا يحد أي نص فيها من الحقوق التي يمنحها القانون للمستخدم."]],
        ["8. التواصل", ["للاستفسارات حول هذه الشروط أو طلب الإذن باستخدام محتوى الموقع، راسل: esmailll.safwan@gmail.com."]]
      ]
    },
    updated: "آخر مراجعة: 22 ديسمبر 2026", home: "الرئيسية", links: { privacy: "الخصوصية", terms: "شروط الاستخدام" }, contact: "تواصل"
  },
  en: {
    nav: [["Home", "/en"], ["About", "/en/about"], ["Projects", "/en/projects"], ["Contact", "/en/contact"]],
    privacy: {
      title: "Privacy policy", description: "How QAMARIYA handles information when you visit the site or contact its founder.",
      intro: "This page explains what information may be processed when you use QAMARIYA and what happens when you choose to get in touch.",
      sections: [
        ["1. Information you provide", ["The public website does not require an account and currently has no form that sends your information to a QAMARIYA server.", "The contact composer runs in your browser and creates a draft in the email application you choose. It does not send the message itself or store its contents on this website.", "If you send an email, the founder receives your email address, message content and any details you choose to include."]],
        ["2. Technical information", ["The hosting and content-delivery providers may process routine technical data needed to deliver and protect the site, such as IP address, browser type, request time and requested page. Logs and retention periods depend on provider configuration.", "The current public website does not include advertising analytics or behavioural tracking cookies."]],
        ["3. Third-party services", ["Your browser may request fonts from Google Fonts, and you may follow external links such as email or GitHub. When you use an external service, its own privacy policy governs the information it processes.", "We do not control the privacy practices or retention policies of those services."]],
        ["4. Use and sharing", ["Messages you choose to send are used to respond to your enquiry or discuss the collaboration you requested. The website does not sell visitor data or use it to build advertising profiles.", "Message data is not intentionally shared with other parties except as needed to operate email or hosting services, or to comply with a legal obligation."]],
        ["5. Retention and security", ["Email messages remain within the email accounts and services used to process them, subject to those services' settings. The current public frontend has no visitor-account database or stored contact-form submissions.", "Reasonable technical practices are used to protect the site, but no internet transmission or storage method can be guaranteed completely secure."]],
        ["6. Your choices and rights", ["You can choose not to send personal information through the site, or contact the founder to ask a question or request deletion of a message you previously sent. Some information may need to be retained where required by law or to protect rights.", "Available privacy rights may vary depending on your location and applicable law."]],
        ["7. Changes and contact", ["This policy may change when new features or services are introduced. The revised version will be published on this page with an updated review date.", "For privacy questions, contact: esmailll.safwan@gmail.com."]]
      ]
    },
    terms: {
      title: "Terms of use", description: "The basic terms for using the QAMARIYA website, its content and projects.",
      intro: "By using this website, you agree to these terms. If you do not agree, please stop using the website.",
      sections: [
        ["1. About this website", ["QAMARIYA is a personal platform presenting information about its founder, interests, projects and learning journey. Content is informational and educational, and may change or be updated without prior notice.", "Nothing on this website is engineering, professional, legal or financial advice, or a binding offer to provide a service."]],
        ["2. Intellectual property", ["Unless stated otherwise, original text, design and visual elements published on QAMARIYA belong to the site founder or are used with permission or under an applicable licence.", "You may not commercially copy, republish or misattribute original content without prior permission. You may share page links and credit the source.", "Names, logos and materials belonging to third parties remain the property of their respective owners and may be subject to separate terms."]],
        ["3. Acceptable use", ["You agree not to disrupt the website, seek unauthorised access to its systems, or test them in a way that harms availability or security.", "Do not use the website to distribute malicious software, send abusive messages, violate others' rights or break applicable laws."]],
        ["4. Projects and information", ["Some projects are presented as experiments or educational prototypes. Ideas may be preliminary or incomplete and should not be used in real-world applications without independent review and testing.", "Reasonable care is taken to provide accurate information, but the site does not guarantee that content is error-free, complete or suitable for a particular purpose."]],
        ["5. External links and services", ["The website may link to websites or services that we do not operate. A link does not guarantee the external party's content or imply endorsement of all its practices.", "Your use of those websites is governed by their own terms and privacy policies."]],
        ["6. Limitation of liability", ["To the extent permitted by law, the website and its content are provided as is. The site operator is not liable for indirect damages arising from use of, or inability to use, the website.", "Nothing in these terms excludes liability that cannot legally be excluded."]],
        ["7. Changes and applicable law", ["The website or these terms may be updated from time to time. The version displayed on this page applies from the date it is published.", "These terms are interpreted subject to mandatory applicable law and do not limit rights that the law grants to users."]],
        ["8. Contact", ["For questions about these terms or permission to use website content, email: esmailll.safwan@gmail.com."]]
      ]
    },
    updated: "Last reviewed: 22 December 2026", home: "Home", links: { privacy: "Privacy", terms: "Terms of use" }, contact: "Contact"
  },
  ru: {
    nav: [["Главная", "/ru"], ["Обо мне", "/ru/about"], ["Проекты", "/ru/projects"], ["Контакты", "/ru/contact"]],
    privacy: {
      title: "Политика конфиденциальности", description: "Как QAMARIYA обрабатывает информацию при посещении сайта и обращении к основателю.",
      intro: "На этой странице объясняется, какая информация может обрабатываться при использовании QAMARIYA и что происходит, когда вы решаете связаться с нами.",
      sections: [
        ["1. Предоставляемая вами информация", ["На публичном сайте не требуется регистрация и сейчас нет формы, которая отправляет ваши данные на сервер QAMARIYA.", "Форма подготовки сообщения работает в браузере и создаёт черновик в выбранном вами почтовом приложении. Она не отправляет сообщение самостоятельно и не сохраняет его содержимое на сайте.", "Если вы отправите письмо, основатель получит ваш адрес электронной почты, текст сообщения и сведения, которые вы решите указать."]],
        ["2. Техническая информация", ["Поставщики хостинга и доставки контента могут обрабатывать обычные технические данные, необходимые для работы и защиты сайта: IP-адрес, тип браузера, время запроса и запрошенную страницу. Состав журналов и сроки хранения зависят от настроек поставщика.", "В текущей публичной версии сайта нет рекламной аналитики или файлов cookie для отслеживания поведения посетителей."]],
        ["3. Сторонние сервисы", ["Браузер может загружать шрифты из Google Fonts; также доступны внешние ссылки, например на электронную почту и GitHub. При использовании внешнего сервиса его собственная политика конфиденциальности регулирует обработку данных.", "Мы не контролируем практики конфиденциальности и сроки хранения данных такими сервисами."]],
        ["4. Использование и передача информации", ["Сообщения, которые вы решаете отправить, используются для ответа на запрос или обсуждения предложенного вами сотрудничества. Сайт не продаёт данные посетителей и не создаёт на их основе рекламные профили.", "Данные сообщений намеренно не передаются другим сторонам, кроме случаев, необходимых для работы почты или хостинга либо исполнения требований закона."]],
        ["5. Хранение и безопасность", ["Письма остаются в почтовых аккаунтах и сервисах, используемых для их обработки, в соответствии с настройками этих сервисов. В текущей публичной версии нет базы аккаунтов посетителей или сохранённых отправок контактной формы.", "Мы применяем разумные технические меры защиты сайта, однако невозможно гарантировать абсолютную безопасность любой передачи или хранения данных в интернете."]],
        ["6. Ваш выбор и права", ["Вы можете не отправлять через сайт персональные сведения или связаться с основателем, чтобы задать вопрос либо попросить удалить ранее отправленное сообщение. Некоторые сведения могут сохраняться, если этого требует закон или защита прав.", "Доступные права в сфере конфиденциальности зависят от вашего местонахождения и применимого законодательства."]],
        ["7. Изменения и связь", ["Политика может обновляться при добавлении новых функций или сервисов. Новая версия будет опубликована на этой странице с обновлённой датой проверки.", "По вопросам конфиденциальности: esmailll.safwan@gmail.com."]]
      ]
    },
    terms: {
      title: "Условия использования", description: "Основные условия использования сайта QAMARIYA, его материалов и проектов.",
      intro: "Используя этот сайт, вы соглашаетесь с приведёнными ниже условиями. Если вы не согласны, пожалуйста, прекратите использование сайта.",
      sections: [
        ["1. О сайте", ["QAMARIYA — личная платформа с информацией об основателе, его интересах, проектах и образовательном пути. Материалы носят информационный и образовательный характер и могут изменяться без предварительного уведомления.", "Материалы сайта не являются инженерной, профессиональной, юридической или финансовой консультацией и не представляют собой обязательное предложение услуг."]],
        ["2. Интеллектуальная собственность", ["Если не указано иное, оригинальные тексты, дизайн и визуальные элементы QAMARIYA принадлежат основателю сайта либо используются с разрешения или на основании соответствующей лицензии.", "Запрещается коммерчески копировать, публиковать повторно или присваивать авторство оригинальных материалов без предварительного разрешения. Вы можете делиться ссылками на страницы с указанием источника.", "Названия, логотипы и материалы третьих лиц остаются собственностью соответствующих правообладателей и могут регулироваться отдельными условиями."]],
        ["3. Допустимое использование", ["Вы обязуетесь не нарушать работу сайта, не пытаться получить несанкционированный доступ к его системам и не проводить проверки, которые могут повредить доступности или безопасности.", "Запрещено распространять через сайт вредоносное ПО, отправлять оскорбительные сообщения, нарушать права других лиц или применимое законодательство."]],
        ["4. Проекты и информация", ["Некоторые проекты представлены как эксперименты или учебные прототипы. Идеи могут быть предварительными или незавершёнными; для реального применения необходимы независимая проверка и испытания.", "Мы стремимся предоставлять точную информацию, но не гарантируем отсутствие ошибок, полноту материалов или их пригодность для конкретной цели."]],
        ["5. Внешние ссылки и сервисы", ["На сайте могут размещаться ссылки на ресурсы, которыми мы не управляем. Наличие ссылки не гарантирует содержание внешнего ресурса и не означает одобрения всех его практик.", "Использование таких ресурсов регулируется их собственными условиями и политиками конфиденциальности."]],
        ["6. Ограничение ответственности", ["В пределах, разрешённых законом, сайт и его материалы предоставляются как есть. Оператор сайта не несёт ответственности за косвенный ущерб, возникший в результате использования сайта или невозможности его использования.", "Эти условия не исключают ответственность, которую закон запрещает исключать."]],
        ["7. Изменения и применимое право", ["Сайт и эти условия могут периодически обновляться. Применяется версия, опубликованная на этой странице.", "Условия толкуются с учётом обязательных норм применимого законодательства и не ограничивают права, предоставленные пользователям законом."]],
        ["8. Контакты", ["По вопросам об этих условиях или разрешении на использование материалов сайта пишите: esmailll.safwan@gmail.com."]]
      ]
    },
    updated: "Последняя проверка: 22 декабря 2026 г.", home: "Главная", links: { privacy: "Конфиденциальность", terms: "Условия" }, contact: "Контакты"
  }
} as const;

type Locale = keyof typeof legal;
type DocumentKind = "privacy" | "terms";
type LegalDocument = { title: string; description: string; intro: string; sections: readonly (readonly [string, readonly string[]])[] };

export function generateStaticParams() {
  return (["ar", "en", "ru"] as const).flatMap((locale) => ["privacy", "terms"].map((document) => ({ locale, document })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; document: string }> }) {
  const { locale, document } = await params;
  if (!Object.hasOwn(legal, locale) || (document !== "privacy" && document !== "terms")) return {};
  const page: LegalDocument = legal[locale as Locale][document as DocumentKind];
  return createStaticPageMetadata({ locale: locale as Locale, path: "/" + locale + "/legal/" + document, title: page.title, description: page.description, siteUrl, type: "article", indexingAllowed: isIndexingAllowed() });
}

export default async function LegalPage({ params }: { params: Promise<{ locale: string; document: string }> }) {
  const { locale: rawLocale, document: rawDocument } = await params;
  if (!Object.hasOwn(legal, rawLocale) || (rawDocument !== "privacy" && rawDocument !== "terms")) notFound();
  const locale = rawLocale as Locale;
  const document = rawDocument as DocumentKind;
  const t = legal[locale];
  const page: LegalDocument = t[document];
  const rtl = locale === "ar";

  return <main id="main-content" tabIndex={-1} className="qam-page qam-legal-page">
    <SiteHeader locale={locale} nav={t.nav} />
    <article className="qam-legal-document">
      <header className="qam-legal-heading">
        <p className="qam-eyebrow"><span />QAMARIYA / {document === "privacy" ? "PRIVACY" : "TERMS"}</p>
        <h1>{page.title}</h1>
        <p className="qam-legal-intro">{page.intro}</p>
        <time>{t.updated}</time>
      </header>
      <div className="qam-legal-sections">
        {page.sections.map(([heading, paragraphs]) => <section key={heading}>
          <h2>{heading}</h2>
          {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </section>)}
      </div>
      <nav className="qam-legal-related" aria-label={rtl ? "روابط قانونية" : locale === "ru" ? "Правовая информация" : "Legal information"}>
        <Link aria-current={document === "privacy" ? "page" : undefined} href={`/${locale}/legal/privacy`}>{t.links.privacy}</Link>
        <Link aria-current={document === "terms" ? "page" : undefined} href={`/${locale}/legal/terms`}>{t.links.terms}</Link>
        <Link href={`/${locale}/contact`}>{t.contact}</Link>
        <Link href={`/${locale}/brand`}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"}</Link>
        <Link href={`/${locale}`}>{t.home} ↗</Link>
      </nav>
    </article>
    <footer className="qam-footer">
      <span>© {new Date().getFullYear()} QAMARIYA</span>
      <span>{t.updated}</span>
      <nav className="qam-related-links" aria-label={rtl ? "روابط الموقع" : locale === "ru" ? "Ссылки сайта" : "Site navigation"}>
        <Link href={`/${locale}/projects`}>{locale === "ar" ? "المشاريع" : locale === "ru" ? "Проекты" : "Projects"} ↗</Link>
        <Link href={`/${locale}/articles`}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link>
        <Link href={`/${locale}/social`}>{locale === "ar" ? "حساباتي" : locale === "ru" ? "Мои аккаунты" : "My links"} ↗</Link>
      </nav>
    </footer>
  </main>;
}
