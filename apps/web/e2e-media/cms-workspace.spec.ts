import { expect, test } from "@playwright/test";

test("CMS workspace autosaves, survives reload, exports, imports and resets", async ({ page }) => {
  await page.goto("/en/cms-preview");
  await expect(page.locator(".qam-cms")).toBeVisible();
  await expect(page.locator(".qam-cms-workspace-status")).toContainText("Workspace saved on this device.");
  await expect(page.locator(".qam-cms-quality")).toContainText("Content quality");
  await expect(page.locator(".qam-cms-quality-queue")).toContainText("Editorial priorities");
  await expect(page.locator(".qam-cms-quality-queue-item").first()).toBeVisible();
  await expect(page.locator(".qam-cms-quality-queue-item").first().locator("button")).toContainText("Open editor");
  await expect(page.locator(".qam-cms-quality-queue-summary")).toContainText("Need attention");
  const queueTitle = await page.locator(".qam-cms-quality-queue-item").first().locator("strong").innerText();
  await page.getByPlaceholder("Search editorial queue…").fill(queueTitle);
  await expect(page.locator(".qam-cms-quality-queue-item")).toHaveCount(1);
  await page.getByPlaceholder("Search editorial queue…").fill("");
  await page.getByRole("button", { name: "Warnings only" }).click();
  await expect(page.getByRole("button", { name: "Warnings only" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "All", exact: true }).click();
  const showMore = page.getByRole("button", { name: /Show more/ });
  if (await showMore.count()) {
    const before = await page.locator(".qam-cms-quality-queue-item").count();
    const nextBatch = Number((await showMore.innerText()).split("·").at(-1)?.trim());
    expect(nextBatch).toBeGreaterThan(0);
    await showMore.click();
    await expect(page.locator(".qam-cms-quality-queue-item")).toHaveCount(before + nextBatch);
  }
  const qualityCsvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await qualityCsvDownload).suggestedFilename()).toBe("qamariya-editorial-quality-queue.csv");
  const duplicateFilter = page.getByRole("button", { name: "Duplicate titles only" });
  await duplicateFilter.click();
  await expect(duplicateFilter).toHaveAttribute("aria-pressed", "true");
  const duplicateRows = page.locator(".qam-cms-quality-queue-item");
  const duplicateRowCount = await duplicateRows.count();
  for (let index = 0; index < duplicateRowCount; index += 1) {
    await expect(duplicateRows.nth(index).locator('[data-issue-code="duplicate_title"]')).toBeVisible();
  }
  await page.getByRole("button", { name: "All", exact: true }).click();
  const auditJsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export audit JSON" }).click();
  expect((await auditJsonDownload).suggestedFilename()).toBe("qamariya-cms-quality-audit.json");
  await expect(page.locator(".qam-cms-quality-queue-locales")).toContainText("AR");
  await expect(page.locator(".qam-cms-quality-queue-locales")).toContainText("EN");
  await expect(page.locator(".qam-cms-quality-queue-locales")).toContainText("RU");

  const title = page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input");
  await title.fill("");
  await expect(page.locator(".qam-cms-quality")).toContainText("A title is required");
  await title.fill("Home");
  await expect(page.locator(".qam-cms-quality")).not.toContainText("A title is required");
  await title.fill("A locally persisted QAMARIYA title");
  await page.getByRole("button", { name: "Save changes locally" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Draft updated locally.");
  await page.getByRole("button", { name: "Save workspace" }).click();
  await expect(page.locator(".qam-cms-workspace-status")).toContainText("Workspace saved on this device.");

  await page.reload();
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("A locally persisted QAMARIYA title");

  await page.reload();
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("A locally persisted QAMARIYA title");

  await page.getByRole("button", { name: "Compare with current" }).click();
  await expect(page.locator(".qam-cms-version-diff")).toContainText("Version comparison");
  await expect(page.locator(".qam-cms-version-diff")).toContainText("Home");
  await expect(page.locator(".qam-cms-version-diff")).toContainText("A locally persisted QAMARIYA title");
  await page.getByRole("button", { name: "Close version comparison" }).click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qamariya-cms-workspace.json");
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();

  await page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input").fill("A temporary title that should be replaced");
  await page.getByRole("button", { name: "Save changes locally" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByLabel("Import backup").setInputFiles(backupPath!);
  await expect(page.locator(".qam-cms-notice")).toContainText("Backup imported and validated.");
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("A locally persisted QAMARIYA title");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reset sample data" }).click();
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("Home");
});

test("CMS content import previews conflicts and invalid rows before adding valid drafts", async ({ page }) => {
  await page.goto("/en/cms-preview");
  const exportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export content JSON" }).click();
  expect((await exportDownload).suggestedFilename()).toBe("qamariya-content-export.json");
  const valid = {
    id: "imported-preview-project", type: "project", slug: "imported-preview-project", status: "published",
    translations: {
      ar: { title: "مشروع مستورد", summary: "ملخص", body: "تفاصيل المشروع المستورد." },
      en: { title: "Imported Preview Project", summary: "An imported project", body: "A valid imported project record." },
      ru: { title: "Импортированный проект", summary: "Краткое описание", body: "Описание импортированного проекта." }
    }, tags: ["import", "robotics"], publishedAt: "2026-12-01T10:00:00.000Z", publishedBy: "old-owner"
  };
  const duplicate = { ...valid, id: "page-home", slug: "another-slug" };
  const invalid = { ...valid, id: "invalid-import-record", slug: "invalid-import-record", translations: { en: { title: "", summary: "", body: "" } } };
  await page.getByLabel("Import content JSON").setInputFiles({
    name: "content-import.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, documents: [valid, duplicate, invalid] }))
  });
  const preview = page.locator(".qam-cms-import-preview");
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("Total records: 3");
  await expect(preview).toContainText("Ready to import: 1");
  await expect(preview).toContainText("Conflicts: 1");
  await expect(preview).toContainText("Invalid records: 1");
  await expect(preview).toContainText("Imported Preview Project");
  await expect(preview).toContainText("An item with this ID already exists.");
  await expect(preview).toContainText("title is required");
  await expect(preview.locator('input[type="checkbox"]:checked')).toHaveCount(1);
  await preview.getByRole("button", { name: "Import valid records" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Selected records added as local drafts.");
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("Imported Preview Project");
  await expect(page.getByRole("button", { name: /Imported Preview Project/ }).locator(".qam-cms-status")).toHaveText("Draft");
  await page.reload();
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("Imported Preview Project");
});
