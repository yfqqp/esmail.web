import { expect, test } from "@playwright/test";

const routes = [
  { path: "/ar", locale: "ar", suffix: "" },
  { path: "/en", locale: "en", suffix: "" },
  { path: "/ru", locale: "ru", suffix: "" },
  { path: "/ar/about", locale: "ar", suffix: "/about" },
  { path: "/en/contact", locale: "en", suffix: "/contact" },
  { path: "/ru/projects", locale: "ru", suffix: "/projects" },
  { path: "/ar/experience", locale: "ar", suffix: "/experience" },
  { path: "/ar/articles", locale: "ar", suffix: "/articles" },
  { path: "/en/articles", locale: "en", suffix: "/articles" },
  { path: "/ru/articles", locale: "ru", suffix: "/articles" },
  { path: "/ar/pages", locale: "ar", suffix: "/pages" },
  { path: "/en/pages", locale: "en", suffix: "/pages" },
  { path: "/ru/pages", locale: "ru", suffix: "/pages" },
  { path: "/ru/achievements", locale: "ru", suffix: "/achievements" },
  { path: "/ar/legal/privacy", locale: "ar", suffix: "/legal/privacy" }
] as const;

const productionBase = "https://yfqqp.github.io/esmail.web";

test("localized public routes expose complete canonical, hreflang and social metadata", async ({ page }) => {
  for (const route of routes) {
    await page.goto(route.path);
    await expect(page.locator("html")).toHaveAttribute("lang", route.locale);
    await expect(page.locator("html")).toHaveAttribute("dir", route.locale === "ar" ? "rtl" : "ltr");

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute("href", productionBase + route.path);

    for (const locale of ["ar", "en", "ru"] as const) {
      await expect(page.locator('link[rel="alternate"][hreflang="' + locale + '"]'))
        .toHaveAttribute("href", productionBase + "/" + locale + route.suffix);
    }
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]'))
      .toHaveAttribute("href", productionBase + "/en" + route.suffix);

    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", productionBase + route.path);
    await expect(page.locator('meta[property="og:title"]')).not.toHaveAttribute("content", "");
    await expect(page.locator('meta[property="og:description"]')).not.toHaveAttribute("content", "");
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", route.locale === "ar" ? "ar_SA" : route.locale === "ru" ? "ru_RU" : "en_US");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", productionBase + "/assets/brand/og-image.png");
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", productionBase + "/assets/brand/og-image.png");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /index/);
  }
});
