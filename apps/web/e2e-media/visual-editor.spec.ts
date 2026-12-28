import { expect, test } from "@playwright/test";

const draftKey = "qamariya:visual-editor:home:v1";

test("edits localized page content and supports undo and redo in the live preview", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await expect(page.getByText("محرر قمرية المرئي", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();

  await page.getByLabel("المحتوى").fill("عنوان قمرية الجديد");
  await expect(page.getByRole("heading", { name: "عنوان قمرية الجديد" })).toBeVisible();

  await page.getByRole("button", { name: "تراجع" }).click();
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();

  await page.getByRole("button", { name: "إعادة", exact: true }).click();
  await expect(page.getByRole("heading", { name: "عنوان قمرية الجديد" })).toBeVisible();
});

test("autosaves a local draft and restores it after a browser reload", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await page.waitForFunction(() => window.localStorage.getItem("qamariya:visual-editor:workspace:v1") !== null, undefined, { timeout: 15000 });
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();
  await page.getByLabel("المحتوى").fill("مسودة محفوظة تلقائياً");
  await expect(page.getByRole("heading", { name: "مسودة محفوظة تلقائياً" })).toBeVisible();
  await page.waitForFunction((key) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    try {
      const envelope = JSON.parse(raw);
      const containsText = (nodes: unknown): boolean => {
        if (!Array.isArray(nodes)) return false;
        return nodes.some((node: unknown): boolean => {
          if (typeof node !== "object" || node === null) return false;
          const item = node as { content?: { ar?: unknown }; children?: unknown };
          return item.content?.ar === "مسودة محفوظة تلقائياً" || containsText(item.children);
        });
      };
      return envelope?.schemaVersion === 1 && containsText(envelope?.document?.nodes);
    } catch {
      return false;
    }
  }, draftKey, { timeout: 15000 });

  await page.reload();
  await expect(page.getByText("تمت استعادة المسودة المحلية السابقة.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "مسودة محفوظة تلقائياً" })).toBeVisible();
});

test("flushes the latest recovery draft immediately on pagehide before the debounce expires", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();
  await page.getByLabel("المحتوى").fill("حفظ فوري عند إغلاق الصفحة");
  await expect(page.getByRole("heading", { name: "حفظ فوري عند إغلاق الصفحة" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  const stored = await page.evaluate((key) => window.localStorage.getItem(key), draftKey);
  expect(stored).not.toBeNull();
  expect(stored).toContain("حفظ فوري عند إغلاق الصفحة");
  await page.reload();
  await expect(page.getByRole("heading", { name: "حفظ فوري عند إغلاق الصفحة" })).toBeVisible();
});

test("exports a valid page document and imports a validated JSON document", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير JSON" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^qamariya-home-v\d+\.json$/);

  const imported = {
    id: "imported-page", slug: "imported-page", status: "draft", version: 1,
    nodes: [{ id: "imported-heading", type: "heading", props: { level: 1 }, content: { ar: "صفحة مستوردة", en: "Imported page", ru: "Импортированная страница" } }]
  };
  await page.getByLabel("استيراد JSON").setInputFiles({
    name: "imported-page.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(imported))
  });
  await expect(page.getByText("تم استيراد الصفحة والتحقق منها.")).toBeVisible();
  const pagePicker = page.getByRole("combobox", { name: "الصفحة", exact: true });
  await expect(pagePicker.locator("option")).toHaveCount(2);
  await expect(pagePicker.locator("option:checked")).toHaveText("/imported-page");
  await expect(page.getByRole("heading", { name: "صفحة مستوردة" })).toBeVisible();

  const updatedImport = {
    ...imported,
    version: 2,
    nodes: [{ id: "imported-heading", type: "heading", props: { level: 1 }, content: { ar: "صفحة مستوردة محدّثة", en: "Updated imported page", ru: "Обновлённая импортированная страница" } }]
  };
  await page.getByLabel("استيراد JSON").setInputFiles({
    name: "updated-import.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(updatedImport))
  });
  await expect(page.getByRole("heading", { name: "صفحة مستوردة محدّثة" })).toBeVisible();

  await pagePicker.selectOption("home");
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();
  const conflictingImport = {
    ...updatedImport,
    nodes: [{ id: "imported-heading", type: "heading", props: { level: 1 }, content: { ar: "استبدال غير مسموح", en: "Unexpected replacement", ru: "Недопустимая замена" } }]
  };
  await page.getByLabel("استيراد JSON").setInputFiles({
    name: "duplicate-slug-import.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(conflictingImport))
  });
  await expect(page.getByText("توجد صفحة بهذا المعرّف بالفعل؛ غيّر معرّف الملف قبل استيراده.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();

  await pagePicker.selectOption("imported-page");
  await expect(page.getByRole("heading", { name: "صفحة مستوردة محدّثة" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "الصفحة", exact: true }).locator("option")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "صفحة مستوردة محدّثة" })).toBeVisible();
});

test("rejects unsafe imported markup and keeps the existing page intact", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  const invalid = {
    id: "unsafe-page", slug: "unsafe-page", status: "draft", version: 1,
    nodes: [{ id: "unsafe-link", type: "button", props: { href: "javascript:alert(1)", label: "فتح", variant: "primary" } }]
  };
  await page.getByLabel("استيراد JSON").setInputFiles({
    name: "unsafe-page.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(invalid))
  });
  await expect(page.getByText("Imported page document failed validation.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();
});

test("manages multiple local pages and restores each page independently", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await page.getByLabel("معرّف الصفحة").fill("about");
  await page.getByRole("button", { name: "إنشاء", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "الصفحة", exact: true }).locator("option:checked")).toHaveText("/about");
  await page.getByLabel("المحتوى").fill("محتوى صفحة عنّي");
  await expect(page.getByRole("heading", { name: "محتوى صفحة عنّي" })).toBeVisible();

  await page.getByRole("combobox", { name: "الصفحة", exact: true }).selectOption("home");
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();
  await page.getByRole("combobox", { name: "الصفحة", exact: true }).selectOption("about");
  await expect(page.getByRole("heading", { name: "محتوى صفحة عنّي" })).toBeVisible();

  await page.reload();
  await page.getByRole("combobox", { name: "الصفحة", exact: true }).selectOption("about");
  await expect(page.getByRole("heading", { name: "محتوى صفحة عنّي" })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "حذف الصفحة" }).click();
  await expect(page.getByRole("combobox", { name: "الصفحة", exact: true }).locator("option")).toHaveCount(1);
  await expect(page.getByRole("combobox", { name: "الصفحة", exact: true }).locator("option")).toHaveText("/home");
});

