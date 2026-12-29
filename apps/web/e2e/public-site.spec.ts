import { expect, test } from "@playwright/test";

const locales = [
  { code: "ar", direction: "rtl" },
  { code: "en", direction: "ltr" },
  { code: "ru", direction: "ltr" }
] as const;

const routes = ["", "/about", "/projects", "/experience", "/articles", "/pages", "/contact", "/legal/privacy", "/legal/terms", "/projects/smart-tank", "/projects/smart-farm", "/projects/doctor-assistant-robot", "/projects/safe-home", "/projects/autonomous-navigation-robot", "/achievements", "/social", "/achievements/national-virtual-robotics-ai-championship", "/achievements/aden-governorate-robotics-ai-award", "/achievements/school-creativity-award"];

test.describe("localized public routes", () => {
  for (const locale of locales) {
    for (const route of routes) {
      test(locale.code + route + " renders with the correct document language", async ({ page }) => {
        const response = await page.goto("/" + locale.code + route);
        expect(response?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("lang", locale.code);
        await expect(page.locator("html")).toHaveAttribute("dir", locale.direction);
        const main = page.getByRole("main");
        await expect(main).toBeVisible();
        await expect(main).toHaveAttribute("id", "main-content");
        const skipLink = page.getByRole("link", {
          name: locale.code === "ar" ? "تجاوز التنقل والانتقال إلى المحتوى" : locale.code === "ru" ? "Перейти к основному содержимому" : "Skip navigation and go to content"
        });
        await expect(skipLink).toHaveAttribute("href", "#main-content");
        await page.keyboard.press("Tab");
        await expect(skipLink).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(main).toBeFocused();
        await expect(page).toHaveURL(/#main-content$/);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        if (!route.startsWith("/legal/")) {
          const legalLabel = locale.code === "ar" ? "روابط الموقع والقانون" : locale.code === "ru" ? "Ссылки сайта и правовая информация" : "Site and legal links";
          await expect(page.getByRole("navigation", { name: legalLabel }).getByRole("link")).toHaveCount(5);
        }
      });
    }
  }
});

test("mobile navigation opens, receives focus, and closes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/projects");
  const toggle = page.locator(".qam-menu-toggle");
  await expect(toggle).toHaveAccessibleName("Open navigation");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle).toHaveAccessibleName("Close navigation");
  await expect(page.locator("#qam-primary-navigation a").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toHaveAccessibleName("Open navigation");
  await expect(toggle).toBeFocused();
});

test("mobile navigation disclosure is localized and restores focus in every supported language", async ({ page }) => {
  const cases = [
    { locale: "ar", open: "فتح القائمة", close: "إغلاق القائمة" },
    { locale: "en", open: "Open navigation", close: "Close navigation" },
    { locale: "ru", open: "Открыть меню", close: "Закрыть меню" }
  ] as const;

  await page.setViewportSize({ width: 390, height: 844 });
  for (const item of cases) {
    await page.goto("/" + item.locale + "/projects");
    const toggle = page.locator(".qam-menu-toggle");
    const navigation = page.locator("#qam-primary-navigation");
    await expect(toggle).toHaveAccessibleName(item.open);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveAccessibleName(item.close);
    await expect(navigation.locator("a").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveAccessibleName(item.open);
    await expect(toggle).toBeFocused();
  }
});

test("language switch preserves the current section and changes document direction", async ({ page }) => {
  await page.goto("/en/projects");
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page).toHaveURL(/\/ar\/projects$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("the selected language is remembered when returning to the site root", async ({ page }) => {
  await page.goto("/en/projects");
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page).toHaveURL(/\/ar\/projects$/);
  await expect.poll(() => page.evaluate(() => document.cookie)).toContain("qamariya-locale=ar");

  await page.goto("/");
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("skip navigation is the first keyboard destination", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip navigation and go to content" });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();
});

test("contact links expose the intended email and GitHub destinations", async ({ page }) => {
  await page.goto("/en/contact");
  await expect(page.locator('a[href^="mailto:"]')).toHaveAttribute("href", /esmailll\.safwan@gmail\.com/);
  await expect(page.locator('a[href="https://github.com/yfqqp"]')).toHaveAttribute("target", "_blank");
});

test("public pages do not overflow at supported responsive review widths", async ({ page }) => {
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/ar", "/en/projects", "/ru/experience", "/en/contact"]) {
      await page.goto(route);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth
      }));
      expect(dimensions.document, route + " overflows at " + width + "px").toBeLessThanOrEqual(dimensions.viewport);
    }
  }
});

test("localized pages expose canonical URLs and all language alternates", async ({ page }) => {
  for (const locale of locales) {
    for (const route of ["/", "/about", "/projects", "/experience", "/articles", "/pages", "/contact", "/legal/privacy", "/legal/terms", "/achievements", "/achievements/national-virtual-robotics-ai-championship", "/achievements/aden-governorate-robotics-ai-award", "/achievements/school-creativity-award"]) {
      await page.goto("/" + locale.code + route);
      const canonicalHref = await page.locator('link[rel="canonical"]').getAttribute("href");
      const canonicalPath = new URL(canonicalHref ?? "", page.url()).pathname;
      expect(canonicalPath.endsWith("/" + locale.code + (route === "/" ? "" : route))).toBe(true);
      await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", "");
      for (const language of ["ar", "en", "ru", "x-default"]) {
        await expect(page.locator('link[rel="alternate"][hreflang="' + language + '"]')).toHaveAttribute("href", /.+/);
      }
    }
  }
});


