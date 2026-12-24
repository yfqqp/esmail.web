import { expect, test, type Page } from "@playwright/test";

const successfulResponse = {
  data: { text: "Generated sample content", provider: "openai", model: "test-model", usedFallback: false }
};

async function installCsrf(page: Page) {
  await page.evaluate(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "csrf-token";
      document.head.append(meta);
    }
    meta.content = "csrf-token-value";
  });
}

test("AI generation is localized, cancellable, copyable and invalidates stale output", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await installCsrf(page);
  const requests: Array<{ locale: string; task: string; input: string }> = [];
  await page.route("**/api/ai/generate", async (route) => {
    requests.push(JSON.parse(route.request().postData() || "{}"));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "x-request-id": "server-req-0001" },
      body: JSON.stringify(successfulResponse)
    });
  });

  const cases = [
    { locale: "ar", source: "النص المصدر", generate: "توليد", output: "الناتج", copy: "نسخ الناتج", copied: "تم نسخ الناتج.", task: "كتابة المحتوى" },
    { locale: "en", source: "Source text", generate: "Generate", output: "Output", copy: "Copy output", copied: "Copied.", task: "Content drafting" },
    { locale: "ru", source: "Исходный текст", generate: "Создать", output: "Результат", copy: "Скопировать результат", copied: "Скопировано.", task: "Создание контента" }
  ];

  for (const item of cases) {
    await page.goto("/" + item.locale + "/ai-control-preview");
    await installCsrf(page);
    const source = page.getByLabel(item.source);
    await source.fill("A short test brief.");
    await page.getByRole("button", { name: item.generate }).click();
    await expect(page.locator(".qam-ai-generation-result pre")).toHaveText("Generated sample content");
    await expect(page.locator(".qam-ai-generation-result")).toContainText(item.output);
    await page.getByRole("button", { name: item.copy }).click();
    await expect(page.getByText(item.copied, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Generated sample content");
    await source.fill("A changed brief.");
    await expect(page.locator(".qam-ai-generation-result")).toHaveCount(0);
  }

  expect(requests).toHaveLength(3);
  expect(requests.map((request) => request.locale)).toEqual(["ar", "en", "ru"]);
  expect(requests.every((request) => request.input === "A short test brief.")).toBe(true);
});

test("AI generation cancellation aborts the request and shows localized feedback", async ({ page }) => {
  let requestStarted: () => void = () => {};
  const started = new Promise<void>((resolve) => { requestStarted = resolve; });
  await page.route("**/api/ai/generate", async (route) => {
    requestStarted();
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(successfulResponse)
      });
    } catch {
      // The browser has intentionally aborted this request.
    }
  });

  await page.goto("/ar/ai-control-preview");
  await installCsrf(page);
  await page.getByLabel("النص المصدر").fill("نص للتجربة");
  await page.getByRole("button", { name: "توليد" }).click();
  await started;
  await page.getByRole("button", { name: "إلغاء التوليد" }).click();
  await expect(page.getByText("تم إلغاء التوليد.", { exact: true })).toBeVisible();
  await expect(page.locator(".qam-ai-generation-result")).toHaveCount(0);
  await expect(page.locator(".qam-ai-generation")).toHaveAttribute("aria-busy", "false");
});

test("AI generation errors preserve the server's localized rate-limit meaning", async ({ page }) => {
  await page.route("**/api/ai/generate", (route) => route.fulfill({
    status: 429,
    contentType: "application/json",
    headers: { "retry-after": "15" },
    body: JSON.stringify({ error: "AI_RATE_LIMITED", message: "Try again later." })
  }));
  await page.goto("/en/ai-control-preview");
  await installCsrf(page);
  await page.getByLabel("Source text").fill("A rate-limited request.");
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(page.locator(".qam-ai-generation-error")).toHaveText("The request limit was reached. Try again later.");
  await expect(page.locator(".qam-ai-generation-result")).toHaveCount(0);
});
