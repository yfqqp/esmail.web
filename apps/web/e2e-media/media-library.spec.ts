test("replaces an image file without losing editorial metadata and restores the replacement after reload", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([{ name: "original.png", mimeType: "image/png", buffer: onePixelPng }]);
  await page.getByLabel("Internal title").fill("Campaign hero");
  await page.getByLabel("Image alternative text").fill("A campaign entrance");
  await page.getByLabel("Folder", { exact: true }).fill("Campaign");
  await page.getByLabel("Tags", { exact: true }).fill("hero, launch");
  await page.getByLabel("Tags", { exact: true }).press("Tab");
  await page.locator(".qam-media-inspector button").filter({ hasText: "Replace image file" }).click();
  await page.locator(".qam-media-inspector input[type=\"file\"]").setInputFiles([{ name: "replacement.png", mimeType: "image/png", buffer: onePixelPng }]);
  await expect(page.getByText("Image file replaced; its editorial metadata was preserved.")).toBeVisible();
  await expect(page.locator(".qam-media-tile").filter({ hasText: "replacement.png" })).toHaveCount(1);
  await expect(page.getByLabel("Internal title")).toHaveValue("Campaign hero");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("A campaign entrance");
  await expect(page.getByLabel("Folder", { exact: true })).toHaveValue("Campaign");
  await expect(page.getByLabel("Tags", { exact: true })).toHaveValue("hero, launch");
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await page.reload();
  await expect(page.locator(".qam-media-tile")).toContainText("replacement.png");
  await expect(page.getByLabel("Internal title")).toHaveValue("Campaign hero");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("A campaign entrance");
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect.poll(() => page.locator(".qam-media-image-stage img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
});

test("rejects an invalid replacement without changing the existing media asset", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([{ name: "keep.png", mimeType: "image/png", buffer: onePixelPng }]);
  await page.locator(".qam-media-inspector button").filter({ hasText: "Replace image file" }).click();
  await page.locator(".qam-media-inspector input[type=\"file\"]").setInputFiles([{ name: "rejected.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") }]);
  await expect(page.getByText("The replacement file is not accepted; the current image was kept.")).toBeVisible();
  await expect(page.locator(".qam-media-tile").filter({ hasText: "keep.png" })).toHaveCount(1);
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
});

import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf5sAAAAASUVORK5CYII=",
  "base64"
);

// Destructive media actions intentionally require confirmation; accept it in browser tests.
test.beforeEach(async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
});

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
  await expect(page.getByText("Uploading is unavailable in this session. Sign in with media-management permission.")).toBeVisible();
  await page.getByRole("button", { name: "Remove all" }).click();
  await expect(page.locator(".qam-media-tile")).toHaveCount(0);
});