test("localizes editor status, component tree and inspector controls in all supported languages", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await expect(page.getByText("وضع الاستعادة المحلي", { exact: true })).toBeVisible({ timeout: 15000 });
  const arabicHeadingNode = page.getByRole("button", { name: "عنوان hero-heading", exact: true });
  await expect(arabicHeadingNode).toBeVisible();
  await arabicHeadingNode.click();
  const arabicHeadingLevel = page.getByLabel("مستوى العنوان");
  await expect(arabicHeadingLevel).toBeVisible();
  await arabicHeadingLevel.selectOption("2");
  await expect(page.locator('[data-editor-node="hero-heading"]')).toHaveJSProperty("tagName", "H2");
  await expect(page.getByRole("button", { name: "نقل لأعلى" })).toBeVisible();

  await page.getByLabel("لغة المعاينة").selectOption("en");
  await expect(page.getByText("Local recovery mode", { exact: true })).toBeVisible();
  const englishHeadingNode = page.getByRole("button", { name: "Heading hero-heading", exact: true });
  await expect(englishHeadingNode).toBeVisible();
  await englishHeadingNode.click();
  await expect(page.getByLabel("Heading level")).toBeVisible();
  await expect(page.getByRole("button", { name: "Move up" })).toBeVisible();

  await page.getByLabel("Preview language").selectOption("ru");
  await expect(page.getByText("Локальное восстановление", { exact: true })).toBeVisible();
  const russianHeadingNode = page.getByRole("button", { name: "Заголовок hero-heading", exact: true });
  await expect(russianHeadingNode).toBeVisible();
  await russianHeadingNode.click();
  await expect(page.getByLabel("Уровень заголовка")).toBeVisible();
  await expect(page.getByRole("button", { name: "Переместить вверх" })).toBeVisible();
});