test("achievement catalogue and all detail records are complete in Arabic, English and Russian", async ({ page }) => {
  const records = [
    {
      slug: "national-virtual-robotics-ai-championship",
      titles: ["البطولة الوطنية الافتراضية للروبوت والذكاء الاصطناعي", "National Virtual Robotics & AI Championship", "Национальный виртуальный чемпионат по робототехнике и ИИ"],
      awards: ["المركز الأول", "First place", "Первое место"]
    },
    {
      slug: "aden-governorate-robotics-ai-award",
      titles: ["مسابقة الروبوت والذكاء الاصطناعي بمحافظة عدن", "Aden Governorate Robotics & AI Competition", "Конкурс по робототехнике и ИИ мухафазы Аден"],
      awards: ["جائزة التميّز", "Excellence Award", "Награда за выдающиеся достижения"]
    },
    {
      slug: "school-creativity-award",
      titles: ["المسابقة المدرسية الداخلية", "Internal School Competition", "Внутришкольный конкурс"],
      awards: ["جائزة الإبداع", "Creativity Award", "Награда за творчество"]
    }
  ];
  const locales = ["ar", "en", "ru"] as const;
  for (const [localeIndex, locale] of locales.entries()) {
    await page.goto("/" + locale + "/achievements");
    await expect(page.getByRole("heading", { level: 1, name: locale === "ar" ? "الإنجازات" : locale === "ru" ? "Достижения" : "Achievements" })).toBeVisible();
    await expect(page.locator(".qam-achievement-card")).toHaveCount(3);
    for (const [recordIndex, record] of records.entries()) {
      if (recordIndex > 0) await page.goto("/" + locale + "/achievements");
      const card = page.locator(".qam-achievement-card").nth(recordIndex);
      await expect(card).toBeVisible();
      await expect(card).toContainText(record.titles[localeIndex]);
      await expect(card.locator('a[href$="' + record.slug + '"]').first()).toBeVisible();
      await page.goto("/" + locale + "/achievements/" + record.slug);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.locator(".qam-achievement-detail")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: record.titles[localeIndex] })).toBeVisible();
      await expect(page.locator(".qam-achievement-award")).toContainText(record.awards[localeIndex]);
      await expect(page.locator(".qam-achievement-facts li").first()).toBeVisible();
      expect(await page.locator(".qam-achievement-facts li").count()).toBeGreaterThanOrEqual(3);
      await expect(page.getByRole("link", { name: locale === "ar" ? /الإنجازات/ : locale === "ru" ? /Достижения/ : /Achievements/ }).first()).toHaveAttribute("href", "/" + locale + "/achievements");
      await expect(page.getByRole("article").getByRole("link", { name: locale === "ar" ? "عرض الشهادات والوثائق ↗" : locale === "ru" ? "Сертификаты и документы ↗" : "View certificates and documents ↗" })).toHaveAttribute("href", "/" + locale + "/experience#achievement-documents");
      const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
      const structured = jsonLd
        .map((value) => JSON.parse(value))
        .find((value: { "@type"?: string }) => value["@type"] === "CreativeWork");
      expect(structured).toBeDefined();
      expect(structured["@type"]).toBe("CreativeWork");
      expect(structured.name).toBe(record.titles[localeIndex]);
      expect(structured.award).toBe(record.awards[localeIndex]);
      expect(structured.inLanguage).toBe(locale);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp("/" + locale + "/achievements/" + record.slug + "$"));
      for (const language of ["ar", "en", "ru"]) {
        await expect(page.locator('link[rel="alternate"][hreflang="' + language + '"]')).toHaveAttribute("href", new RegExp("/" + language + "/achievements/" + record.slug + "$"));
      }
    }
  }
});

test("publishes Person and WebSite structured data for search engines", async ({ page }) => {
  await page.goto("/en");
  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(jsonLd.length).toBeGreaterThan(0);
  const graph = JSON.parse(jsonLd[0]);
  expect(graph["@context"]).toBe("https://schema.org");
  expect(graph["@graph"].some((item: { "@type": string }) => item["@type"] === "Person")).toBe(true);
  expect(graph["@graph"].some((item: { "@type": string }) => item["@type"] === "WebSite")).toBe(true);
});

test("sends baseline browser security headers", async ({ request }) => {
  const response = await request.get("/en");
  const headers = response.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("camera=()");
});

test("project cards open complete localized case studies and return to the index", async ({ page }) => {
  for (const locale of ["ar", "en", "ru"]) {
    await page.goto("/" + locale + "/projects");
    const firstProject = page.locator(".qam-project-card").first().locator("h2 a");
    await firstProject.click();
    await expect(page).toHaveURL(new RegExp("/" + locale + "/projects/smart-tank$"));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".qam-project-detail-facts article")).toHaveCount(3);
    await expect(page.locator(".qam-project-detail-notes article")).toHaveCount(3);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp("smart-tank"));
    await page.getByRole("link", { name: locale === "ar" ? "جميع المشاريع" : locale === "ru" ? "Все проекты" : "All projects", exact: true }).click();
    await expect(page).toHaveURL(new RegExp("/" + locale + "/projects$"));
  }
});



test("CMS unavailable states preserve language, direction, and useful navigation", async ({ page }) => {
  const cases = [
    { locale: "ar", direction: "rtl", unavailable: "هذا المحتوى غير متاح أو لم يعد منشوراً.", back: "العودة إلى المحتوى" },
    { locale: "en", direction: "ltr", unavailable: "This content is unavailable or is no longer published.", back: "Back to content" },
    { locale: "ru", direction: "ltr", unavailable: "Материал недоступен или больше не опубликован.", back: "Назад к материалам" }
  ];
  for (const item of cases) {
    const response = await page.goto("/" + item.locale + "/projects/not-a-real-project");
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", item.locale);
    await expect(page.locator("html")).toHaveAttribute("dir", item.direction);
    await expect(page.getByRole("status")).toContainText(item.unavailable);
    await expect(page.getByRole("link", { name: item.back })).toHaveAttribute("href", "/" + item.locale + "/projects");
    await expect(page.getByRole("group", { name: item.locale === "ar" ? "اختيار اللغة" : item.locale === "ru" ? "Выбор языка" : "Choose language" }).getByRole("button")).toHaveCount(3);
  }
});

