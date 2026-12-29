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


test("published CMS explorer searches, clears and deduplicates paginated results", async ({ page }) => {
  const first = { ...publishedItem("project"), slug: "first-published-project", title: "First published project" };
  const second = { ...publishedItem("project"), slug: "second-published-project", title: "Second published project" };
  const third = { ...publishedItem("project"), slug: "third-published-project", title: "Third published project" };
  const searchResult = { ...publishedItem("project"), slug: "tank-search-result", title: "Smart Tank search result" };
  const requests: URL[] = [];

  await page.route("**/api/content?*", async route => {
    const url = new URL(route.request().url());
    requests.push(url);
    const search = url.searchParams.get("search");
    const cursor = url.searchParams.get("cursor");
    const data = search
      ? { items: [searchResult], total: 1, nextCursor: null }
      : cursor
        ? { items: [second, third], total: 3, nextCursor: null }
        : { items: [first, second, first], total: 3, nextCursor: "12" };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });
  });

  await page.goto("/en/projects");
  const explorer = page.locator(".qam-cms-public-explorer");
  await expect(explorer.getByRole("heading", { name: "First published project" })).toBeVisible();
  await expect(explorer.locator(".qam-cms-card")).toHaveCount(2);

  await explorer.getByRole("button", { name: "Load more" }).click();
  await expect(explorer.getByRole("heading", { name: "Third published project" })).toBeVisible();
  await expect(explorer.locator(".qam-cms-card")).toHaveCount(3);
  expect(requests.at(-1)?.searchParams.get("cursor")).toBe("12");

  await explorer.getByRole("searchbox", { name: "Search published content" }).fill("tank");
  await explorer.getByRole("button", { name: "Search", exact: true }).click();
  await expect(explorer.getByRole("heading", { name: "Smart Tank search result" })).toBeVisible();
  expect(requests.at(-1)?.searchParams.get("search")).toBe("tank");
  await expect(explorer.locator(".qam-cms-card")).toHaveCount(1);

  await explorer.getByRole("button", { name: "Clear search" }).click();
  await expect(explorer.getByRole("heading", { name: "First published project" })).toBeVisible();
  expect(requests.at(-1)?.searchParams.has("search")).toBe(false);
  expect(requests.at(-1)?.searchParams.has("cursor")).toBe(false);
  await expect(explorer.locator(".qam-cms-card")).toHaveCount(2);
});

test("published CMS explorer retries initial failures and recovers", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/content?*", async route => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "TEMPORARY" } }) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { items: [publishedItem("project")], total: 1, nextCursor: null } })
    });
  });

  await page.goto("/en/projects");
  await expect(page.locator(".qam-cms-state-error")).toContainText("Published content is temporarily unavailable.");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Published CMS project" })).toBeVisible();
  expect(attempts).toBe(2);
});

test("published CMS explorer retries a failed next page without losing the current page", async ({ page }) => {
  let nextPageAttempts = 0;
  const second = { ...publishedItem("project"), slug: "next-page-project", title: "Next page project" };
  await page.route("**/api/content?*", async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("cursor")) {
      nextPageAttempts += 1;
      if (nextPageAttempts === 1) {
        await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "TEMPORARY" } }) });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { items: [second], total: 2, nextCursor: null } })
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { items: [publishedItem("project")], total: 2, nextCursor: "12" } })
    });
  });

  await page.goto("/en/projects");
  const explorer = page.locator(".qam-cms-public-explorer");
  await expect(explorer.getByRole("heading", { name: "Published CMS project" })).toBeVisible();
  await explorer.getByRole("button", { name: "Load more" }).click();
  await expect(explorer.getByRole("alert")).toContainText("Published content is temporarily unavailable.");
  await expect(explorer.getByRole("heading", { name: "Published CMS project" })).toBeVisible();
  await explorer.getByRole("button", { name: "Try again" }).click();
  await expect(explorer.getByRole("heading", { name: "Next page project" })).toBeVisible();
  await expect(explorer.locator(".qam-cms-card")).toHaveCount(2);
  expect(nextPageAttempts).toBe(2);
});


test("all CMS public collections render in their requested locale and route type", async ({ page }) => {
  const scenarios = [
    { path: "/ar/pages", locale: "ar", type: "page", title: "صفحة منشورة من CMS", search: "ابحث في المحتوى المنشور", direction: "rtl", href: "/ar/pages/page-localized" },
    { path: "/ru/articles", locale: "ru", type: "article", title: "Опубликованная статья CMS", search: "Поиск опубликованных материалов", direction: "ltr", href: "/ru/articles/article-localized" },
    { path: "/en/achievements", locale: "en", type: "achievement", title: "Published CMS achievement", search: "Search published content", direction: "ltr", href: "/en/achievements/achievement-localized" }
  ];
  const requests: Array<{ locale: string | null; type: string | null }> = [];
  await page.route("**/api/content?*", async route => {
    const url = new URL(route.request().url());
    const locale = url.searchParams.get("locale") ?? "en";
    const type = url.searchParams.get("type") ?? "page";
    requests.push({ locale, type });
    const title = scenarios.find(scenario => scenario.locale === locale && scenario.type === type)?.title ?? "Localized CMS content";
    const item = { ...publishedItem("project"), type, locale, slug: type + "-localized", title };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { items: [item], total: 1, nextCursor: null } })
    });
  });

  for (const scenario of scenarios) {
    await page.goto(scenario.path);
    const explorer = page.locator(".qam-cms-public-explorer");
    await expect(explorer.getByRole("heading", { name: scenario.title })).toBeVisible();
    await expect(explorer.getByRole("searchbox", { name: scenario.search })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
    await expect(page.locator("html")).toHaveAttribute("dir", scenario.direction);
    await expect(explorer.getByRole("heading", { name: scenario.title }).getByRole("link")).toHaveAttribute("href", scenario.href);
  }

  expect(requests).toEqual([
    { locale: "ar", type: "page" },
    { locale: "ru", type: "article" },
    { locale: "en", type: "achievement" }
  ]);
});