test("creates manual page revisions, restores a selected snapshot and preserves the timeline", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await page.getByLabel("المحتوى").fill("الإصدار الأول المحفوظ");
  await expect(page.getByRole("heading", { name: "الإصدار الأول المحفوظ" })).toBeVisible();
  await page.getByRole("button", { name: "حفظ المسودة" }).click();
  await expect.poll(() => page.evaluate(() => { const raw=window.localStorage.getItem("qamariya:visual-editor:revisions:v1:home"); return raw?JSON.parse(raw).revisions.length:0; })).toBe(1);

  await page.getByLabel("المحتوى").fill("الإصدار الثاني المحفوظ");
  await expect(page.getByRole("heading", { name: "الإصدار الثاني المحفوظ" })).toBeVisible();
  await page.getByRole("button", { name: "حفظ المسودة" }).click();
  await expect.poll(() => page.evaluate(() => { const raw=window.localStorage.getItem("qamariya:visual-editor:revisions:v1:home"); return raw?JSON.parse(raw).revisions.length:0; })).toBe(2);

  const picker=page.getByRole("combobox",{name:"الإصدارات"});
  await expect(picker.locator("option")).toHaveCount(3);
  const older=await picker.locator("option").nth(2).getAttribute("value");
  expect(older).toBeTruthy();
  await picker.selectOption(older!);
  await page.getByRole("button",{name:"استعادة الإصدار"}).click();
  await expect(page.getByRole("heading",{name:"الإصدار الأول المحفوظ"})).toBeVisible();
  await expect(page.getByText("تمت استعادة الإصدار المحدد.",{exact:true})).toBeVisible();
  await expect.poll(() => page.evaluate(() => { const raw=window.localStorage.getItem("qamariya:visual-editor:revisions:v1:home"); return raw?JSON.parse(raw).revisions.length:0; })).toBe(2);

  await page.reload();
  await expect(page.getByRole("heading",{name:"الإصدار الأول المحفوظ"})).toBeVisible();
  await expect(page.getByRole("combobox",{name:"الإصدارات"}).locator("option")).toHaveCount(3);
});

test("exports and atomically restores every page in a complete workspace backup", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await page.getByLabel("معرّف الصفحة").fill("about");
  await page.getByRole("button", { name: "إنشاء", exact: true }).click();
  await page.getByLabel("المحتوى").fill("نسخة صفحة عنّي");
  await expect(page.getByRole("heading", { name: "نسخة صفحة عنّي" })).toBeVisible();
  // The inactive home page must be durably saved before a complete workspace export.
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("qamariya:visual-editor:home:v1"))).not.toBeNull();

  const backupDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير نسخة كاملة" }).click();
  await expect(page.locator("main.qam-editor > p.qam-editor-notice")).toHaveText("تم تصدير نسخة مساحة العمل بكل صفحاتها.");
  const backup = await backupDownload;
  expect(backup.suggestedFilename()).toBe("qamariya-editor-workspace-backup.json");
  const backupPath = await backup.path();
  expect(backupPath).toBeTruthy();

  await page.getByLabel("المحتوى").fill("تعديل يجب التراجع عنه");
  await expect(page.getByRole("heading", { name: "تعديل يجب التراجع عنه" })).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByLabel("ملف نسخة مساحة العمل").setInputFiles(backupPath!);
  await expect(page.getByText("تمت استعادة مساحة العمل وكل صفحاتها.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "نسخة صفحة عنّي" })).toBeVisible();

  await page.getByRole("combobox", { name: "الصفحة", exact: true }).selectOption("home");
  await expect(page.getByRole("heading", { name: "أفكار تتحوّل إلى أعمال لها معنى." })).toBeVisible();
  await page.getByRole("combobox", { name: "الصفحة", exact: true }).selectOption("about");
  await expect(page.getByRole("heading", { name: "نسخة صفحة عنّي" })).toBeVisible();
});