test("media workspace preserves all three locales and text directions", async ({ page }) => {
  const cases = [
    { locale: "ar", direction: "rtl", heading: "مكتبة الوسائط", upload: "رفع الصور", local: "مساحة عمل محلية", preview: "معاينة", search: "ابحث باسم الملف أو العنوان أو النص البديل", unsorted: "غير مصنّف", library: "المكتبة", visual: "المعاينة", inspector: "التفاصيل", footer: "مساحة عمل الوسائط" },
    { locale: "en", direction: "ltr", heading: "Media library", upload: "Upload images", local: "LOCAL WORKSPACE", preview: "PREVIEW", search: "Search file name, title or alternative text", unsorted: "Unsorted", library: "LIBRARY", visual: "VISUAL", inspector: "INSPECTOR", footer: "MEDIA WORKSPACE" },
    { locale: "ru", direction: "ltr", heading: "Медиатека", upload: "Загрузить изображения", local: "ЛОКАЛЬНАЯ РАБОЧАЯ ОБЛАСТЬ", preview: "ПРЕДПРОСМОТР", search: "Поиск по имени, названию или альтернативному тексту", unsorted: "Без папки", library: "МЕДИАТЕКА", visual: "ПРЕДПРОСМОТР", inspector: "СВЕДЕНИЯ", footer: "МЕДИАБИБЛИОТЕКА" }
  ];
  for (const item of cases) {
    await page.goto("/" + item.locale + "/media-preview");
    await page.evaluate(() => window.localStorage.removeItem("qamariya.media-library.workspace.v1"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", item.locale);
    await expect(page.locator("html")).toHaveAttribute("dir", item.direction);
    await expect(page.locator("main.qam-media")).toHaveAttribute("dir", item.direction);
    await expect(page.getByRole("heading", { level: 1, name: item.heading })).toBeVisible();
    await expect(page.getByRole("button", { name: item.upload })).toBeDisabled();
    await expect(page.locator(".qam-media-local-badge")).toContainText(item.local);
    await expect(page.locator(".qam-media-preview strong")).toHaveText(item.preview);
    await expect(page.getByLabel(item.search)).toBeVisible();
    await expect(page.locator(".qam-media-queue-head > div > span")).toHaveText("01 / " + item.library);
    await expect(page.locator(".qam-media-preview-card .qam-media-section-heading > div > span")).toHaveText("02 / " + item.visual);
    await expect(page.locator(".qam-media-inspector .qam-media-section-heading > div > span")).toHaveText("03 / " + item.inspector);
    await expect(page.locator(".qam-media-footer > span")).toHaveText("QAMARIYA · " + item.footer);
    await page.locator("#qam-media-files").setInputFiles([{ name: "localized.png", mimeType: "image/png", buffer: onePixelPng }]);
    const localizedTile = page.locator(".qam-media-tile").filter({ hasText: "localized.png" });
    await expect(localizedTile.first()).toContainText(item.unsorted);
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
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  const manifest = JSON.parse(await readFile(downloadPath!, "utf8"));
  expect(manifest.schemaVersion).toBe(1);
  expect(manifest.count).toBe(1);
  expect(manifest.assets[0].fileName).toBe("hero.png");
  expect(manifest.assets[0].needsAltText).toBe(true);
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


test("media workspace restores metadata and original image bytes after reload and imports portable backups", async ({ page }) => {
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
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect.poll(() => page.locator(".qam-media-image-stage img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export workspace backup" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qamariya-media-workspace-backup.json");
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();
  const backup = JSON.parse(await readFile(backupPath!, "utf8"));
  expect(backup.schemaVersion).toBe(1);
  expect(backup.count).toBe(1);
  expect(backup.assets[0].name).toBe("saved-hero.png");
  expect(backup.assets[0].altText).toBe("A saved hero image");
  expect(JSON.stringify(backup)).not.toContain("iVBOR");
});


test("media library organizes assets into folders and tags with persistent metadata and search", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([{ name: "campaign-hero.png", mimeType: "image/png", buffer: onePixelPng }]);
  await page.getByLabel("Folder", { exact: true }).fill("Campaign");
  await page.getByLabel("Tags", { exact: true }).fill("hero, homepage, launch");
  await page.getByLabel("Tags", { exact: true }).press("Tab");
  await expect(page.locator(".qam-media-tile")).toContainText("Campaign");
  await expect(page.locator(".qam-media-tile")).toContainText("hero · homepage · launch");
  await page.getByPlaceholder("Search file name, title or alternative text").fill("homepage");
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await page.getByPlaceholder("Search file name, title or alternative text").fill("");
  await page.getByLabel("All folders", { exact: true }).selectOption("Campaign");
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await page.reload();
  await expect(page.getByLabel("Folder", { exact: true })).toHaveValue("Campaign");
  await expect(page.getByLabel("Tags", { exact: true })).toHaveValue("hero, homepage, launch");
});


test("media library applies folder and additive tags to a selected batch", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "batch-a.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "batch-b.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "untouched.png", mimeType: "image/png", buffer: onePixelPng }
  ]);
  await page.getByLabel("Select batch-a.png").check();
  await page.getByLabel("Select batch-b.png").check();
  await page.getByPlaceholder("New folder name").fill("Campaign");
  await page.getByPlaceholder("Tags to add to selected images").fill("homepage, launch");
  await page.getByRole("button", { name: "Apply to selected (2)" }).click();
  const first = page.locator(".qam-media-tile").filter({ hasText: "batch-a.png" });
  const second = page.locator(".qam-media-tile").filter({ hasText: "batch-b.png" });
  const untouched = page.locator(".qam-media-tile").filter({ hasText: "untouched.png" });
  await expect(first).toContainText("Campaign");
  await expect(first).toContainText("homepage · launch");
  await expect(second).toContainText("Campaign");
  await expect(second).toContainText("homepage · launch");
  await expect(untouched).toContainText("Unsorted");
  await page.reload();
  await expect(page.locator(".qam-media-tile").filter({ hasText: "batch-a.png" })).toContainText("homepage · launch");
});


test("media library can rename a folder and move its assets back to Unsorted", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "folder-one.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "folder-two.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "other-folder.png", mimeType: "image/png", buffer: onePixelPng }
  ]);
  await page.locator(".qam-media-tile").filter({ hasText: "folder-one.png" }).locator(".qam-media-tile-select").click();
  await page.getByLabel("Folder", { exact: true }).fill("Campaign");
  await page.locator(".qam-media-tile").filter({ hasText: "folder-two.png" }).locator(".qam-media-tile-select").click();
  await page.getByLabel("Folder", { exact: true }).fill("Campaign");
  await page.locator(".qam-media-tile").filter({ hasText: "other-folder.png" }).locator(".qam-media-tile-select").click();
  await page.getByLabel("Folder", { exact: true }).fill("Editorial");
  await page.getByLabel("All folders", { exact: true }).selectOption("Campaign");
  await page.locator(".qam-media-folder-manager").getByPlaceholder("New folder name").fill("Launch");
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByLabel("All folders", { exact: true })).toHaveValue("Launch");
  await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await expect(page.locator(".qam-media-tile").nth(0)).toContainText("Launch");
  await expect(page.locator(".qam-media-tile").nth(1)).toContainText("Launch");
  await page.getByRole("button", { name: "Delete folder and move its images to Unsorted" }).click();
  await expect(page.getByLabel("All folders", { exact: true })).toHaveValue("all");
  await expect(page.locator(".qam-media-tile")).toHaveCount(3);
  await expect(page.locator(".qam-media-tile").filter({ hasText: "folder-one.png" })).toContainText("Unsorted");
  await page.reload();
  await expect(page.locator(".qam-media-tile").filter({ hasText: "folder-one.png" })).toContainText("Unsorted");
  await expect(page.locator(".qam-media-tile").filter({ hasText: "other-folder.png" })).toContainText("Editorial");
});


