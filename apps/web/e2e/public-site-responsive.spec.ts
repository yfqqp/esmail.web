import { expect, test } from "@playwright/test";

const locales = ["ar", "en", "ru"] as const;
const publicRoutes = [
  "",
  "/about",
  "/projects",
  "/experience",
  "/articles",
  "/pages",
  "/contact",
  "/legal/privacy",
  "/legal/terms",
  "/projects/smart-tank",
  "/projects/smart-farm",
  "/projects/doctor-assistant-robot",
  "/projects/safe-home",
  "/projects/autonomous-navigation-robot",
  "/achievements",
  "/social",
  "/achievements/national-virtual-robotics-ai-championship",
  "/achievements/aden-governorate-robotics-ai-award",
  "/achievements/school-creativity-award"
] as const;

test("every localized public route fits a 320px mobile viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });

  for (const locale of locales) {
    for (const route of publicRoutes) {
      const path = "/" + locale + route;
      const response = await page.goto(path);
      expect(response?.status(), path + " should render successfully").toBe(200);

      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth
      }));

      expect(
        dimensions.document,
        path + " document overflows the 320px viewport"
      ).toBeLessThanOrEqual(dimensions.viewport);
      expect(
        dimensions.body,
        path + " body overflows the 320px viewport"
      ).toBeLessThanOrEqual(dimensions.viewport);
    }
  }
});

test("mobile navigation and locale controls retain 44px touch targets in every language", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });

  const groupNames = {
    ar: "اختيار اللغة",
    en: "Choose language",
    ru: "Выбор языка"
  } as const;

  for (const locale of locales) {
    await page.goto("/" + locale + "/projects");

    const toggle = page.locator(".qam-menu-toggle");
    const localeButtons = page.getByRole("group", { name: groupNames[locale] }).getByRole("button");

    for (const [label, locator] of [
      ["navigation toggle", toggle],
      ["Arabic locale", localeButtons.nth(0)],
      ["English locale", localeButtons.nth(1)],
      ["Russian locale", localeButtons.nth(2)]
    ] as const) {
      const size = await locator.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      expect(size.width, locale + " " + label + " touch width").toBeGreaterThanOrEqual(44);
      expect(size.height, locale + " " + label + " touch height").toBeGreaterThanOrEqual(44);
    }
  }
});
