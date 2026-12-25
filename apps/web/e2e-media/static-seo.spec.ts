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
  "/achievements/national-virtual-robotics-ai-championship",
  "/achievements/aden-governorate-robotics-ai-award",
  "/achievements/school-creativity-award"
] as const;

const productionBase = "https://yfqqp.github.io/esmail.web";

test("every localized public route exposes complete canonical, hreflang, indexing and social metadata", async ({ page }) => {
  // This matrix visits every route in all three locales against Next's
  // on-demand development compiler. Allow enough time on constrained CI
  // runners and wait only for document parsing: metadata is in the head.
  test.setTimeout(180_000);

  for (const locale of locales) {
    for (const route of publicRoutes) {
      const path = "/" + locale + route;
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.status(), path + " should render successfully").toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");

      const canonical = productionBase + path;
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);

      for (const alternateLocale of locales) {
        await expect(page.locator('link[rel="alternate"][hreflang="' + alternateLocale + '"]'))
          .toHaveAttribute("href", productionBase + "/" + alternateLocale + route);
      }
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]'))
        .toHaveAttribute("href", productionBase + "/en" + route);

      await expect(page.locator("title")).not.toHaveText("");
      await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", "");
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
      await expect(page.locator('meta[property="og:title"]')).not.toHaveAttribute("content", "");
      await expect(page.locator('meta[property="og:description"]')).not.toHaveAttribute("content", "");
      await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", locale === "ar" ? "ar_SA" : locale === "ru" ? "ru_RU" : "en_US");
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", productionBase + "/assets/brand/og-image.png");
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
      await expect(page.locator('meta[name="twitter:title"]')).not.toHaveAttribute("content", "");
      await expect(page.locator('meta[name="twitter:description"]')).not.toHaveAttribute("content", "");
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", productionBase + "/assets/brand/og-image.png");

      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      const googlebot = await page.locator('meta[name="googlebot"]').getAttribute("content");
      expect(robots, path + " must explicitly allow indexing").toMatch(/(?:^|,\s*)index(?:,|$)/);
      expect(robots, path + " must not accidentally emit noindex").not.toMatch(/noindex/i);
      expect(googlebot, path + " must explicitly allow Google indexing").toMatch(/(?:^|,\s*)index(?:,|$)/);
      expect(googlebot, path + " must not accidentally emit noindex").not.toMatch(/noindex/i);
    }
  }
});