test("media library filters, renames and removes tags across assets without losing other metadata", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([{name:"tag-a.png",mimeType:"image/png",buffer:onePixelPng},{name:"tag-b.png",mimeType:"image/png",buffer:onePixelPng},{name:"tag-c.png",mimeType:"image/png",buffer:onePixelPng}]);
  const a=page.locator(".qam-media-tile").filter({hasText:"tag-a.png"}), b=page.locator(".qam-media-tile").filter({hasText:"tag-b.png"}), c=page.locator(".qam-media-tile").filter({hasText:"tag-c.png"});
  await a.locator(".qam-media-tile-select").click(); await page.getByLabel("Tags",{exact:true}).fill("hero, shared"); await page.getByLabel("Tags",{exact:true}).press("Tab");
  await b.locator(".qam-media-tile-select").click(); await page.getByLabel("Tags",{exact:true}).fill("shared, editorial"); await page.getByLabel("Tags",{exact:true}).press("Tab");
  await c.locator(".qam-media-tile-select").click(); await page.getByLabel("Tags",{exact:true}).fill("editorial"); await page.getByLabel("Tags",{exact:true}).press("Tab");
  await page.getByLabel("All tags", { exact: true }).selectOption("shared"); await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await page.locator(".qam-media-tag-manager").getByPlaceholder("New tag name").fill("campaign"); await page.getByRole("button",{name:"Rename tag"}).click();
  await expect(page.getByLabel("All tags", { exact: true })).toHaveValue("campaign"); await expect(page.locator(".qam-media-tile")).toHaveCount(2); await expect(a).toContainText("campaign"); await expect(b).toContainText("campaign");
  await page.getByLabel("All tags", { exact: true }).selectOption("editorial"); await page.getByRole("button",{name:"Remove tag from all images"}).click();
  await expect(page.getByLabel("All tags", { exact: true })).toHaveValue("all"); await page.getByLabel("All tags", { exact: true }).selectOption("campaign"); await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await page.reload(); await page.getByLabel("All tags", { exact: true }).selectOption("all"); await expect(page.locator(".qam-media-tile")).toHaveCount(3); await expect(page.locator(".qam-media-tile").filter({hasText:"tag-c.png"})).not.toContainText("editorial");
});