test("visual editor protects local drafts from cross-tab overwrites and offers explicit resolution", async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto("/ar/editor-preview");
  const firstTitle = first.getByLabel("المحتوى");
  await firstTitle.fill("نسخة التبويب الأول المحمية");
  await expect(first.getByRole("heading", { name: "نسخة التبويب الأول المحمية" })).toBeVisible();
  // Let the first tab's debounced autosave finish before opening the second tab.
  // Otherwise its still-pending write can legitimately conflict with the second tab mid-edit.
  await expect(first.locator(".qam-editor-save-status")).toHaveText("حُفظت على هذا الجهاز", { timeout: 10000 });
  await first.getByRole("button", { name: "حفظ المسودة" }).click();

  await second.goto("/ar/editor-preview");
  await expect(second.getByRole("heading", { name: "نسخة التبويب الأول المحمية" })).toBeVisible();
  const secondTitle = second.getByLabel("المحتوى");
  await secondTitle.fill("نسخة التبويب الثاني المتعارضة");
  await expect(second.getByRole("heading", { name: "نسخة التبويب الثاني المتعارضة" })).toBeVisible();
  await second.getByRole("button", { name: "حفظ المسودة" }).click();

  const conflict = first.locator(".qam-editor-conflict");
  await expect(conflict).toBeVisible();
  await expect(conflict).toContainText("تم تعديل مسودة هذه الصفحة في تبويب آخر");
  await expect(first.getByRole("button", { name: "حفظ المسودة" })).toBeDisabled();
  first.once("dialog", dialog => dialog.accept());
  await first.getByRole("button", { name: "الاحتفاظ بنسختي واستبدال الأخرى" }).click();
  await expect(conflict).toHaveCount(0);
  const secondConflict = second.locator(".qam-editor-conflict");
  await expect(secondConflict).toBeVisible();
  await secondConflict.getByRole("button", { name: "تحميل نسخة التبويب الآخر" }).click();
  await expect(secondConflict).toHaveCount(0);
  await expect(second.getByRole("heading", { name: "نسخة التبويب الأول المحمية" })).toBeVisible();
  await expect(second.getByLabel("المحتوى")).toHaveValue("نسخة التبويب الأول المحمية");

  await secondTitle.fill("نسخة خارجية أحدث");
  await expect(second.getByRole("heading", { name: "نسخة خارجية أحدث" })).toBeVisible();
  await second.getByRole("button", { name: "حفظ المسودة" }).click();
  await expect(conflict).toBeVisible();
  await expect(conflict).toContainText("تم تعديل مسودة هذه الصفحة في تبويب آخر");
  await conflict.getByRole("button", { name: "تحميل نسخة التبويب الآخر" }).click();
  await expect(conflict).toHaveCount(0);
  await expect(first.getByRole("heading", { name: "نسخة خارجية أحدث" })).toBeVisible();
  await context.close();
});


test("localizes every inspector option in Arabic, English and Russian without changing stored values", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  const treeNode = (id: string) => page.locator(".qam-editor-tree button").filter({ hasText: id });
  const optionTexts = async (label: string) => page.getByLabel(label).locator("option").allTextContents();

  await treeNode("hero-section").click();
  expect(await optionTexts("النمط")).toEqual(["فاتح", "داكن", "مميّز"]);
  expect(await optionTexts("العرض")).toEqual(["واسع", "كامل", "ضيّق"]);
  await treeNode("hero-container").click();
  expect(await optionTexts("المسافة")).toEqual(["صغير", "متوسط", "كبير"]);
  await treeNode("hero-heading").click();
  expect(await optionTexts("محاذاة النص")).toEqual(["بداية", "وسط", "نهاية"]);
  await treeNode("hero-cta").click();
  expect(await optionTexts("شكل الزر")).toEqual(["أساسي", "ثانوي", "محدّد"]);

  await page.getByRole("button", { name: "+ صورة" }).click();
  await page.locator(".qam-editor-tree button").last().click();
  expect(await optionTexts("ملاءمة الصورة")).toEqual(["تغطية", "احتواء"]);
  expect(await optionTexts("نسبة الصورة")).toEqual(["تلقائي", "16:9", "4:3", "1:1"]);
  await page.getByRole("button", { name: "+ مسافة" }).click();
  await page.locator(".qam-editor-tree button").last().click();
  expect(await optionTexts("الحجم")).toEqual(["صغير", "متوسط", "كبير"]);

  await page.getByLabel("لغة المعاينة").selectOption("en");
  await treeNode("hero-section").click();
  expect(await optionTexts("Tone")).toEqual(["Light", "Dark", "Accent"]);
  expect(await optionTexts("Width")).toEqual(["Wide", "Full", "Narrow"]);
  await treeNode("hero-heading").click();
  expect(await optionTexts("Text alignment")).toEqual(["Start", "Center", "End"]);
  await treeNode("hero-cta").click();
  expect(await optionTexts("Button style")).toEqual(["Primary", "Secondary", "Outline"]);

  await page.getByLabel("Preview language").selectOption("ru");
  await treeNode("hero-section").click();
  expect(await optionTexts("Стиль")).toEqual(["Светлый", "Тёмный", "Акцент"]);
  expect(await optionTexts("Ширина")).toEqual(["Широкий", "Полный", "Узкий"]);
  await treeNode("hero-heading").click();
  expect(await optionTexts("Выравнивание")).toEqual(["Начало", "Центр", "Конец"]);
  await treeNode("hero-cta").click();
  expect(await optionTexts("Стиль кнопки")).toEqual(["Основная", "Вторичная", "Контурная"]);
  await page.getByLabel("Язык предпросмотра").selectOption("en");
  await treeNode("hero-section").click();
  await expect(page.getByLabel("Tone")).toBeVisible();
});