test("unknown project slugs render a safe unavailable state when the CMS cannot be reached", async ({ page }) => {
  const response = await page.goto("/en/projects/not-a-real-project");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("status")).toContainText("This content is unavailable or is no longer published.");
});

test("experience page presents all twelve original achievement documents", async ({ page }) => {
  for (const locale of ["ar", "en", "ru"]) {
    await page.goto("/" + locale + "/experience");
    const cards = page.locator(".qam-achievements-section:not(.qam-courses-section) .qam-certificate-card");
    await expect(cards).toHaveCount(12);
    await expect(page.getByRole("heading", { name: locale === "ar" ? "شهادات ووثائق الإنجاز" : locale === "ru" ? "Сертификаты и награды" : "Certificates & recognition" })).toBeVisible();
    await expect(cards.first().locator("img")).toHaveAttribute("loading", "lazy");
    await expect(cards.first()).toHaveAttribute("data-image-src", "/assets/achievements/cert1.webp");
    await expect(cards.last()).toHaveAttribute("data-image-src", "/assets/achievements/cert12.webp");
    const courses = page.locator(".qam-course-grid .qam-certificate-card");
    await expect(courses).toHaveCount(7);
    await expect(page.getByRole("heading", { name: locale === "ar" ? "الدورات والتعلّم المستمر" : locale === "ru" ? "Курсы и непрерывное обучение" : "Courses & continuous learning" })).toBeVisible();
    await expect(courses.first()).toHaveAttribute("data-image-src", "/assets/courses/course1.webp");
    await expect(courses.last()).toHaveAttribute("data-image-src", "/assets/courses/course7.webp");
    const courseImage = courses.first().locator("img");
    await courseImage.scrollIntoViewIfNeeded();
    await expect.poll(() => courseImage.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
    const image = cards.first().locator("img");
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
    await cards.first().click();
    const viewer = page.getByRole("dialog", { name: locale === "ar" ? "عارض وثائق الإنجاز" : locale === "ru" ? "Просмотр документов о достижениях" : "Achievement document viewer" });
    await expect(viewer).toBeVisible();
    await expect(viewer.locator("img")).toHaveAttribute("src", "/assets/achievements/cert1.webp");
    await viewer.getByRole("button", { name: locale === "ar" ? "الوثيقة التالية" : locale === "ru" ? "Следующий документ" : "Next document" }).click();
    await expect(viewer.locator("img")).toHaveAttribute("src", "/assets/achievements/cert2.webp");
    await page.keyboard.press("Escape");
    await expect(viewer).not.toBeVisible();
    await expect(cards.first()).toBeFocused();
    await courses.first().click();
    const courseViewer = page.getByRole("dialog", { name: locale === "ar" ? "عارض شهادات الدورات" : locale === "ru" ? "Просмотр сертификатов курсов" : "Course certificate viewer" });
    await expect(courseViewer).toBeVisible();
    await courseViewer.getByRole("button", { name: locale === "ar" ? "الشهادة السابقة" : locale === "ru" ? "Предыдущий сертификат" : "Previous certificate" }).click();
    await expect(courseViewer.locator("img")).toHaveAttribute("src", "/assets/courses/course7.webp");
    await courseViewer.getByRole("button", { name: locale === "ar" ? "إغلاق العارض" : locale === "ru" ? "Закрыть просмотр" : "Close viewer" }).click();
    await expect(courseViewer).not.toBeVisible();
  }
});


test("contact composer sends the owner notification and sender confirmation in every locale", async ({ page }) => {
  const cases = [
    { locale: "en", name: "Your name", email: "Your email", topic: "What would you like to discuss?", message: "Message", submit: "Send message", topicValue: "Technical collaboration", privacy: "Your message will be sent to QAMARIYA, and a receipt confirmation will be sent to your email." },
    { locale: "ar", name: "اسمك", email: "بريدك الإلكتروني", topic: "موضوع التواصل", message: "تفاصيل الرسالة", submit: "إرسال الرسالة", topicValue: "تعاون تقني", privacy: "ستُرسل رسالتك إلى بريد قمرية، وسنرسل إلى بريدك تأكيدًا باستلامها." },
    { locale: "ru", name: "Ваше имя", email: "Ваш адрес электронной почты", topic: "Тема обращения", message: "Сообщение", submit: "Отправить сообщение", topicValue: "Техническое сотрудничество", privacy: "Сообщение будет отправлено в QAMARIYA, а на вашу почту придёт подтверждение." }
  ];
  for (const item of cases) {
    const calls: Array<{ template_id: string; template_params: Record<string, string> }> = [];
    await page.route("https://api.emailjs.com/api/v1.0/email/send", async route => {
      calls.push(JSON.parse(route.request().postData() ?? "{}"));
      await route.fulfill({ status: 200, body: "OK" });
    });
    await page.goto("/" + item.locale + "/contact");
    const form = page.locator(".qam-contact-form");
    await form.locator('input[name="name"]').fill("Test Visitor");
    await form.locator('input[name="email"]').fill("visitor@example.com");
    await form.locator('select[name="topic"]').selectOption({ label: item.topicValue });
    await form.locator('textarea[name="message"]').fill("I would like to discuss a small robotics project.");
    await form.getByRole("button", { name: item.submit }).click();
    await expect(form.locator('[data-status="success"]')).toBeVisible();
    expect(calls).toHaveLength(2);
    expect(calls[0].template_id).toBe("template_6p3rtkj");
    expect(calls[1].template_id).toBe("template_smej1ih");
    for (const call of calls) {
      expect(call.template_params.email).toBe("visitor@example.com");
      expect(call.template_params.name).toBe("Test Visitor");
      expect(call.template_params.message).toContain("small robotics project");
    }
    await expect(page.getByText(item.privacy)).toBeVisible();
    await expect(form.locator('input[name="name"]')).toHaveValue("");
    await page.unroute("https://api.emailjs.com/api/v1.0/email/send");
  }
});


test("privacy and terms pages are complete and localized", async ({ page }) => {
  const cases = [
    { locale: "ar", privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", direction: "rtl" },
    { locale: "en", privacy: "Privacy policy", terms: "Terms of use", direction: "ltr" },
    { locale: "ru", privacy: "Политика конфиденциальности", terms: "Условия использования", direction: "ltr" }
  ];
  for (const item of cases) {
    for (const [document, heading] of [["privacy", item.privacy], ["terms", item.terms]] as const) {
      const response = await page.goto(`/${item.locale}/legal/${document}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", item.locale);
      await expect(page.locator("html")).toHaveAttribute("dir", item.direction);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.locator(".qam-legal-sections > section").first()).toBeVisible();
      expect(await page.locator(".qam-legal-sections > section").count()).toBeGreaterThanOrEqual(7);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/${item.locale}/legal/${document}$`));
      await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveAttribute("href", new RegExp(`/ar/legal/${document}$`));
      await expect(page.getByRole("link", { name: item.locale === "ar" ? "شروط الاستخدام" : item.locale === "ru" ? "Условия" : "Terms of use" })).toHaveAttribute("href", `/${item.locale}/legal/terms`);
    }
  }
});


test("about page presents a complete localized founder profile", async ({ page }) => {
  const cases = [
    { locale: "ar", method: "كيف أتعامل مع الفكرة", focus: "مجالات أواصل استكشافها", contact: "أحياناً يبدأ العمل الجيد بمحادثة." },
    { locale: "en", method: "How I approach a problem", focus: "Areas I keep exploring", contact: "Good work often starts with a conversation." },
    { locale: "ru", method: "Как я подхожу к задачам", focus: "Области постоянного интереса", contact: "Хорошая работа часто начинается с разговора." }
  ];
  for (const item of cases) {
    await page.goto("/" + item.locale + "/about");
    await expect(page.locator(".qam-about-hero")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: item.method })).toBeVisible();
    await expect(page.locator(".qam-about-method-card")).toHaveCount(3);
    await expect(page.getByRole("heading", { name: item.focus })).toBeVisible();
    await expect(page.locator(".qam-about-focus-card")).toHaveCount(4);
    await expect(page.getByRole("heading", { name: item.contact })).toBeVisible();
    await expect(page.locator(".qam-about-work-links a")).toHaveCount(2);
    await expect(page.getByRole("link", { name: /Get in touch|تواصل معي|Связаться/ }).last()).toHaveAttribute("href", "/" + item.locale + "/contact");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp("/" + item.locale + "/about$"));
  }
});


