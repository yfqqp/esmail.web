import { expect, test, type Page, type Route } from "@playwright/test";

type DocumentRecord = {
  id: string;
  type: "page" | "project" | "experience" | "achievement" | "article";
  slug: string;
  status: "draft" | "review" | "published" | "archived";
  version: number;
  translations: Record<string, Record<string, string>>;
  tags: string[];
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
      ar: { title: "مقال من الخادم", summary: "ملخص عربي كافٍ", body: "هذا نص عربي تجريبي طويل لاختبار واجهة الإدارة المتصلة." },
      en: { title: "Remote CMS article", summary: "A server-backed summary", body: "A server-backed body used to verify the remote editorial workflow." },
      ru: { title: "Статья CMS", summary: "Описание с сервера", body: "Текст для проверки удалённого редакционного процесса." }
    },
    tags: ["cms", "remote"],
    updatedAt: "2026-12-24T10:00:00.000Z",
    updatedBy: "seed-editor"
  };
}

async function installRemoteApi(page: Page) {
  const documents = new Map<string, DocumentRecord>([["remote-seed", seedDocument()]]);
  const versions = new Map<string, Array<Record<string, unknown>>>();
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
      record(document, "created", null, requestId);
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

test("remote CMS screen completes the server-backed editorial lifecycle", async ({ page }) => {
  await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  await expect(page.locator(".qam-cms-remote")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Content management" })).toBeVisible();
  await expect(page.locator(".qam-cms-header")).toContainText("Connected to the CMS API — no demo data");
  await expect(page.locator(".qam-cms-list")).toContainText("Remote CMS article");

  const title = page.locator(".qam-cms-field").filter({ hasText: "Title" }).locator("input");
  await title.fill("Edited through the remote CMS UI");
  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.locator(".qam-cms-notice")).toContainText("Saved on the server.");
  await expect(title).toHaveValue("Edited through the remote CMS UI");

  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("In review");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("Published");

  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("Archived");
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("Draft");
});

test("remote CMS screen surfaces optimistic conflicts and reloads the authoritative version", async ({ page }) => {
  const api = await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  const title = page.locator(".qam-cms-field").filter({ hasText: "Title" }).locator("input");
  api.conflictNextSave();
  await title.fill("Stale browser edit");
  await page.getByRole("button", { name: "Save to server" }).click();
  await expect(page.getByRole("alert")).toContainText("Content changed on the server");
  await expect(title).toHaveValue("Stale browser edit");

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(title).toHaveValue("Server changed title");
  await expect(page.locator(".qam-cms-editor-heading p")).toContainText("v2");
});

test("remote CMS screen recovers after an authorization denial without fake success", async ({ page }) => {
  const api = await installRemoteApi(page);
  await page.goto("/en/cms-remote-preview");
  api.denyNextMutation();
  await page.getByRole("button", { name: /New draft/ }).click();
  await expect(page.getByRole("alert")).toContainText("CMS permission denied");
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