test("merge backup preserves the active local file, remaps collisions and skips repeated imports", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "local-original.png", mimeType: "image/png", buffer: onePixelPng }
  ]);
  await page.getByLabel("Image alternative text").fill("Local image stays here");
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();

  const backup = {
    schemaVersion: 1,
    savedAt: "2026-12-24T12:00:00.000Z",
    count: 1,
    assets: [{
      id: "media-1",
      name: "imported-campaign.png",
      mimeType: "image/png",
      sizeBytes: 1234,
      lastModified: 1700000000000,
      title: "Imported campaign",
      altText: "A campaign image",
      folder: "Campaign",
      tags: ["launch", "hero"],
      dimensions: { width: 1200, height: 800 }
    }]
  };
  const backupFile = { name: "media-backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) };
  await page.getByRole("button", { name: "Merge backup" }).click();
  await page.locator('input[aria-label="Import workspace backup"]').setInputFiles(backupFile);

  await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await expect(page.locator(".qam-media-tile").filter({ hasText: "local-original.png" })).toContainText("Unsorted");
  await expect(page.locator(".qam-media-tile").filter({ hasText: "Imported campaign" })).toContainText("Campaign");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("Local image stays here");
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Backup metadata merged without removing your current workspace" })).toContainText("Added 1");
  await expect(page.getByRole("status").filter({ hasText: "Backup metadata merged without removing your current workspace" })).toContainText("0 duplicates skipped");

  await page.reload();
  await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await expect(page.locator(".qam-media-tile").filter({ hasText: "local-original.png" })).toBeVisible();
  await expect(page.locator(".qam-media-tile").filter({ hasText: "Imported campaign" })).toContainText("launch · hero");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("Local image stays here");

  await page.getByRole("button", { name: "Merge backup" }).click();
  await page.locator('input[aria-label="Import workspace backup"]').setInputFiles(backupFile);
  await expect(page.locator(".qam-media-tile")).toHaveCount(2);
  await expect(page.getByRole("status").filter({ hasText: "Backup metadata merged without removing your current workspace" })).toContainText("1 duplicates skipped");

  await page.locator("button.qam-media-backup-button").filter({ hasText: "Import workspace backup" }).click();
  await page.locator('input[aria-label="Import workspace backup"]').setInputFiles(backupFile);
  await expect(page.locator(".qam-media-tile")).toHaveCount(1);
  await expect(page.locator(".qam-media-tile")).toContainText("Imported campaign");
  await expect(page.locator(".qam-media-tile")).not.toContainText("local-original.png");
});

test("media library restores original image files from browser storage after reload", async ({ page }) => {
  await page.goto("/en/media-preview");
  const persistenceNotice = "Metadata and original image files are stored in this browser; portable JSON backups contain metadata only.";
  await expect(page.locator(".qam-media-footer").getByText(persistenceNotice)).toBeVisible();
  await page.locator("#qam-media-files").setInputFiles([{ name: "persisted.png", mimeType: "image/png", buffer: onePixelPng }]);
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await page.reload();
  await expect(page.locator(".qam-media-tile")).toContainText("persisted.png");
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect.poll(() => page.locator(".qam-media-image-stage img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await expect(page.locator(".qam-media-footer").getByText(persistenceNotice)).toBeVisible();
});


test("recovers a corrupt local media workspace without silently discarding it", async ({ page }) => {
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem("qamariya-media-corrupt-seeded") !== "1") {
      window.localStorage.setItem("qamariya.media-library.workspace.v1", "{broken-json");
      window.sessionStorage.setItem("qamariya-media-corrupt-seeded", "1");
    }
  });
  await page.goto("/en/media-preview");
  await expect(page.getByRole("button", { name: "Reset the corrupted local workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Reset the corrupted local workspace" }).click();
  await expect(page.getByText("The local workspace has been initialized again.")).toBeVisible();
  await page.locator("#qam-media-files").setInputFiles([{ name: "recovered.png", mimeType: "image/png", buffer: onePixelPng }]);
  await expect(page.locator(".qam-media-tile")).toContainText("recovered.png");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("qamariya.media-library.workspace.v1"))).toContain("recovered.png");
  await page.reload();
  await expect(page.locator(".qam-media-tile")).toContainText("recovered.png");
  await expect(page.getByRole("button", { name: "Reset the corrupted local workspace" })).toHaveCount(0);
});