test("refuses page import while a cross-tab draft conflict is unresolved", async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto("/ar/editor-preview");
  await first.getByLabel("المحتوى").fill("مسودة التبويب الأساسي");
  await expect(first.getByRole("heading", { name: "مسودة التبويب الأساسي" })).toBeVisible();
  await expect(first.locator(".qam-editor-save-status")).toHaveText("حُفظت على هذا الجهاز", { timeout: 10000 });

  await second.goto("/ar/editor-preview");
  await second.getByLabel("المحتوى").fill("مسودة التبويب المنافس");
  await expect(second.getByRole("heading", { name: "مسودة التبويب المنافس" })).toBeVisible();
  await second.getByRole("button", { name: "حفظ المسودة" }).click();
  const conflict = first.locator(".qam-editor-conflict");
  await expect(conflict).toBeVisible();

  const imported = {
    id: "imported-page", slug: "imported-page", status: "draft", version: 1,
    nodes: [{ id: "imported-heading", type: "heading", props: { level: 1 }, content: { ar: "استيراد لا يجب أن يتجاوز التعارض", en: "Import must not bypass conflict", ru: "Импорт не должен обходить конфликт" } }]
  };
  await first.getByLabel("استيراد JSON").setInputFiles({
    name: "conflict-import.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(imported))
  });
  await expect(first.getByText("حل تعارض التبويبات قبل متابعة الحفظ أو تغيير الصفحات.")).toBeVisible();
  await expect(conflict).toBeVisible();
  await expect(first.getByRole("heading", { name: "مسودة التبويب الأساسي" })).toBeVisible();
  await context.close();
});


test("recovers a remote version conflict without losing the local snapshot", async ({ page }) => {
  const remoteV5 = {
    id: "remote-home", slug: "home", status: "draft", version: 5,
    nodes: [{ id: "remote-heading", type: "heading", props: { level: 1 }, content: { ar: "نسخة الخادم القديمة", en: "Older server version", ru: "Старая версия сервера" } }],
    updatedAt: "2026-12-24T10:00:00.000Z", updatedBy: "editor"
  };
  const remoteV6 = {
    ...remoteV5,
    version: 6,
    nodes: [{ id: "remote-heading", type: "heading", props: { level: 1 }, content: { ar: "نسخة الخادم الأحدث", en: "Latest server version", ru: "Последняя версия сервера" } }],
    updatedAt: "2026-12-24T10:05:00.000Z"
  };
  await page.route("**/api/editor**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.searchParams.has("id")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: remoteV6 }) });
      return;
    }
    if (request.method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { items: [remoteV5], total: 1, nextCursor: null } }) });
      return;
    }
    if (request.method() === "PUT") {
      await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: { code: "EDITOR_VERSION_CONFLICT", message: "The server page changed.", actualVersion: 6 } }) });
      return;
    }
    await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "UNEXPECTED_REQUEST", message: "Unexpected editor request." } }) });
  });

  await page.goto("/ar/editor-preview");
  await expect(page.getByRole("heading", { name: "نسخة الخادم القديمة" })).toBeVisible();
  const loadServer = page.getByRole("button", { name: "تحميل نسخة الخادم" });
  await expect(loadServer).toBeVisible({ timeout: 20000 });
  await loadServer.click();

  await expect(page.getByRole("heading", { name: "نسخة الخادم الأحدث" })).toBeVisible();
  await expect(page.locator(".qam-editor-remote-status")).toHaveText("تمت المزامنة مع الخادم");
  const preserved = await page.evaluate(() => {
    const raw = window.localStorage.getItem("qamariya:visual-editor:revisions:v1:home");
    return raw ? JSON.parse(raw).revisions.map((revision: { document: { nodes: { content?: { ar?: string } }[] } }) => revision.document.nodes[0]?.content?.ar) : [];
  });
  expect(preserved).toContain("نسخة الخادم القديمة");
});