test("all five project case studies are available in Arabic, English and Russian", async ({ page }) => {
  const projects = [
    { slug: "smart-tank", names: ["الخزان الذكي", "Smart Tank", "Умный резервуар"] },
    { slug: "smart-farm", names: ["المزرعة الذكية", "Smart Farm", "Умная ферма"] },
    { slug: "doctor-assistant-robot", names: ["روبوت المساعد الطبي", "Doctor Assistant Robot", "Робот-помощник врачу"] },
    { slug: "safe-home", names: ["المنزل الآمن", "Safe Home", "Безопасный дом"] },
    { slug: "autonomous-navigation-robot", names: ["روبوت الملاحة الذاتية", "Autonomous Navigation Robot", "Робот с автономной навигацией"] }
  ];
  for (const [localeIndex, locale] of ["ar", "en", "ru"].entries()) {
    await page.goto("/" + locale + "/projects");
    await expect(page.locator(".qam-project-card")).toHaveCount(5);



    for (const project of projects) {
      const link = page.locator('.qam-project-card a[href="/' + locale + '/projects/' + project.slug + '"]').first();
      await expect(link).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(new RegExp("/" + locale + "/projects/" + project.slug + "$"));
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("heading", { level: 1, name: project.names[localeIndex] })).toBeVisible();
      await expect(page.locator(".qam-project-detail-facts article")).toHaveCount(3);
      await expect(page.locator(".qam-project-detail-notes article")).toHaveCount(3);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp("/" + locale + "/projects/" + project.slug + "$"));
      await page.getByRole("link", { name: locale === "ar" ? "جميع المشاريع" : locale === "ru" ? "Все проекты" : "All projects", exact: true }).last().click();
      await expect(page).toHaveURL(new RegExp("/" + locale + "/projects$"));
    }
  }
});


test("project explorer searches, filters, clears and localizes results", async ({ page }) => {
  const cases = [
    { locale: "ar", search: "ابحث في المشاريع", all: "كل المجالات", reset: "مسح البحث والفلاتر", term: "Arduino", result: "الخزان الذكي", empty: "ما لقينا مشاريع تطابق بحثك" },
    { locale: "en", search: "Search projects", all: "All fields", reset: "Clear search and filters", term: "Arduino", result: "Smart Tank", empty: "No projects match your search" },
    { locale: "ru", search: "Поиск проектов", all: "Все направления", reset: "Сбросить поиск и фильтры", term: "Arduino", result: "Умный резервуар", empty: "ничего не найдено" }
  ];
  for (const item of cases) {
    await page.goto("/" + item.locale + "/projects");
    const search = page.getByRole("searchbox", { name: item.search });
    await expect(search).toBeVisible();
    await expect(page.locator(".qam-project-card")).toHaveCount(5);
    await search.fill(item.term);
    await expect(page.locator(".qam-project-card")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: new RegExp(item.result) })).toBeVisible();
    await page.getByRole("button", { name: item.reset }).click();
    await expect(page.locator(".qam-project-card")).toHaveCount(5);
    await page.getByRole("button", { name: item.all, exact: true }).click();
    await search.fill("this-will-not-match-any-project");
    await expect(page.locator(".qam-project-card")).toHaveCount(0);
    await expect(page.locator(".qam-project-empty")).toContainText(item.empty);
    await page.getByRole("button", { name: item.reset }).click();
    await expect(page.locator(".qam-project-card")).toHaveCount(5);
    const categoryButton = page.locator(".qam-project-filter-group button").nth(1);
    const categoryName = await categoryButton.textContent();
    await categoryButton.click();
    await expect(categoryButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".qam-project-card")).toHaveCount(1);
    await expect(page.locator(".qam-project-card").first()).toContainText(categoryName ?? "");
  }
});

