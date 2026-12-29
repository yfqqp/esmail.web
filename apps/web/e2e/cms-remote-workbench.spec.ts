import { expect, test, type Page, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";

type DocumentRecord = {
  id: string;
  type: "page" | "project" | "experience" | "achievement" | "article";
  slug: string;
  status: "draft" | "review" | "published" | "archived";
  version: number;
  translations: Record<string, Record<string, string>>;
  tags: string[];
  coverImage?: { url: string; alt: string; width?: number; height?: number; mimeType?: string };
  updatedAt: string;
  updatedBy: string;
  publishedAt?: string;
  publishedBy?: string;
};

function seedDocument(): DocumentRecord {
  return {
    id: "remote-seed",
    type: "article",
    slug: "remote-seed",
    status: "draft",
    version: 1,
    translations: {
      ar: { title: "مقال من الخادم", summary: "ملخص عربي مفصل يشرح فكرة المقال وسياقه للقارئ بشكل واضح.", body: "هذا نص عربي تجريبي طويل يشرح فكرة المقال ويقدم سياقاً ومعلومات مفيدة للقارئ مع تفاصيل إضافية لاختبار واجهة الإدارة المتصلة.", seoTitle: "مقال إدارة المحتوى البعيد في قمرية", seoDescription: "مقال متعدد اللغات يشرح المحتوى وسياقه وبيانات النشر بطريقة واضحة ومفيدة للقارئ." },
      en: { title: "Remote CMS article", summary: "A detailed server-backed summary that gives readers useful context.", body: "A server-backed body used to verify the remote editorial workflow, including the publishing lifecycle, metadata editing, and quality checks.", seoTitle: "Remote CMS editorial workflow", seoDescription: "A complete multilingual CMS article with useful context, clear publishing metadata, and accessible content." },
      ru: { title: "Статья CMS", summary: "Подробное описание статьи с полезным контекстом для читателя.", body: "Текст статьи для проверки удалённого редакционного процесса, публикации, метаданных и контроля качества содержимого.", seoTitle: "Удалённый редакционный процесс CMS", seoDescription: "Полноценная многоязычная статья с контекстом, метаданными публикации и доступным содержимым." }
    },
    tags: ["cms", "remote"],
    updatedAt: "2026-12-24T10:00:00.000Z",
    updatedBy: "seed-editor"
  };
}

async function installRemoteApi(page: Page, additionalDocuments: DocumentRecord[] = []) {
  const documents = new Map<string, DocumentRecord>();
  const versions = new Map<string, Array<Record<string, unknown>>>();
  for (const document of [seedDocument(), ...additionalDocuments]) {
    const seeded = structuredClone(document);
    documents.set(seeded.id, seeded);
    // A pre-existing server document already has an initial immutable version.
    // Seed that snapshot without inventing a creation audit event during test setup.
    versions.set(seeded.id, [{
      id: seeded.id + "-v" + seeded.version,
      resourceId: seeded.id,
      version: seeded.version,
      snapshot: structuredClone(seeded),
      createdAt: seeded.updatedAt,
      createdBy: seeded.updatedBy
    }]);
  }
  const audit = new Map<string, Array<Record<string, unknown>>>();
  let denyNextMutation = false;
  let conflictNextSave = false;
  let nextId = 1;

  const copy = <T,>(value: T): T => structuredClone(value);
  const record = (document: DocumentRecord, action: string, previousVersion: number | null, requestId: string) => {
    const history = versions.get(document.id) ?? [];
    history.unshift({
      id: document.id + "-v" + document.version,
      resourceId: document.id,
      version: document.version,
      snapshot: copy(document),
      createdAt: document.updatedAt,
      createdBy: document.updatedBy
    });
    versions.set(document.id, history);
    const events = audit.get(document.id) ?? [];
    events.unshift({
      id: document.id + "-a" + document.version,
      actorId: document.updatedBy,
      action,
      resourceType: "content",
      resourceId: document.id,
      previousVersion,
      nextVersion: document.version,
      occurredAt: document.updatedAt,
      requestId,
      metadata: { source: "playwright-api-mock" }
    });
    audit.set(document.id, events);
  };
  const respond = async (route: Route, status: number, body: unknown) => route.fulfill({
    status,
    contentType: "application/json",
    headers: { "x-request-id": route.request().headers()["x-request-id"] ?? "playwright-request-0001" },
    body: JSON.stringify(body)
  });

  await page.route("**/api/cms**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const mode = url.searchParams.get("mode");
    const id = url.searchParams.get("id") ?? "";
    const requestId = request.headers()["x-request-id"] ?? "playwright-request-0001";
    if (request.method() === "GET") {
      if (mode === "document") return respond(route, 200, { data: copy(documents.get(id) ?? null) });
      if (mode === "versions") return respond(route, 200, { data: copy(versions.get(id) ?? []) });
      if (mode === "audit") return respond(route, 200, { data: copy(audit.get(id) ?? []) });
      let items = [...documents.values()];
      const status = url.searchParams.get("status");
      const type = url.searchParams.get("type");
      const locale = url.searchParams.get("locale");
      const search = (url.searchParams.get("search") ?? "").toLocaleLowerCase();
      if (status) items = items.filter(item => item.status === status);
      if (type) items = items.filter(item => item.type === type);
      if (locale) items = items.filter(item => Boolean(item.translations[locale]));
      if (search) items = items.filter(item => JSON.stringify(item).toLocaleLowerCase().includes(search));
      return respond(route, 200, { data: { items: copy(items), total: items.length, nextCursor: null } });
    }

    if (denyNextMutation) {
      denyNextMutation = false;
      return respond(route, 403, { error: { code: "CMS_FORBIDDEN", message: "CMS permission denied for this test account." } });
    }

    if (request.method() === "POST" && !mode) {
      const body = request.postDataJSON() as { document: DocumentRecord };
      const document = { ...copy(body.document), status: "draft" as const, version: 1 };
      documents.set(document.id, document);
      record(document, "created", 0, requestId);
      return respond(route, 201, { data: copy(document) });
    }

    if (request.method() === "PATCH") {
      const body = request.postDataJSON() as { id: string; patch: Partial<DocumentRecord>; expectedVersion: number };
      const current = documents.get(body.id);
      if (!current) return respond(route, 404, { error: { code: "CMS_NOT_FOUND", message: "Content not found." } });
      if (conflictNextSave) {
        conflictNextSave = false;
        const changed = copy(current);
        changed.version += 1;
        changed.translations.en = { ...changed.translations.en, title: "Server changed title" };
        changed.updatedAt = new Date().toISOString();
        documents.set(changed.id, changed);
        record(changed, "updated", current.version, requestId);
        return respond(route, 409, { error: { code: "CMS_VERSION_CONFLICT", message: "Content changed on the server. Reload before saving." } });
      }
      if (current.version !== body.expectedVersion) return respond(route, 409, { error: { code: "CMS_VERSION_CONFLICT", message: "Content version conflict." } });
      const translations = body.patch.translations
        ? { ...current.translations, ...copy(body.patch.translations) }
        : current.translations;
      const updated = { ...current, ...copy(body.patch), translations, version: current.version + 1, updatedAt: new Date().toISOString(), updatedBy: "playwright-editor" };
      documents.set(updated.id, updated);
      record(updated, "updated", current.version, requestId);
      return respond(route, 200, { data: copy(updated) });
    }

    if (request.method() === "POST" && mode === "import") {
      const body = request.postDataJSON() as { documents: DocumentRecord[] };
      const imported = body.documents.map(document => ({
        ...copy(document),
        status: "draft" as const,
        version: 1,
        updatedAt: new Date().toISOString(),
        updatedBy: "playwright-import"
      }));
      for (const document of imported) {
        documents.set(document.id, document);
        record(document, "created", 0, requestId);
      }
      return respond(route, 201, { data: { imported: imported.length } });
    }

    if (request.method() === "POST" && mode === "reorder") {
      const body = request.postDataJSON() as { type: "project" | "article"; ids: string[] };
      const current = [...documents.values()].filter(item => item.type === body.type);
      if (!["project", "article"].includes(body.type) || !Array.isArray(body.ids) ||
          body.ids.length !== current.length || new Set(body.ids).size !== body.ids.length ||
          current.some(item => !body.ids.includes(item.id))) {
        return respond(route, 409, { error: { code: "CMS_VERSION_CONFLICT", message: "Refresh the collection before saving its order." } });
      }
      const ordered = body.ids.map(id => documents.get(id)!);
      const other = [...documents.values()].filter(item => item.type !== body.type);
      documents.clear();
      for (const item of [...ordered, ...other]) documents.set(item.id, item);
      return respond(route, 200, { data: { type: body.type, ids: body.ids } });
    }

    if (request.method() === "POST" && mode === "restore-version") {
      const body = request.postDataJSON() as { id: string; sourceVersion: number; expectedVersion: number };
      const current = documents.get(body.id);
      if (!current) return respond(route, 404, { error: { code: "CMS_NOT_FOUND", message: "Content not found." } });
      if (current.version !== body.expectedVersion) return respond(route, 409, { error: { code: "CMS_VERSION_CONFLICT", message: "Content version conflict." } });
      const historical = (versions.get(body.id) ?? []).find(entry => entry.version === body.sourceVersion);
      const snapshot = historical?.snapshot as DocumentRecord | undefined;
      if (!snapshot) return respond(route, 404, { error: { code: "CMS_NOT_FOUND", message: "Source version not found." } });
      const updated: DocumentRecord = {
        ...copy(snapshot),
        status: "draft",
        version: current.version + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: "playwright-editor",
        publishedAt: undefined,
        publishedBy: undefined
      };
      documents.set(updated.id, updated);
      record(updated, "updated", current.version, requestId);
      return respond(route, 200, { data: copy(updated) });
    }

    if (request.method() === "POST" && mode) {
      const body = request.postDataJSON() as { id: string; expectedVersion: number };
      const current = documents.get(body.id);
      if (!current) return respond(route, 404, { error: { code: "CMS_NOT_FOUND", message: "Content not found." } });
      if (current.version !== body.expectedVersion) return respond(route, 409, { error: { code: "CMS_VERSION_CONFLICT", message: "Content version conflict." } });
      const statuses: Record<string, DocumentRecord["status"]> = {
        "submit-review": "review",
        "withdraw-review": "draft",
        publish: "published",
        archive: "archived",
        "restore-archived": "draft"
      };
      if (!statuses[mode]) return respond(route, 400, { error: { code: "CMS_INVALID_REQUEST", message: "Unsupported mock action." } });
      const actions: Record<string, string> = {
        "submit-review": "submitted_for_review",
        "withdraw-review": "updated",
        publish: "published",
        archive: "archived",
        "restore-archived": "restored"
      };
      const updated = { ...current, status: statuses[mode], version: current.version + 1, updatedAt: new Date().toISOString(), updatedBy: "playwright-editor" };
      if (mode === "publish") {
        updated.publishedAt = updated.updatedAt;
        updated.publishedBy = updated.updatedBy;
      }
      documents.set(updated.id, updated);
      record(updated, actions[mode], current.version, requestId);
      return respond(route, 200, { data: copy(updated) });
    }

    return respond(route, 405, { error: { code: "CMS_METHOD_NOT_ALLOWED", message: "Unsupported mock method." } });
  });

  return {
    denyNextMutation() { denyNextMutation = true; },
    conflictNextSave() { conflictNextSave = true; },
    documents
  };
}