test("duplicates a page with an independent editable draft and safely deletes the copy", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await page.getByLabel("المحتوى").fill("المحتوى الأصلي قبل النسخ");
  await expect(page.getByRole("heading", { name: "المحتوى الأصلي قبل النسخ" })).toBeVisible();

  await page.getByRole("button", { name: "نسخ الصفحة" }).click();
  const picker = page.getByRole("combobox", { name: "الصفحة", exact: true });
  await expect(picker.locator("option:checked")).toHaveText("/home-copy");
  await expect(page.getByRole("heading", { name: "المحتوى الأصلي قبل النسخ" })).toBeVisible();

  await page.getByLabel("المحتوى").fill("محتوى مستقل للنسخة");
  await expect(page.getByRole("heading", { name: "محتوى مستقل للنسخة" })).toBeVisible();
  await picker.selectOption("home");
  await expect(page.getByRole("heading", { name: "المحتوى الأصلي قبل النسخ" })).toBeVisible();
  await picker.selectOption("home-copy");
  await expect(page.getByRole("heading", { name: "محتوى مستقل للنسخة" })).toBeVisible();

  await page.reload();
  await picker.selectOption("home-copy");
  await expect(page.getByRole("heading", { name: "محتوى مستقل للنسخة" })).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "حذف الصفحة" }).click();
  await expect(picker.locator("option")).toHaveCount(1);
  await expect(picker.locator("option")).toHaveText("/home");
  await expect(page.getByRole("heading", { name: "المحتوى الأصلي قبل النسخ" })).toBeVisible();
});

test("renames the active page and migrates its draft and version history", async ({ page }) => {
  await page.goto("/ar/editor-preview");
  await page.getByLabel("المحتوى").fill("محتوى قبل إعادة التسمية");
  await page.getByRole("button", { name: "حفظ المسودة" }).click();
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem("qamariya:visual-editor:revisions:v1:home");
    return raw ? JSON.parse(raw).revisions.length : 0;
  })).toBeGreaterThan(0);
  await page.getByLabel("معرّف الصفحة").fill("profile");
  await page.getByRole("button", { name: "إعادة تسمية" }).click();
  await expect(page.getByRole("combobox", { name: "الصفحة", exact: true }).locator("option:checked")).toHaveText("/profile");
  await expect(page.getByRole("heading", { name: "محتوى قبل إعادة التسمية" })).toBeVisible();
  const migrated = await page.evaluate(() => ({
    oldDraft: localStorage.getItem("qamariya:visual-editor:home:v1"),
    newDraft: localStorage.getItem("qamariya:visual-editor:profile:v1"),
    oldHistory: localStorage.getItem("qamariya:visual-editor:revisions:v1:home"),
    newHistory: localStorage.getItem("qamariya:visual-editor:revisions:v1:profile"),
    workspace: JSON.parse(localStorage.getItem("qamariya:visual-editor:workspace:v1") || "null")
  }));
  expect(migrated.oldDraft).toBeNull();
  expect(migrated.oldHistory).toBeNull();
  expect(migrated.newDraft).toContain("محتوى قبل إعادة التسمية");
  expect(migrated.newHistory).not.toBeNull();
  expect(migrated.workspace.slugs).toContain("profile");
  expect(migrated.workspace.slugs).not.toContain("home");
  await page.reload();
  await expect(page.getByRole("heading", { name: "محتوى قبل إعادة التسمية" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "الصفحة", exact: true }).locator("option:checked")).toHaveText("/profile");
});