test("project case studies provide complete localized navigation", async ({ page }) => {
  const cases = [
    { locale: "ar", nav: "التنقّل بين دراسات المشاريع" },
    { locale: "en", nav: "Project case studies" },
    { locale: "ru", nav: "Навигация по проектам" }
  ];
  const slugs = ["smart-tank", "smart-farm", "doctor-assistant-robot", "safe-home", "autonomous-navigation-robot"];
  for (const item of cases) {
    for (let index = 0; index < slugs.length; index += 1) {
      await page.goto("/" + item.locale + "/projects/" + slugs[index]);
      const navigation = page.getByRole("region", { name: item.nav });
      await expect(navigation).toBeVisible();
      await expect(navigation.locator('[aria-current="step"]')).toBeVisible();
      await expect(navigation.locator("ol > li")).toHaveCount(5);
      await expect(navigation.locator('[role="progressbar"]')).toHaveCount(0);
      if (index === 0) {
        await expect(navigation.locator(".qam-case-study-previous")).toHaveCount(0);
      } else {
        await expect(navigation.locator('a[rel="prev"]')).toHaveAttribute("href", "/" + item.locale + "/projects/" + slugs[index - 1]);
      }
      if (index === slugs.length - 1) {
        await expect(navigation.locator(".qam-case-study-next")).toHaveCount(0);
      } else {
        await expect(navigation.locator('a[rel="next"]')).toHaveAttribute("href", "/" + item.locale + "/projects/" + slugs[index + 1]);
      }
      await expect(page.locator(".qam-project-section-nav a")).toHaveCount(4);
      await expect(page.locator("#project-challenge")).toBeAttached();
      await expect(page.locator("#project-approach")).toBeAttached();
      await expect(page.locator("#project-outcome")).toBeAttached();
    }
  }
});

test("homepage presents the complete localized portfolio and clear next steps", async ({ page }) => {
  const cases = [
    { locale: "ar", title: "خمس أفكار نكتشفها بالتجربة والبناء.", approach: "يبدأ الأمر بالفضول، ثم نرسم طريقاً واضحاً.", contact: "هل لديك فكرة تستحق التجربة؟" },
    { locale: "en", title: "Five ideas, explored through making.", approach: "Curiosity first. Then a clear path forward.", contact: "Have an idea worth exploring?" },
    { locale: "ru", title: "Пять идей, проверенных на практике.", approach: "Сначала любопытство, затем ясный план.", contact: "Есть идея, которую стоит исследовать?" }
  ];
  for (const item of cases) {
    await page.goto("/" + item.locale);
    await expect(page.locator(".qam-home-project-card")).toHaveCount(5);
    await expect(page.locator(".qam-home-approach-card")).toHaveCount(3);
    await expect(page.locator(".qam-home-focus-list li")).toHaveCount(4);
    await expect(page.getByRole("heading", { level: 2, name: item.title })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: item.approach })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: item.contact })).toBeVisible();
    await expect(page.locator(".qam-home-project-card a[href^='/" + item.locale + "/projects/']")).toHaveCount(10);
    await expect(page.getByRole("link", { name: /Explore all projects|استكشف جميع المشاريع|Все проекты/ })).toHaveAttribute("href", "/" + item.locale + "/projects");
    await expect(page.getByRole("link", { name: /Start a conversation|ابدأ محادثة|Связаться/ })).toHaveAttribute("href", "/" + item.locale + "/contact");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp("/" + item.locale + "$"));
  }
});



test("global navigation exposes localized public CMS collections and marks the active section", async ({ page }) => {
  const cases = [
    { locale: "ar", links: [["المقالات", "articles"], ["الصفحات", "pages"], ["الإنجازات", "achievements"]] },
    { locale: "en", links: [["Articles", "articles"], ["Pages", "pages"], ["Achievements", "achievements"]] },
    { locale: "ru", links: [["Статьи", "articles"], ["Страницы", "pages"], ["Достижения", "achievements"]] }
  ];
  for (const item of cases) {
    for (const [label, segment] of item.links) {
      await page.goto("/" + item.locale + "/" + segment);
      const menuToggle = page.getByRole("button", { name: item.locale === "ar" ? "فتح القائمة" : item.locale === "ru" ? "Открыть меню" : "Open navigation" });
      if (await menuToggle.isVisible()) await menuToggle.click();
      const navigation = page.getByRole("navigation", { name: item.locale === "ar" ? "التنقل الرئيسي" : item.locale === "ru" ? "Основная навигация" : "Primary navigation" });
      const library = navigation.locator(".qam-nav-group");
      await library.locator("summary").click();
      const link = library.getByRole("link", { name: label, exact: true });
      await expect(link).toHaveAttribute("href", "/" + item.locale + "/" + segment);
      await expect(link).toHaveAttribute("aria-current", "page");
      await expect(link).toHaveCount(1);
    }
    await page.goto("/" + item.locale + "/articles/robotics-notes");
    const menuToggle = page.getByRole("button", { name: item.locale === "ar" ? "فتح القائمة" : item.locale === "ru" ? "Открыть меню" : "Open navigation" });
    if (await menuToggle.isVisible()) await menuToggle.click();
    const navigation = page.getByRole("navigation", { name: item.locale === "ar" ? "التنقل الرئيسي" : item.locale === "ru" ? "Основная навигация" : "Primary navigation" });
    const library = navigation.locator(".qam-nav-group");
    await library.locator("summary").click();
    const articleLink = library.getByRole("link", { name: item.links[0][0], exact: true });
    await expect(articleLink).toHaveAttribute("aria-current", "page");
    await expect(articleLink).toHaveCount(1);
  }
});