test("remote CMS creates a valid localized starter draft that can be edited and saved", async ({ page }) => {
  await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  await page.getByRole("button", { name: /New draft/ }).click();

  const editor = page.locator(".qam-cms-editor-panel");
  await expect(editor).toBeVisible();
  await expect(editor.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("Untitled draft");
  await expect(editor.getByLabel("Summary")).toHaveValue("Add a clear summary explaining what this content is about.");

  await editor.getByRole("textbox", { name: "Title", exact: true }).fill("A real CMS draft");
  await editor.getByLabel("Summary").fill("A useful summary for the new QAMARIYA content item.");
  await editor.getByRole("textbox", { name: "Body", exact: true }).fill("This draft was created through the remote CMS workbench and then edited before being saved to the server.");
  await page.getByRole("button", { name: "Save to server" }).click();

  await expect(page.locator(".qam-cms-notice")).toContainText("Saved on the server.");
  await expect(editor.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("A real CMS draft");
  await expect(editor.locator(".qam-cms-editor-heading p")).toContainText("v2");
});

test("remote CMS screen completes the server-backed editorial lifecycle", async ({ page }) => {
  await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  await expect(page.locator(".qam-cms-remote")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Content management" })).toBeVisible();
  await expect(page.locator(".qam-cms-header")).toContainText("Connected to the CMS API — no demo data");
  await expect(page.locator(".qam-cms-list")).toContainText("Remote CMS article");

  const title = page.getByLabel("Title", { exact: true });
  await title.fill("Edited through the remote CMS UI");
  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Saved on the server.");
  await expect(title).toHaveValue("Edited through the remote CMS UI");

  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Submit for review", exact: true }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("In review");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("Published");

  const history = page.locator(".qam-cms-remote-history");
  const versionHistory = history.locator("section").first();
  await expect(versionHistory).toContainText("v4");
  await expect(history.locator("section").nth(1)).toContainText("published");
  const previousVersion = versionHistory.locator("li").last();
  await expect(previousVersion).toBeVisible();
  await previousVersion.getByRole("button", { name: "Compare" }).click();
  const versionDiff = page.locator(".qam-cms-version-diff");
  await expect(versionDiff).toBeVisible();
  await expect(versionDiff).toContainText("Changes");
  await expect(versionDiff).toContainText("draft");
  await expect(versionDiff).toContainText("published");

  const initialVersion = versionHistory.locator('li:has(strong:text-is("v1"))');
  await expect(initialVersion).toBeVisible();
  await initialVersion.getByRole("button", { name: "Restore version" }).click();
  const restorePreflight = page.getByRole("region", { name: "Version restore preflight" });
  await expect(restorePreflight).toBeVisible();
  await expect(restorePreflight).toContainText("Review restore of version v1");
  await restorePreflight.getByRole("button", { name: "Confirm restore" }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("Draft");
  await expect(page.locator(".qam-cms-editor-panel").getByRole("textbox", { name: "Title", exact: true })).toHaveValue("Remote CMS article");
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("v5");

  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("Archived");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("Draft");
});

test("remote CMS screen surfaces optimistic conflicts and reloads the authoritative version", async ({ page }) => {
  const api = await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  const title = page.getByRole("textbox", { name: "Title", exact: true });
  api.conflictNextSave();
  await title.fill("Stale browser edit");
  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.locator('.qam-cms-notice[role="alert"]')).toContainText("Content changed on the server");
  await expect(title).toHaveValue("Stale browser edit");

  // Dismissing the discard prompt must preserve the stale local edit.
  page.once("dialog", dialog => dialog.dismiss());
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(title).toHaveValue("Stale browser edit");

  // Explicit confirmation discards local edits and reloads the server's version.
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(title).toHaveValue("Server changed title");
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("v2");
});

test("remote CMS warns before a browser reload can discard a dirty draft", async ({ page }) => {
  const api = await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  const title = page.getByLabel("Title", { exact: true });
  api.conflictNextSave();
  await title.fill("Unsaved edit before reload");
  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.locator('.qam-cms-notice[role="alert"]')).toContainText("Content changed on the server");

  page.once("dialog", dialog => dialog.accept());
  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Server changed title");
});

test("remote CMS screen recovers after an authorization denial without fake success", async ({ page }) => {
  const api = await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  api.denyNextMutation();
  await page.getByRole("button", { name: /New draft/ }).click();
  await expect(page.locator('.qam-cms-notice[role="alert"]')).toContainText("CMS permission denied");
  await expect(page.locator(".qam-cms-list")).not.toContainText("untitled-");

  await page.getByRole("button", { name: /New draft/ }).click();
  await expect(page.locator(".qam-cms-editor-panel")).toContainText("Draft");
  await expect(page.locator(".qam-cms-notice")).toContainText("Draft created on the server.");
});

test("remote CMS screen preserves Arabic right-to-left presentation", async ({ page }) => {
  await installRemoteApi(page);
  await page.goto("/ar/cms-remote-preview");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".qam-cms-remote")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "إدارة المحتوى" })).toBeVisible();
  await expect(page.locator(".qam-cms-list")).toContainText("مقال من الخادم");
});