test("clearing the media queue resets folder, tag and bulk-edit filters", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([{ name: "organized.png", mimeType: "image/png", buffer: onePixelPng }]);
  await page.getByLabel("Folder", { exact: true }).fill("Campaign");
  await page.getByLabel("Tags", { exact: true }).fill("hero");
  await page.getByLabel("Tags", { exact: true }).press("Tab");
  await page.getByLabel("All folders", { exact: true }).selectOption("Campaign");
  await page.getByLabel("All tags", { exact: true }).selectOption("hero");
  await page.getByRole("button", { name: "Remove all" }).click();
  await expect(page.getByLabel("All folders", { exact: true })).toHaveValue("all");
  await expect(page.getByLabel("All tags", { exact: true })).toHaveValue("all");
  await page.locator("#qam-media-files").setInputFiles([{ name: "fresh.png", mimeType: "image/png", buffer: onePixelPng }]);
  await expect(page.locator(".qam-media-tile")).toContainText("fresh.png");
  await expect(page.getByLabel("All folders", { exact: true })).toHaveValue("all");
  await expect(page.getByLabel("All tags", { exact: true })).toHaveValue("all");
});


test("bulk tag application deduplicates case-insensitively and preserves existing tag spelling", async ({ page }) => {
  await page.goto("/en/media-preview");
  await page.locator("#qam-media-files").setInputFiles([
    { name: "tag-one.png", mimeType: "image/png", buffer: onePixelPng },
    { name: "tag-two.png", mimeType: "image/png", buffer: onePixelPng }
  ]);
  const first = page.locator(".qam-media-tile").filter({ hasText: "tag-one.png" });
  const second = page.locator(".qam-media-tile").filter({ hasText: "tag-two.png" });

  await first.locator(".qam-media-tile-select").click();
  await page.getByLabel("Tags", { exact: true }).fill("hero, shared");
  await page.getByLabel("Tags", { exact: true }).press("Tab");
  await second.locator(".qam-media-tile-select").click();
  await page.getByLabel("Tags", { exact: true }).fill("launch");
  await page.getByLabel("Tags", { exact: true }).press("Tab");

  await page.getByLabel("Select tag-one.png").check();
  await page.getByLabel("Select tag-two.png").check();
  await page.getByPlaceholder("Tags to add to selected images").fill("HERO, Launch, NEW, new");
  await page.getByRole("button", { name: "Apply to selected (2)" }).click();

  await expect(first).toContainText("hero · shared · Launch · NEW");
  await expect(second).toContainText("launch · HERO · NEW");
  await page.reload();
  await expect(page.locator(".qam-media-tile").filter({ hasText: "tag-one.png" })).toContainText("hero · shared · Launch · NEW");
  await expect(page.locator(".qam-media-tile").filter({ hasText: "tag-two.png" })).toContainText("launch · HERO · NEW");
});


test("relinks a missing original file from a portable metadata backup without changing its identity or editorial data", async ({ page }) => {
  await page.goto("/en/media-preview");
  const backup = {
    schemaVersion: 1, savedAt: "2026-12-24T12:00:00.000Z", count: 1,
    assets: [{
      id: "portable-media-asset", name: "portable-original.png", mimeType: "image/png",
      sizeBytes: onePixelPng.byteLength, lastModified: 1700000000000,
      title: "Portable campaign hero", altText: "A restored campaign image",
      folder: "Campaign", tags: ["hero", "launch"], dimensions: { width: 1, height: 1 }
    }]
  };
  const backupFile = { name: "portable-backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) };
  await page.locator("button.qam-media-backup-button").filter({ hasText: "Import workspace backup" }).click();
  await page.locator('input[aria-label="Import workspace backup"]').setInputFiles(backupFile);
  await expect(page.locator(".qam-media-tile")).toContainText("portable-original.png");
  await expect(page.locator("button.qam-media-backup-button").filter({ hasText: "Relink original file" })).toBeVisible();
  await page.locator('input[aria-label="Relink original file"]').setInputFiles([{ name: "portable-original.png", mimeType: "image/png", buffer: onePixelPng }]);
  await expect(page.locator(".qam-media-workspace-status")).toContainText("Saved automatically");
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect(page.getByLabel("Internal title")).toHaveValue("Portable campaign hero");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("A restored campaign image");
  await expect(page.locator(".qam-media-tile")).toContainText("Campaign");
  await expect(page.locator(".qam-media-tile")).toContainText("hero · launch");
  await page.reload();
  await expect(page.locator(".qam-media-image-stage img")).toBeVisible();
  await expect(page.getByLabel("Internal title")).toHaveValue("Portable campaign hero");
  await expect(page.getByLabel("Image alternative text")).toHaveValue("A restored campaign image");
  await expect(page.locator('input[aria-label="Relink original file"]')).toHaveCount(0);
  await expect(page.locator("button.qam-media-backup-button").filter({ hasText: "Relink original file" })).toHaveCount(0);
});