test("expanded public navigation remains within tablet viewport", async ({ page }) => {
  for (const width of [901, 1024, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/en", "/ar/articles", "/ru/pages", "/en/achievements"]) {
      await page.goto(route);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth
      }));
      expect(dimensions.document, route + " overflows at " + width + "px").toBeLessThanOrEqual(dimensions.viewport);
    }
  }
});


test("public CMS explorer searches, paginates, repeats the same query, and clears in every locale", async ({ page }) => {
  const cases = [
    { locale: "ar", search: "ابحث في المحتوى المنشور", submit: "بحث", more: "المزيد", clear: "إلغاء البحث", initial: "مقال البداية", second: "المقال التالي", filtered: "نتيجة البحث" },
    { locale: "en", search: "Search published content", submit: "Search", more: "Load more", clear: "Clear search", initial: "Initial article", second: "Next article", filtered: "Search result" },
    { locale: "ru", search: "Поиск опубликованных материалов", submit: "Найти", more: "Загрузить ещё", clear: "Очистить поиск", initial: "Начальная статья", second: "Следующая статья", filtered: "Результат поиска" }
  ];
  for (const item of cases) {
    const calls: string[] = [];
    await page.route(/\/api\/content(?:\?.*)?$/, async route => {
      const url = new URL(route.request().url());
      const search = url.searchParams.get("search") ?? "";
      const cursor = url.searchParams.get("cursor") ?? "";
      calls.push(search + "|" + cursor);
      const title = search ? item.filtered : cursor ? item.second : item.initial;
      const nextCursor = !search && !cursor ? "12" : null;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { total: search ? 1 : 2, nextCursor, items: [{
          type: "article", locale: item.locale, slug: search ? "search-result" : cursor ? "next-article" : "initial-article",
          title, summary: title + " summary", seoTitle: title, seoDescription: title + " description",
          coverImage: null, tags: ["engineering"], publishedAt: "2026-12-20T12:00:00.000Z"
        }] } })
      });
    });
    await page.goto("/" + item.locale + "/articles");
    await expect.poll(() => calls.length).toBe(1);
    const searchbox = page.getByRole("searchbox", { name: item.search });
    await expect(searchbox).toBeVisible();
    await expect(page.getByRole("heading", { name: item.initial })).toBeVisible();
    await page.getByRole("button", { name: item.more }).click();
    await expect(page.getByRole("heading", { name: item.second })).toBeVisible();
    await expect(page.locator(".qam-cms-card")).toHaveCount(2);

    await searchbox.fill("robotics");
    await page.getByRole("button", { name: item.submit, exact: true }).click();
    await expect(page.getByRole("heading", { name: item.filtered })).toBeVisible();
    await expect(page.locator(".qam-cms-card")).toHaveCount(1);
    const beforeRepeat = calls.length;
    await page.getByRole("button", { name: item.submit, exact: true }).click();
    await expect.poll(() => calls.length).toBe(beforeRepeat + 1);
    await expect(page.getByRole("heading", { name: item.filtered })).toBeVisible();

    await page.getByRole("button", { name: item.clear }).click();
    await expect(page.getByRole("heading", { name: item.initial })).toBeVisible();
    await expect(page.locator(".qam-cms-card")).toHaveCount(1);
    expect(calls).toContain("robotics|");
    expect(calls).toContain("|12");
    expect(calls.filter(value => value === "robotics|")).toHaveLength(2);
  }
});

test("public CMS explorer retries a failed request without losing the localized page", async ({ page }) => {
  let calls = 0;
  await page.route(/\/api\/content(?:\?.*)?$/, async route => {
    calls += 1;
    if (calls === 1) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "CMS_UNAVAILABLE", message: "Temporarily unavailable" } })
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { total: 1, nextCursor: null, items: [{
        type: "achievement", locale: "en", slug: "robotics-award", title: "Robotics award",
        summary: "A published award", seoTitle: "Robotics award", seoDescription: "A published award",
        coverImage: null, tags: ["robotics"], publishedAt: "2026-12-20T12:00:00.000Z"
      }] } })
    });
  });
  await page.goto("/en/achievements");
  await expect.poll(() => calls).toBe(1);
  await expect(page.locator(".qam-cms-state-error")).toContainText("Published content is temporarily unavailable.");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Robotics award" })).toBeVisible();
  expect(calls).toBe(2);
});


test("project comparison supports two and three projects, limits selection, and clears state", async ({ page }) => {
  await page.goto("/en/projects");
  const addTank = page.getByRole("button", { name: "Add to comparison Smart Tank" });
  const addFarm = page.getByRole("button", { name: "Add to comparison Smart Farm" });
  const addRobot = page.getByRole("button", { name: "Add to comparison Doctor Assistant Robot" });
  const addHome = page.getByRole("button", { name: "Add to comparison Safe Home" });

  await expect(page.getByRole("table", { name: "Project comparison table" })).toHaveCount(0);
  await addTank.click();
  await addFarm.click();
  const comparison = page.getByRole("table", { name: "Project comparison table" });
  await expect(comparison).toBeVisible();
  await expect(comparison.locator("thead th")).toHaveCount(3);
  await expect(comparison.locator("tbody tr")).toHaveCount(6);
  await expect(comparison.getByRole("rowheader", { name: "Challenge" })).toBeVisible();

  await addRobot.click();
  await expect(comparison.locator("thead th")).toHaveCount(4);
  await expect(addHome).toBeDisabled();
  await page.getByRole("button", { name: "Clear comparison" }).click();
  await expect(page.getByRole("table", { name: "Project comparison table" })).toHaveCount(0);
  await expect(addHome).toBeEnabled();
});

