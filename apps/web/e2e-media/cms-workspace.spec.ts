import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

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
  const qualityCsv = await qualityCsvDownload;
  expect(qualityCsv.suggestedFilename()).toBe("qamariya-editorial-quality-queue.csv");
  const qualityCsvPath = await qualityCsv.path();
  expect(qualityCsvPath).toBeTruthy();
  const qualityCsvText = await readFile(qualityCsvPath!, "utf8");
  expect(qualityCsvText.startsWith("\uFEFF")).toBe(true);
  expect(qualityCsvText).toContain('"documentId"');
  expect(qualityCsvText).toContain('"title"');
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
  const auditJson = await auditJsonDownload;
  expect(auditJson.suggestedFilename()).toBe("qamariya-cms-quality-audit.json");
  const auditJsonPath = await auditJson.path();
  expect(auditJsonPath).toBeTruthy();
  const auditReport = JSON.parse(await readFile(auditJsonPath!, "utf8"));
  expect(auditReport.schemaVersion).toBe(1);
  expect(Array.isArray(auditReport.items)).toBe(true);
  expect(auditReport.items.length).toBeGreaterThan(0);
  const localeQualityCards = page.locator(".qam-cms-quality-locales").last();
  await expect(localeQualityCards).toContainText("AR");
  await expect(localeQualityCards).toContainText("EN");
  await expect(localeQualityCards).toContainText("RU");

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
  const contentDownload = await exportDownload;
  expect(contentDownload.suggestedFilename()).toBe("qamariya-content-export.json");
  const contentPath = await contentDownload.path();
  expect(contentPath).toBeTruthy();
  const contentExport = JSON.parse(await readFile(contentPath!, "utf8"));
  expect(contentExport.schemaVersion).toBe(1);
  expect(Array.isArray(contentExport.documents)).toBe(true);
  expect(contentExport.documents.length).toBeGreaterThan(0);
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


test("CMS backup merge preserves the selected workspace and persists only new drafts", async ({ page }) => {
  await page.goto("/en/cms-preview");
  await expect(page.locator(".qam-cms")).toBeVisible();

  const title = page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input");
  const selectedTitle = await title.inputValue();
  const exportPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const download = await exportPromise;
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();

  const backup = JSON.parse(await readFile(downloadPath!, "utf8")) as {
    workspace: {
      documents: Array<Record<string, unknown> & { id: string; slug: string; translations: Record<string, Record<string, unknown>> }>;
      versionHistory: Record<string, unknown[]>;
      selectedId: string | null;
    };
  };
  const source = backup.workspace.documents[0];
  const imported = structuredClone(source);
  imported.id = "e2e-merged-backup-record";
  imported.slug = "e2e-merged-backup-record";
  imported.status = "published";
  imported.publishedAt = "2026-12-01T10:00:00.000Z";
  imported.publishedBy = "previous-owner";
  imported.translations = {
    ar: { title: "سجل مدمج من النسخة", summary: "ملخص", body: "محتوى عربي صالح." },
    en: { title: "Merged Backup Record", summary: "Imported from a backup", body: "This record was restored without replacing the current workspace." },
    ru: { title: "Запись из резервной копии", summary: "Краткое описание", body: "Запись импортирована из резервной копии." }
  };
  backup.workspace.documents.push(imported);
  backup.workspace.versionHistory[imported.id] = [];

  page.once("dialog", dialog => dialog.accept());
  await page.getByLabel("Merge backup").setInputFiles({
    name: "qamariya-merge-test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  });

  await expect(page.locator(".qam-cms-notice")).toContainText("Merge complete. Records added: 1");
  await expect(title).toHaveValue(selectedTitle);

  const search = page.getByPlaceholder("Search titles, copy or tags…");
  await search.fill("Merged Backup Record");
  const mergedRow = page.getByRole("button", { name: /Merged Backup Record/ });
  await expect(mergedRow).toBeVisible();
  await expect(mergedRow.locator(".qam-cms-status")).toHaveText("Draft");

  await page.reload();
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue(selectedTitle);
  await page.getByPlaceholder("Search titles, copy or tags…").fill("Merged Backup Record");
  const restoredRow = page.getByRole("button", { name: /Merged Backup Record/ });
  await expect(restoredRow).toBeVisible();
  await expect(restoredRow.locator(".qam-cms-status")).toHaveText("Draft");
});

test("CMS workspace detects cross-tab edits and requires an explicit conflict resolution", async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto("/en/cms-preview");
  await expect(first.locator(".qam-cms-workspace-status")).toContainText("Workspace saved on this device.");
  const firstTitle = first.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input");
  await firstTitle.fill("First tab protected version");
  await first.getByRole("button", { name: "Save changes locally" }).click();
  await first.getByRole("button", { name: "Save workspace" }).click();

  await second.goto("/en/cms-preview");
  const secondTitle = second.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input");
  await secondTitle.fill("Second tab competing version");
  await second.getByRole("button", { name: "Save changes locally" }).click();
  await second.getByRole("button", { name: "Save workspace" }).click();

  const conflict = first.locator(".qam-cms-workspace-conflict");
  await expect(conflict).toBeVisible();
  await expect(conflict).toContainText("This workspace changed in another tab.");
  await expect(first.locator(".qam-cms-workspace-status")).toContainText("Local workspace could not be saved.");

  first.once("dialog", dialog => dialog.accept());
  await conflict.getByRole("button", { name: "Replace it with my version" }).click();
  await expect(first.locator(".qam-cms-workspace-status")).toContainText("Workspace saved on this device.");
  await second.reload();
  await expect(second.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("First tab protected version");

  await secondTitle.fill("Latest external version");
  await second.getByRole("button", { name: "Save changes locally" }).click();
  await second.getByRole("button", { name: "Save workspace" }).click();
  await expect(conflict).toBeVisible();
  await conflict.getByRole("button", { name: "Load the other tab version" }).click();
  await expect(first.locator(".qam-cms-workspace-conflict")).toHaveCount(0);
  await expect(first.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("Latest external version");
  await context.close();
});
