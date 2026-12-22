import { expect, test } from "@playwright/test";

test("CMS workspace autosaves, survives reload, exports, imports and resets", async ({ page }) => {
  await page.goto("/en/cms-preview");
  await expect(page.locator(".qam-cms")).toBeVisible();
  await expect(page.locator(".qam-cms-workspace-status")).toContainText("Workspace saved on this device.");

  const title = page.getByLabel("Title", { exact: true });
  await title.fill("A locally persisted QAMARIYA title");
  await page.getByRole("button", { name: "Save changes locally" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Draft updated locally.");
  await page.getByRole("button", { name: "Save workspace" }).click();
  await expect(page.locator(".qam-cms-workspace-status")).toContainText("Workspace saved on this device.");

  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("A locally persisted QAMARIYA title");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qamariya-cms-workspace.json");
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();

  await page.getByLabel("Title", { exact: true }).fill("A temporary title that should be replaced");
  await page.getByRole("button", { name: "Save changes locally" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator('input[type="file"][accept="application/json,.json"]').setInputFiles(backupPath!);
  await expect(page.locator(".qam-cms-notice")).toContainText("Backup imported and validated.");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("A locally persisted QAMARIYA title");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reset sample data" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Home");
});