test("project comparison is localized and supports right-to-left Arabic", async ({ page }) => {
  await page.goto("/ar/projects");
  await expect(page.getByRole("heading", { name: "قارن بين المشاريع" })).toBeVisible();
  const addButtons = page.getByRole("button", { name: /أضف للمقارنة/ });
  await addButtons.nth(0).click();
  await addButtons.nth(1).click();
  await expect(page.getByRole("table", { name: "جدول مقارنة المشاريع" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("rowheader", { name: "التحدي" })).toBeVisible();
});


test("project comparison restores shareable selections from the URL and cleans the query", async ({ page }) => {
  await page.goto("/en/projects?compare=01,02");
  const comparison = page.getByRole("table", { name: "Project comparison table" });
  await expect(comparison).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove from comparison Smart Tank" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Remove from comparison Smart Farm" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Add to comparison Doctor Assistant Robot" })).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/compare=01%2C02|compare=01,02/);
  await page.reload();
  await expect(page.getByRole("table", { name: "Project comparison table" })).toBeVisible();
  await page.getByRole("button", { name: "Clear comparison" }).click();
  await expect(page).not.toHaveURL(/compare=/);
  await expect(page.getByRole("table", { name: "Project comparison table" })).toHaveCount(0);
});

test("project comparison preserves framework history state and restores selections after browser navigation", async ({ page }) => {
  await page.goto("/en/projects?utm_source=portfolio");
  await page.evaluate(() => {
    history.replaceState({ ...history.state, qamariyaSentinel: "preserved" }, "", location.href);
  });

  await page.getByRole("button", { name: "Add to comparison Smart Tank" }).click();
  await expect(page).toHaveURL(/utm_source=portfolio.*compare=01|compare=01.*utm_source=portfolio/);
  expect(await page.evaluate(() => history.state.qamariyaSentinel)).toBe("preserved");

  await page.evaluate(() => {
    history.pushState(history.state, "", "?utm_source=portfolio&compare=02,03");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByRole("button", { name: "Remove from comparison Smart Farm" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Remove from comparison Doctor Assistant Robot" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Add to comparison Smart Tank" })).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/compare=02%2C03|compare=02,03/);
});

test("project comparison sanitizes duplicate, unknown and excess URL selections", async ({ page }) => {
  await page.goto("/en/projects?compare=01,01,unknown,02,03,04");
  await expect(page.getByRole("table", { name: "Project comparison table" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove from comparison Smart Tank" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Remove from comparison Smart Farm" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Remove from comparison Doctor Assistant Robot" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Add to comparison Safe Home" })).toBeDisabled();
  await expect.poll(() => page.evaluate(() => new URLSearchParams(location.search).get("compare"))).toBe("01,02,03");
});

test("project comparison provides a print action for the selected report", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => { document.documentElement.dataset.printRequested = "true"; };
  });
  await page.goto("/en/projects?compare=01,02");
  await page.getByRole("button", { name: "Print comparison" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-print-requested", "true");
});


test("mobile navigation keeps natural keyboard order and closes after an outside interaction", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/projects");
  const toggle = page.locator(".qam-menu-toggle");
  const navigation = page.locator("#qam-primary-navigation");
  await toggle.click();
  const links = navigation.locator("a[href]");
  const first = links.first();
  const last = links.last();

  await expect(first).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();

  await page.locator("main h1").dispatchEvent("pointerdown");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("mobile navigation closes after choosing a destination", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  const toggle = page.locator(".qam-menu-toggle");
  await toggle.click();
  await page.locator("#qam-primary-navigation").getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/projects$/);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("mobile navigation keeps the natural tab order and exposes the language switcher", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/projects");
  const toggle = page.locator(".qam-menu-toggle");
  await toggle.click();
  const links = page.locator("#qam-primary-navigation a");
  await links.last().focus();
  await page.keyboard.press("Tab");
  const arabicButton = page.getByRole("group", { name: "Choose language" }).getByRole("button", { name: "العربية" });
  await expect(arabicButton).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(links.last()).toBeFocused();
});

test("primary navigation marks the active public section and not the locale home", async ({ page }) => {
  await page.goto("/en/achievements");
  const menuToggle = page.getByRole("button", { name: "Open navigation" });
  if (await menuToggle.isVisible()) await menuToggle.click();
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  const library = nav.locator(".qam-nav-group");
  await expect(library.locator("summary")).toHaveAttribute("aria-current", "page");
  await library.locator("summary").click();
  await expect(library.getByRole("link", { name: "Achievements", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(library.getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
  await page.goto("/en/articles/robotics-notes");
  const articleMenuToggle = page.getByRole("button", { name: "Open navigation" });
  if (await articleMenuToggle.isVisible()) await articleMenuToggle.click();
  const articleLibrary = page.getByRole("navigation", { name: "Primary navigation" }).locator(".qam-nav-group");
  await articleLibrary.locator("summary").click();
  await expect(articleLibrary.getByRole("link", { name: "Articles", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(articleLibrary.getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
});

test("language switching preserves shareable project comparison state", async ({ page }) => {
  await page.goto("/en/projects?compare=01,02");
  await expect(page.getByRole("table", { name: "Project comparison table" })).toBeVisible();
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page).toHaveURL(/\/ar\/projects\?compare=01%2C02$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("table", { name: "جدول مقارنة المشاريع" })).toBeVisible();
});


test("project search and category filters are shareable, restorable and preserve unrelated query parameters", async ({ page }) => {
  await page.goto("/en/projects?utm_source=portfolio&q=robotics");
  const search = page.getByRole("searchbox", { name: "Search projects" });
  await expect(search).toHaveValue("robotics");
  await expect(page.locator(".qam-project-card")).toHaveCount(3);

  const filters = page.getByRole("group", { name: "Filter by field" });
  await filters.getByRole("button", { name: "Robotics · Sensing", exact: true }).click();
  await expect(page.locator(".qam-project-card")).toHaveCount(1);
  await expect(page.locator(".qam-project-card")).toContainText("Smart Farm");
  await expect.poll(async () => page.evaluate(() => {
    const params = new URLSearchParams(location.search);
    return [params.get("utm_source"), params.get("q"), params.get("category")];
  })).toEqual(["portfolio", "robotics", "Robotics · Sensing"]);

  await page.reload();
  await expect(search).toHaveValue("robotics");
  await expect(filters.getByRole("button", { name: "Robotics · Sensing", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".qam-project-card")).toHaveCount(1);

  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page.locator(".qam-project-card")).toHaveCount(5);
  await expect.poll(async () => page.evaluate(() => location.search)).toBe("?utm_source=portfolio");

  await page.evaluate(() => {
    history.pushState({}, "", "?q=arduino");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(search).toHaveValue("arduino");
  await expect(page.locator(".qam-project-card")).toHaveCount(1);
  await expect(page.locator(".qam-project-card")).toContainText("Smart Tank");
});


test("language selector exposes the active locale as a pressed, keyboard-operable choice", async ({ page }) => {
  await page.goto("/en/projects");
  const group = page.getByRole("group", { name: "Choose language" });
  const english = group.getByRole("button", { name: "English" });
  const arabic = group.getByRole("button", { name: "العربية" });
  const russian = group.getByRole("button", { name: "Русский" });

  await expect(english).toHaveAttribute("aria-pressed", "true");
  await expect(arabic).toHaveAttribute("aria-pressed", "false");
  await expect(russian).toHaveAttribute("aria-pressed", "false");
  await expect(english).toBeEnabled();

  await arabic.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ar\/projects$/);
  const arabicGroup = page.getByRole("group", { name: "اختيار اللغة" });
  await expect(arabicGroup.getByRole("button", { name: "العربية" })).toHaveAttribute("aria-pressed", "true");
  await expect(arabicGroup.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "false");
});

test("choosing the current locale is a safe no-op", async ({ page }) => {
  await page.goto("/ru/experience?source=language-test");
  const group = page.getByRole("group", { name: "Выбор языка" });
  const russian = group.getByRole("button", { name: "Русский" });
  await expect(russian).toHaveAttribute("aria-pressed", "true");
  await russian.click();
  await expect(page).toHaveURL(/\/ru\/experience\?source=language-test$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});


test("contact composer distinguishes owner delivery from failed sender confirmation", async ({ page }) => {
  let requests = 0;
  await page.route("https://api.emailjs.com/api/v1.0/email/send", async route => {
    requests += 1;
    await route.fulfill({ status: requests === 1 ? 200 : 500, body: requests === 1 ? "OK" : "failed" });
  });
  await page.goto("/en/contact");
  const form = page.locator(".qam-contact-form");
  await form.locator('input[name="name"]').fill("Test Sender");
  await form.locator('input[name="email"]').fill("sender@example.com");
  await form.locator('select[name="topic"]').selectOption({ label: "Technical collaboration" });
  await form.locator('textarea[name="message"]').fill("I would like to discuss a robotics project idea.");
  await form.locator('button[type="submit"]').click();
  await expect(form.locator('[data-status="partial"]')).toBeVisible();
  expect(requests).toBe(2);
  await expect(form.locator('input[name="name"]')).toHaveValue("");
});

test("contact composer blocks incomplete and malformed submissions with native form validation", async ({ page }) => {
  await page.goto("/en/contact");
  const form = page.locator(".qam-contact-form");
  await form.locator('button[type="submit"]').click();
  expect(await form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(false);
  await expect(form.locator(".qam-contact-draft-status")).toHaveCount(0);

  await form.locator('input[name="name"]').fill("Test Sender");
  await form.locator('input[name="email"]').fill("not-an-email");
  await form.locator('select[name="topic"]').selectOption({ label: "Technical collaboration" });
  await form.locator('textarea[name="message"]').fill("This message is long enough.");
  expect(await form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(false);
  await expect(form.locator(".qam-contact-draft-status")).toHaveCount(0);

  await form.locator('input[name="email"]').fill("sender@example.com");
  await form.locator('textarea[name="message"]').fill("short");
  expect(await form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(false);
  await expect(page.getByRole("link", { name: /Open email draft/ })).toHaveCount(0);
});

test("skip navigation moves keyboard focus to the main content on representative localized routes", async ({ page }) => {
  const cases = [
    { path: "/ar/projects", label: "تجاوز التنقل والانتقال إلى المحتوى" },
    { path: "/en/contact", label: "Skip navigation and go to content" },
    { path: "/ru/experience", label: "Перейти к основному содержимому" }
  ];
  for (const item of cases) {
    await page.goto(item.path);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: item.label });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    await expect(page).toHaveURL(/#main-content$/);
  }
});


test("localized navigation marks the active project section and closes after mobile navigation", async ({ page }) => {
  for (const locale of ["ar", "en", "ru"] as const) {
    await page.setViewportSize({ width: 390, height: 844 });
    const projectIndex = "/" + locale + "/projects";
    const projectDetail = projectIndex + "/smart-tank";
    await page.goto(projectDetail);
    const projectsLink = page.locator("#qam-primary-navigation a[href='" + projectIndex + "']");
    await expect(projectsLink).toHaveAttribute("aria-current", "page");

    const toggle = page.locator(".qam-menu-toggle");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await projectsLink.click();
    await expect(page).toHaveURL(new RegExp(projectIndex.replaceAll("/", "\\/") + "$"));
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#qam-primary-navigation a[href='" + projectIndex + "']")).toHaveAttribute("aria-current", "page");
  }
});