test("remote CMS screen previews safe imports, applies only valid drafts and exports server content", async ({ page }) => {
  await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");

  const initialExport = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const exported = await initialExport;
  expect(exported.suggestedFilename()).toBe("qamariya-cms-export.json");
  const exportedPath = await exported.path();
  expect(exportedPath).toBeTruthy();
  const exportedPayload = JSON.parse(await readFile(exportedPath!, "utf8")) as { schemaVersion: number; documents: DocumentRecord[] };
  expect(exportedPayload.schemaVersion).toBe(1);
  expect(exportedPayload.documents.some(document => document.id === "remote-seed")).toBe(true);

  const valid: DocumentRecord = {
    id: "remote-import-valid",
    type: "article",
    slug: "remote-import-valid",
    status: "published",
    version: 1,
    translations: {
      ar: { title: "مقال مستورد", summary: "ملخص عربي صالح", body: "نص عربي مستورد صالح للاختبار." },
      en: { title: "Imported remote article", summary: "A valid imported summary", body: "A valid imported body used by the remote CMS browser test." },
      ru: { title: "Импортированная статья", summary: "Корректное описание", body: "Корректный текст для проверки импорта." }
    },
    tags: ["import", "remote"],
    updatedAt: "2026-12-24T10:00:00.000Z",
    updatedBy: "previous-owner"
  };
  const conflict = { ...valid, id: "remote-seed", slug: "conflicting-remote-seed" };
  const invalid = {
    ...valid,
    id: "remote-import-invalid",
    slug: "remote-import-invalid",
    translations: { en: { title: "", summary: "", body: "" } }
  };

  await page.getByLabel("Import drafts").setInputFiles({
    name: "remote-cms-import.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, documents: [valid, conflict, invalid] }))
  });

  const preview = page.locator(".qam-cms-import-preview");
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("Total records: 3");
  await expect(preview).toContainText("Ready: 1");
  await expect(preview).toContainText("Invalid: 1");
  await expect(preview).toContainText("Conflicts: 1");
  await expect(preview).toContainText("Imported remote article");
  await expect(preview.locator('input[type="checkbox"]:checked')).toHaveCount(1);

  await preview.getByRole("button", { name: /Import selected/ }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Import completed.");
  await expect(page.locator(".qam-cms-list")).toContainText("Imported remote article");
  const importedRow = page.locator(".qam-cms-list").getByRole("button", { name: /Imported remote article/ });
  await expect(importedRow).toContainText("Draft");

  const finalExport = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const finalDownload = await finalExport;
  const finalPath = await finalDownload.path();
  expect(finalPath).toBeTruthy();
  const finalPayload = JSON.parse(await readFile(finalPath!, "utf8")) as { schemaVersion: number; documents: DocumentRecord[] };
  expect(finalPayload.schemaVersion).toBe(1);
  const importedRecord = finalPayload.documents.find(document => document.id === "remote-import-valid");
  expect(importedRecord?.status).toBe("draft");
  expect(importedRecord?.translations.en.title).toBe("Imported remote article");
});


test("remote CMS quality dashboard reports duplicate slugs and labels their findings", async ({ page }) => {
  const collision = seedDocument();
  collision.id = "remote-seed-slug-collision";
  collision.slug = " REMOTE \t SEED ";
  collision.translations.ar.title = "عنوان مستقل للمقال الثاني";
  collision.translations.en.title = "A separate article title";
  collision.translations.ru.title = "Отдельный заголовок статьи";

  const api = await installRemoteApi(page, [collision]);
  await page.goto("/en/cms-remote-preview");

  const summary = page.locator(".qam-cms-quality-queue-summary");
  await expect(summary).toContainText("Duplicate title groups");
  await expect(summary).toContainText("Duplicate slug groups");
  await expect(summary.locator("article").filter({ hasText: "Duplicate slug groups" }).locator("strong")).toHaveText("1");
  await expect(page.locator(".qam-cms-quality-queue-controls")).toContainText("Duplicate titles or slugs");
  const collisionCard = page.locator(".qam-cms-quality-queue-item").filter({ hasText: "A separate article title" });
  await expect(collisionCard.locator(".qam-cms-quality-queue-findings")).toContainText("Duplicate slug groups");
  await page.getByRole("button", { name: "Duplicate titles or slugs" }).click();
  await expect(page.locator(".qam-cms-quality-queue-item")).toHaveCount(2);

  await collisionCard.getByRole("button", { name: "Open editor" }).click();
  await page.getByLabel("URL slug", { exact: true }).fill("remote-seed-collision-fixed");
  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Saved on the server.");
  expect(api.documents.get("remote-seed-slug-collision")?.slug).toBe("remote-seed-collision-fixed");
  await expect(summary.locator("article").filter({ hasText: "Duplicate slug groups" }).locator("strong")).toHaveText("0");
});


test("remote CMS editor saves tags and cover-image alternative text as one draft update", async ({ page }) => {
  const metadata = seedDocument();
  metadata.id = "remote-global-metadata";
  metadata.slug = "remote-global-metadata";
  metadata.translations.en.title = "Global metadata article";
  metadata.tags = [];
  metadata.coverImage = {
    url: "https://cdn.example.test/qamariya-cover.webp",
    alt: "",
    width: 1200,
    height: 630,
    mimeType: "image/webp"
  };

  const api = await installRemoteApi(page, [metadata]);
  await page.goto("/en/cms-remote-preview");
  await page.locator(".qam-cms-list").getByRole("button", { name: /Global metadata article/ }).click();

  await page.getByLabel("Tags", { exact: true }).fill("robotics, mechatronics\nqamariya");
  await page.getByLabel("Cover image alt text", { exact: true }).fill("A robotics prototype displayed on a workbench");
  await expect(page.locator(".qam-cms-quality")).toContainText("Content is ready");

  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Saved on the server.");

  const saved = api.documents.get("remote-global-metadata");
  expect(saved?.version).toBe(2);
  expect(saved?.tags).toEqual(["robotics", "mechatronics", "qamariya"]);
  expect(saved?.coverImage?.alt).toBe("A robotics prototype displayed on a workbench");
  expect(saved?.coverImage?.url).toBe("https://cdn.example.test/qamariya-cover.webp");
});


test("remote CMS blocks invalid slug, tags and cover alt text before sending a save", async ({ page }) => {
  const metadata = seedDocument();
  metadata.id = "remote-invalid-metadata";
  metadata.slug = "remote-invalid-metadata";
  metadata.translations.en.title = "Metadata validation article";
  metadata.tags = ["robotics"];
  metadata.coverImage = {
    url: "https://cdn.example.test/qamariya-cover.webp",
    alt: "Existing image description",
    width: 1200,
    height: 630,
    mimeType: "image/webp"
  };
  const api = await installRemoteApi(page, [metadata]);
  await page.goto("/en/cms-remote-preview");
  await page.locator(".qam-cms-list").getByRole("button", { name: /Metadata validation article/ }).click();

  const save = page.getByRole("button", { name: "Save to server" });
  await page.getByLabel("URL slug", { exact: true }).fill("Not a valid slug");
  await expect(page.locator(".qam-cms-metadata-errors")).toContainText("Use lowercase letters, numbers and single hyphens only.");
  await expect(save).toBeDisabled();

  await page.getByLabel("URL slug", { exact: true }).fill("remote-invalid-metadata");
  await page.getByLabel("Tags", { exact: true }).fill("Robot, robot");
  await expect(page.locator(".qam-cms-metadata-errors")).toContainText("Tags must be unique");
  await expect(save).toBeDisabled();

  await page.getByLabel("Tags", { exact: true }).fill(Array.from({ length: 31 }, (_, index) => "tag" + index).join(", "));
  await expect(page.locator(".qam-cms-metadata-errors")).toContainText("Use no more than 30 tags.");
  await expect(save).toBeDisabled();

  await page.getByLabel("Tags", { exact: true }).fill("a".repeat(41));
  await expect(page.locator(".qam-cms-metadata-errors")).toContainText("Each tag must contain 40 characters or fewer.");
  await expect(save).toBeDisabled();

  await page.getByLabel("Tags", { exact: true }).fill("robotics");
  await page.getByLabel("Cover image alt text", { exact: true }).fill("   ");
  await expect(page.locator(".qam-cms-metadata-errors")).toContainText("Alternative text is required");
  await expect(save).toBeDisabled();

  expect(api.documents.get("remote-invalid-metadata")?.version).toBe(1);
  expect(api.documents.get("remote-invalid-metadata")?.slug).toBe("remote-invalid-metadata");
  expect(api.documents.get("remote-invalid-metadata")?.tags).toEqual(["robotics"]);
  expect(api.documents.get("remote-invalid-metadata")?.coverImage?.alt).toBe("Existing image description");
});

test("remote CMS metadata validation messages follow Arabic and Russian editor locales", async ({ page }) => {
  const metadata = seedDocument();
  metadata.id = "remote-localized-metadata";
  metadata.slug = "remote-localized-metadata";
  const api = await installRemoteApi(page, [metadata]);

  await page.goto("/ar/cms-remote-preview");
  await page.locator(".qam-cms-list").getByRole("button").first().click();
  await page.getByLabel("الرابط المختصر", { exact: true }).fill("Invalid slug");
  await expect(page.locator(".qam-cms-metadata-errors")).toContainText("استخدم أحرفًا لاتينية صغيرة وأرقامًا وشرطات مفردة فقط.");
  await expect(page.locator("main.qam-cms")).toHaveAttribute("dir", "rtl");

  await page.goto("/ru/cms-remote-preview");
  await page.locator(".qam-cms-list").getByRole("button").first().click();
  await page.getByLabel("Короткий адрес", { exact: true }).fill("Invalid slug");
  await expect(page.locator(".qam-cms-metadata-errors")).toContainText("Используйте строчные латинские буквы, цифры и одиночные дефисы.");
  expect(api.documents.get("remote-localized-metadata")?.version).toBe(1);
});


test("remote CMS import preview localizes validation findings in Arabic and Russian", async ({ page }) => {
  const api = await installRemoteApi(page);
  const invalid = {
    ...seedDocument(),
    id: "remote-import-localized-invalid",
    slug: "remote-import-localized-invalid",
    translations: { en: { title: "", summary: "", body: "" } }
  };

  await page.goto("/ar/cms-remote-preview");
  await page.getByLabel("استيراد مسودات").setInputFiles({
    name: "invalid-ar.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, documents: [invalid] }))
  });
  const arabicPreview = page.locator(".qam-cms-import-preview");
  await expect(arabicPreview).toContainText("حقل مطلوب مفقود أو فارغ.");
  await expect(arabicPreview).not.toContainText("is required");

  await page.goto("/ru/cms-remote-preview");
  await page.getByLabel("Импорт черновиков").setInputFiles({
    name: "invalid-ru.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, documents: [invalid] }))
  });
  const russianPreview = page.locator(".qam-cms-import-preview");
  await expect(russianPreview).toContainText("Обязательное поле отсутствует или пусто.");
  await expect(russianPreview).not.toContainText("is required");
  expect(api.documents.has("remote-import-localized-invalid")).toBe(false);
});


test("remote CMS activity log renders localized, readable audit events without raw JSON", async ({ page }) => {
  await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  await page.locator(".qam-cms-list").getByRole("button", { name: /Remote CMS article/ }).click();
  await page.getByLabel("Title", { exact: true }).fill("Updated remote CMS article title");
  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Saved on the server.");

  const history = page.locator(".qam-cms-audit-list li").first();
  await expect(history).toContainText("Content updated");
  await expect(history).toContainText("Version: v1 → v2");
  await expect(history).toContainText("playwright-editor");
  await expect(history.locator("time")).toHaveCount(1);
  await expect(history.locator("pre")).toHaveCount(0);
  await expect(history).not.toContainText("requestId");
});


test("remote CMS clears dirty state when every edited field is reverted to its saved value", async ({ page }) => {
  const metadata = seedDocument();
  metadata.id = "remote-reverted-draft";
  metadata.slug = "remote-reverted-draft";
  metadata.coverImage = {
    url: "https://cdn.example.test/reverted-cover.webp",
    alt: "Original cover description",
    width: 1200,
    height: 630,
    mimeType: "image/webp"
  };
  const api = await installRemoteApi(page, [metadata]);
  await page.goto("/en/cms-remote-preview");
  await page.locator(".qam-cms-list").getByRole("button", { name: /remote-reverted-draft/ }).click();

  const save = page.getByRole("button", { name: "Save to server" });
  await page.getByLabel("Title", { exact: true }).fill("Temporary title");
  await expect(save).toBeEnabled();
  await page.getByLabel("Title", { exact: true }).fill("Remote CMS article");
  await expect(save).toBeDisabled();

  await page.getByLabel("URL slug", { exact: true }).fill("temporary-slug");
  await expect(save).toBeEnabled();
  await page.getByLabel("URL slug", { exact: true }).fill("remote-reverted-draft");
  await expect(save).toBeDisabled();

  await page.getByLabel("Tags", { exact: true }).fill("cms, remote, temporary");
  await expect(save).toBeEnabled();
  await page.getByLabel("Tags", { exact: true }).fill("cms, remote");
  await expect(save).toBeDisabled();

  await page.getByLabel("Cover image alt text", { exact: true }).fill("Temporary cover description");
  await expect(save).toBeEnabled();
  await page.getByLabel("Cover image alt text", { exact: true }).fill("Original cover description");
  await expect(save).toBeDisabled();

  await expect(page.locator(".qam-cms-workspace-status")).toHaveCount(0);
  expect(api.documents.get("remote-reverted-draft")?.version).toBe(1);
});


test("remote CMS protects dirty drafts when changing filters or selecting another record", async ({ page }) => {
  const second = seedDocument();
  second.id = "remote-second-record";
  second.slug = "remote-second-record";
  second.translations.en.title = "Second remote article";
  second.translations.ru.title = "Вторая удалённая статья";
  const api = await installRemoteApi(page, [second]);
  await page.goto("/en/cms-remote-preview");

  const title = page.getByRole("textbox", { name: "Title", exact: true });
  const search = page.locator(".qam-cms-search input");
  await title.fill("Unsaved title before filtering");
  page.once("dialog", dialog => dialog.dismiss());
  await search.fill("no-result-matches");
  await expect(title).toHaveValue("Unsaved title before filtering");
  await expect(search).toHaveValue("");

  page.once("dialog", dialog => dialog.accept());
  await search.fill("no-result-matches");
  await expect(page.locator(".qam-cms-list li")).toHaveCount(0);
  expect(api.documents.get("remote-seed")?.translations.en.title).toBe("Remote CMS article");

  await search.fill("");
  await expect(page.locator(".qam-cms-list li")).toHaveCount(2);
  await page.locator(".qam-cms-list").getByRole("button", { name: /Remote CMS article/ }).click();
  await title.fill("Unsaved title before record switch");
  const secondRow = page.locator(".qam-cms-list").getByRole("button", { name: /Second remote article/ });
  page.once("dialog", dialog => dialog.dismiss());
  await secondRow.click();
  await expect(title).toHaveValue("Unsaved title before record switch");

  page.once("dialog", dialog => dialog.accept());
  await secondRow.click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Second remote article");
});

test("remote CMS protects dirty translations when switching the editor locale", async ({ page }) => {
  await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  const title = page.getByLabel("Title", { exact: true });
  const englishTab = page.locator(".qam-cms-editor-heading").getByRole("button", { name: /English/ });
  const russianTab = page.locator(".qam-cms-editor-heading").getByRole("button", { name: /Русский/ });

  await expect(englishTab).toHaveAttribute("aria-pressed", "true");
  await title.fill("Unsaved English translation");
  page.once("dialog", dialog => dialog.dismiss());
  await russianTab.click();
  await expect(englishTab).toHaveAttribute("aria-pressed", "true");
  await expect(title).toHaveValue("Unsaved English translation");

  page.once("dialog", dialog => dialog.accept());
  await russianTab.click();
  await expect(russianTab).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Статья CMS");
});


test("admin publishing space creates, edits, archives and restores existing CMS records", async ({ page }) => {
  await installRemoteApi(page);
  await page.route("**/api/admin/auth", async route => {
    if (route.request().method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ authenticated: true, csrfToken: "playwright-csrf-token" }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
  await page.goto("/en/admin");
  await page.getByRole("button", { name: /^Manage content/ }).click();
  await expect(page.getByRole("heading", { name: "Publishing space" })).toBeVisible();
  await expect(page.locator(".qam-quick-library")).toContainText("Remote CMS article");

  await page.getByRole("button", { name: "＋ Project", exact: true }).click();
  const quickEditor = page.locator(".qam-quick-editor");
  await quickEditor.getByLabel("Title", { exact: true }).fill("A new robotics project");
  await quickEditor.getByLabel("Short description", { exact: true }).fill("A practical project summary.");
  await quickEditor.getByLabel("Content", { exact: true }).fill("Project details and outcomes.");
  await quickEditor.getByLabel("Tags (comma separated)", { exact: true }).fill("robotics, mechatronics");
  await quickEditor.getByLabel("Page URL", { exact: true }).fill("new-robotics-project");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.locator(".qam-quick-notice")).toContainText("Changes saved.");
  await page.getByRole("button", { name: /Back to content list/ }).click();
  await expect(page.locator(".qam-quick-library")).toContainText("A new robotics project");
  await page.locator(".qam-quick-filters").getByRole("button", { name: "Projects", exact: true }).click();
  await expect(page.locator(".qam-quick-library")).toContainText("A new robotics project");
  await expect(page.locator(".qam-quick-library")).not.toContainText("Remote CMS article");
  await page.locator(".qam-quick-filters").getByRole("button", { name: "All", exact: true }).click();
  await page.locator(".qam-quick-filter-row").getByLabel("Sort").selectOption("title");
  await page.locator(".qam-quick-filter-row").getByLabel("Status").selectOption("draft");
  await page.getByRole("button", { name: /^A new robotics project/ }).click();
  await expect(page.locator(".qam-quick-editor")).toBeVisible();

  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Hide / archive" }).click();
  await expect(page.locator(".qam-quick-status")).toContainText("Archived");
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.locator(".qam-quick-status")).toContainText("Draft");
  await page.getByRole("button", { name: /Back to content list/ }).click();

  await page.getByRole("checkbox", { name: "A new robotics project" }).check();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Archive selected" }).click();
  await expect(page.locator(".qam-quick-notice")).toContainText("Selected items archived.");
  await page.locator(".qam-quick-filter-row").getByLabel("Status").selectOption("archived");
  await expect(page.locator(".qam-quick-library")).toContainText("A new robotics project");
  await page.locator(".qam-quick-filter-row").getByLabel("Status").selectOption("all");

  await page.getByRole("button", { name: /Remote CMS article/ }).click();
  await expect(page.locator(".qam-quick-editor").getByLabel("Title", { exact: true })).toHaveValue("Remote CMS article");
});


test("publishing space saves manual project order and keeps it after reload", async ({ page }) => {
  const first = { ...seedDocument(), id: "project-first", type: "project" as const, slug: "project-first", translations: { en: { title: "Project first", summary: "First project summary.", body: "First project details." } } };
  const second = { ...seedDocument(), id: "project-second", type: "project" as const, slug: "project-second", translations: { en: { title: "Project second", summary: "Second project summary.", body: "Second project details." } } };
  await installRemoteApi(page, [first, second]);
  await page.route("**/api/admin/auth", async route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ authenticated: true, csrfToken: "playwright-csrf-token" })
  }));
  await page.goto("/en/admin");
  await page.getByRole("button", { name: /^Manage content/ }).click();
  const library = page.locator(".qam-quick-library");
  await library.locator(".qam-quick-filters").getByRole("button", { name: "Projects", exact: true }).click();
  await expect(library.locator("ul li").nth(0)).toContainText("Project first");
  await expect(library.locator("ul li").nth(1)).toContainText("Project second");
  await page.getByRole("button", { name: "Move up Project second" }).click();
  await expect(library.locator("ul li").nth(0)).toContainText("Project second");
  await expect(page.locator(".qam-quick-notice")).toContainText("The new order has been saved.");
  await page.reload();
  await page.locator(".qam-quick-library .qam-quick-filters").getByRole("button", { name: "Projects", exact: true }).click();
  await expect(page.locator(".qam-quick-library ul li").nth(0)).toContainText("Project second");
  await expect(page.locator(".qam-quick-library ul li").nth(1)).toContainText("Project first");
});
