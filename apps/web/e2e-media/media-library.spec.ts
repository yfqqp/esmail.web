import { expect, test } from "@playwright/test";

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf5sAAAAASUVORK5CYII=",
  "base64"
);

test("media queue supports multiple files, local preview, metadata editing, filtering and removal", async ({ page }) => {
  await page.goto("/en/media-preview");
  await expect(page.getByRole("heading", { level: 1, name: "Media library" })).toBeVisible();
  await page.locator("#qam-media-files").setInputFiles([
    { name: "qamariya-mark.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "vector-art.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") }
  ]);

  await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await expect(page.locator(".qam-media-tile-status.is-valid")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile-status.is-invalid")).toHaveCount(1);
  await page.getByRole("button", { name: /^qamariya-mark\.png:/ }).click();
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect.poll(() => page.locator(".qam-media-image-stage img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

  await page.getByLabel("Image alternative text").fill("Qamariya brand mark");
  await page.getByLabel("Internal title").fill("Brand identity");
  await page.getByPlaceholder("Search file name, title or alternative text").fill("brand identity");
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("Brand identity");

  await page.getByPlaceholder("Search file name, title or alternative text").fill("");
  await page.getByLabel("Status").selectOption("invalid");
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("vector-art.svg");
  await page.getByLabel("Status").selectOption("all");
  await page.getByRole("button", { name: "Remove vector-art.svg" }).click();
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Upload images" })).toBeDisabled();
  await expect(page.getByText(/files are not uploaded or sent to Cloudinary/)).toBeVisible();
  await page.getByRole("button", { name: "Remove all" }).click();
  await expect(page.locator(".qam-media-tile")).toHaveCount(0);
});

test("media workspace preserves all three locales and text directions", async ({ page }) => {
  const cases = [
    { locale: "ar", direction: "rtl", heading: "مكتبة الوسائط", upload: "رفع الصور" },
    { locale: "en", direction: "ltr", heading: "Media library", upload: "Upload images" },
    { locale: "ru", direction: "ltr", heading: "Медиатека", upload: "Загрузить изображения" }
  ];
  for (const item of cases) {
    await page.goto("/" + item.locale + "/media-preview");
    await expect(page.locator("html")).toHaveAttribute("lang", item.locale);
    await expect(page.locator("html")).toHaveAttribute("dir", item.direction);
    await expect(page.locator("main.qam-media")).toHaveAttribute("dir", item.direction);
    await expect(page.getByRole("heading", { level: 1, name: item.heading })).toBeVisible();
    await expect(page.getByRole("button", { name: item.upload })).toBeDisabled();
  }
});

test("media workspace rejects oversized images and caps each local queue at 24 files", async ({ page }) => {
  await page.goto("/en/media-preview");
  const oversized = Buffer.alloc(12 * 1024 * 1024 + 1, 1);
  await page.locator("#qam-media-files").setInputFiles([
    { name: "too-large.png", mimeType: "image/png", buffer: oversized }
  ]);
  await expect(page.locator(".qam-media-tile-status.is-invalid")).toHaveCount(1);
  await expect(page.getByText("File size is outside the allowed limit")).toBeVisible();
});

test("media queue enforces the 24-file session limit", async ({ page }) => {
  await page.goto("/en/media-preview");
  const files = Array.from({ length: 25 }, (_, index) => ({
    name: "batch-" + String(index + 1).padStart(2, "0") + ".png",
    mimeType: "image/png",
    buffer: onePixelPng
  }));
  await page.locator("#qam-media-files").setInputFiles(files);
  await expect(page.locator(".qam-media-tile")).toHaveCount(24);
  await expect(page.locator(".qam-media-limit-message")).toContainText("You can add up to 24 images per session");
});


test("media queue can select only filtered visible images for bulk removal", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "valid-one.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "valid-two.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "rejected.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") }
  ]);
  await page.getByLabel("Status").selectOption("valid");
  await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await page.getByRole("button", { name: "Select visible (2)" }).click();
  await expect(page.getByRole("button", { name: "Remove selected (2)" })).toBeVisible();
  await page.getByRole("button", { name: "Remove selected (2)" }).click();
  await expect(page.locator(".qam-media-tile")).toHaveCount(0);
  await page.getByLabel("Status").selectOption("all");
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("rejected.svg");
});

test("media queue supports accessible multi-selection and bulk removal", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "first.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "second.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "third.png", mimeType: "image/png", buffer: onePixelPng }
  ]);
  await expect(page.locator(".qam-media-tile")).toHaveCount(3);
  await page.getByLabel("Select first.png").check();
  await page.getByLabel("Select second.png").check();
  await page.getByRole("button", { name: "Remove selected (2)" }).click();
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("third.png");
  await expect(page.getByRole("button", { name: /Remove selected/ })).toHaveCount(0);
});


test("media queue exports a metadata manifest for the selected images", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "hero.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "logo.png", mimeType: "image/png", buffer: onePixelPng }
  ]);
  await page.getByLabel("Select hero.png").check();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export selected (1)" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qamariya-media-metadata.json");
});


test("media queue reports alt-text coverage and isolates valid images missing alt text", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "described.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "needs-alt.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "rejected.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") }
  ]);
  await page.getByLabel("Image alternative text").fill("A described image");
  await expect(page.getByRole("progressbar", { name: "Alt-text coverage" })).toHaveAttribute("aria-valuenow", "50");
  await page.getByLabel("Status").selectOption("missing-alt");
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("needs-alt.png");
  await page.getByLabel("Status").selectOption("invalid");
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("rejected.svg");
});


test("media workspace restores metadata after reload and imports portable backups", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "saved-hero.png", mimeType: "image/png", buffer: onePixelPng }
  ]);
  await page.getByLabel("Image alternative text").fill("A saved hero image");
  await page.getByLabel("Internal title").fill("Saved hero");
  await expect(page.getByText("Saved automatically")).toBeVisible();
  await page.reload();
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("Saved hero");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("A saved hero image");
  await expect(page.locator(".qam-media-image-stage img")).toHaveCount(0);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export workspace backup" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qamariya-media-workspace-backup.json");
});


test("media workspace imports a validated portable backup and restores its editorial fields", async ({ page }) => {
  await page.goto("/en/media-preview");
  const backup = {
    schemaVersion: 1,
    savedAt: "2026-12-23T12:00:00.000Z",
    count: 1,
    assets: [{
      id: "media-42", name: "imported-cover.png", mimeType: "image/png",
      sizeBytes: 2048, lastModified: 1700000000000, title: "Imported cover",
      altText: "A restored cover image", dimensions: { width: 1200, height: 800 }
    }]
  };
  await page.getByLabel("Import workspace backup").setInputFiles({
    name: "workspace.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("Imported cover");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("A restored cover image");
  await expect(page.getByText("Workspace metadata restored")).toBeVisible();
  await expect(page.locator(".qam-media-image-stage img")).toHaveCount(0);
});

test("corrupt stored media metadata is not silently overwritten during recovery", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.evaluate(() => localStorage.setItem("qamariya.media-library.workspace.v1", "{corrupt"));
  await page.reload();
  await expect(page.getByText("The backup could not be read or validated.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("qamariya.media-library.workspace.v1"))).toBe("{corrupt");
});
