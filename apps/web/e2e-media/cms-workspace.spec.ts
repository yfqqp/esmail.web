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
  await expect(page.locator(".qam-cms-quality-locales")).toContainText("AR");
  await expect(page.locator(".qam-cms-quality-locales")).toContainText("EN");
  await expect(page.locator(".qam-cms-quality-locales")).toContainText("RU");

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
  await page.locator('input[type="file"][accept="application/json,.json"]').setInputFiles(backupPath!);
  await expect(page.locator(".qam-cms-notice")).toContainText("Backup imported and validated.");
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("A locally persisted QAMARIYA title");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reset sample data" }).click();
  await expect(page.locator(".qam-cms-fields label").filter({ hasText: /^Title/ }).locator("input")).toHaveValue("Home");
});
