import { expect, test } from "@playwright/test";

const publishedItem = (type: "project" | "experience") => ({
  type,
  slug: type === "project" ? "published-cms-project" : "published-cms-experience",
  locale: "en",
  title: type === "project" ? "Published CMS project" : "Published CMS experience",
  summary: "A verified public content record used to test the discovery surface.",
  seoTitle: "",
  seoDescription: "",
  coverImage: null,
  tags: ["QAMARIYA", "published"],
  publishedAt: "2026-12-20T10:00:00.000Z"
});

test("project and experience indexes expose published CMS content", async ({ page }) => {
  await page.route("**/api/content?*", async route => {
    const url = new URL(route.request().url());
    const type = url.searchParams.get("type");
    if (type !== "project" && type !== "experience") {
      await route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: { code: "INVALID_TEST_QUERY" } }) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store", "x-request-id": "e2e-public-content-0001" },
      body: JSON.stringify({ data: { items: [publishedItem(type)], total: 1, nextCursor: null } })
    });
  });

  await page.goto("/en/projects");
  const projectExplorer = page.locator(".qam-cms-public-explorer");
  await expect(projectExplorer).toBeVisible();
  await expect(projectExplorer.getByRole("heading", { name: "Published CMS project" })).toBeVisible();
  await expect(projectExplorer.getByRole("link", { name: "Read more" })).toHaveAttribute("href", "/en/projects/published-cms-project");

  await page.goto("/en/experience");
  const experienceExplorer = page.locator(".qam-cms-public-explorer");
  await expect(experienceExplorer).toBeVisible();
  await expect(experienceExplorer.getByRole("heading", { name: "Published CMS experience" })).toBeVisible();
  await expect(experienceExplorer.getByRole("link", { name: "Read more" })).toHaveAttribute("href", "/en/experience/published-cms-experience");
});

test("published CMS project and experience detail routes fail closed without a public service", async ({ page }) => {
  await page.goto("/en/projects/not-yet-published-project");
  await expect(page.locator(".qam-cms-state-error")).toContainText("This content is unavailable or is no longer published.");

  await page.goto("/en/experience/not-yet-published-experience");
  await expect(page.locator(".qam-cms-state-error")).toContainText("This content is unavailable or is no longer published.");
});
