import assert from "node:assert/strict";
import test from "node:test";
import { CmsPublicApiClient, CmsPublicApiError } from "../lib/cms/cms-public-api-client.mjs";

const summary = {
  type: "article", slug: "robotics-notes", locale: "ar", title: "ملاحظات الروبوتات",
  summary: "ملخص", seoTitle: "عنوان SEO", seoDescription: "وصف SEO",
  coverImage: null, tags: ["robotics"], publishedAt: "2026-12-20T10:00:00.000Z"
};
function harness({ payload = { data: { items: [summary], total: 1, nextCursor: null } }, status = 200, timeoutMs = 5000 } = {}) {
  const calls = [];
  const client = new CmsPublicApiClient({
    timeoutMs,
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(payload), {
        status, headers: { "content-type": "application/json", "x-request-id": "public-request-123" }
      });
    }
  });
  return { client, calls };
}

test("requires a same-origin endpoint and bounded timeout", () => {
  assert.throws(() => new CmsPublicApiClient({ endpoint: "https://evil.example/api" }), /same-origin/);
  assert.throws(() => new CmsPublicApiClient({ endpoint: "//evil.example/api" }), /same-origin/);
  assert.throws(() => new CmsPublicApiClient({ timeoutMs: 20 }), /between 100/);
});

test("invokes the browser fetch implementation with its global receiver", async () => {
  let receiver;
  const client = new CmsPublicApiClient({
    fetchImpl: async function (url) {
      receiver = this;
      return new Response(JSON.stringify({ data: { items: [], total: 0, nextCursor: null } }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
  });
  await client.listPublished({ locale: "en" });
  assert.equal(receiver, globalThis);
});

test("lists published content with strict filters and uncached same-origin GET", async () => {
  const { client, calls } = harness();
  const result = await client.listPublished({ locale: "ar", type: "article", search: "روبوت", limit: 10, cursor: "20" });
  assert.equal(result.items.length, 1);
  assert.equal(calls[0].url, "/api/content?locale=ar&limit=10&type=article&search=%D8%B1%D9%88%D8%A8%D9%88%D8%AA&cursor=20");
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[0].init.credentials, "same-origin");
  assert.equal(calls[0].init.cache, "no-store");
  assert.equal(calls[0].init.headers["x-csrf-token"], undefined);
  assert.equal(calls[0].init.headers["x-request-id"], undefined);
});

test("loads a single published document by type, slug and locale", async () => {
  const { client, calls } = harness({ payload: { data: { ...summary, body: "Hello\n\nSecond paragraph" } } });
  const result = await client.getPublishedBySlug({ type: "article", slug: "robotics-notes", locale: "ar" });
  assert.equal(result.body, "Hello\n\nSecond paragraph");
  assert.equal(calls[0].url, "/api/content?type=article&slug=robotics-notes&locale=ar");
});

test("rejects invalid filters before any network request", async () => {
  const { client, calls } = harness();
  await assert.rejects(() => client.listPublished({ locale: "fr" }), /supported content locale/);
  await assert.rejects(() => client.listPublished({ locale: "ar", limit: 51 }), /page size/);
  await assert.rejects(() => client.listPublished({ locale: "ar", cursor: "../1" }), /pagination cursor/);
  await assert.rejects(() => client.getPublishedBySlug({ type: "article", slug: "../private", locale: "ar" }), /slug/);
  assert.equal(calls.length, 0);
});

test("rejects malformed list and detail payloads", async () => {
  const invalidList = harness({ payload: { data: { items: [{ ...summary, locale: "fr" }], total: 1, nextCursor: null } } });
  await assert.rejects(() => invalidList.client.listPublished({ locale: "ar" }), error => error instanceof CmsPublicApiError && error.code === "CMS_INVALID_RESPONSE");
  const missingBody = harness({ payload: { data: summary } });
  await assert.rejects(() => missingBody.client.getPublishedBySlug({ type: "article", slug: "robotics-notes", locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
  const structuredBody = harness({ payload: { data: { ...summary, body: [{ type: "html", value: "<script>" }] } } });
  await assert.rejects(() => structuredBody.client.getPublishedBySlug({ type: "article", slug: "robotics-notes", locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
});

test("maps server errors and malformed JSON to safe typed errors", async () => {
  const server = harness({ status: 404, payload: { error: { code: "CMS_NOT_FOUND", message: "Not found" } } });
  await assert.rejects(() => server.client.getPublishedBySlug({ type: "article", slug: "robotics-notes", locale: "ar" }), error =>
    error instanceof CmsPublicApiError && error.status === 404 && error.code === "CMS_NOT_FOUND" && error.requestId === "public-request-123"
  );
  const malformed = new CmsPublicApiClient({ fetchImpl: async () => new Response("not-json", { status: 200 }) });
  await assert.rejects(() => malformed.listPublished({ locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
});

test("normalizes network failures without leaking transport details", async () => {
  const client = new CmsPublicApiClient({ fetchImpl: async () => { throw new Error("secret socket detail"); } });
  await assert.rejects(() => client.listPublished({ locale: "en" }), error =>
    error instanceof CmsPublicApiError && error.code === "CMS_PUBLIC_API_UNAVAILABLE" && !error.message.includes("secret")
  );
});

test("aborts requests that exceed the configured timeout", async () => {
  const client = new CmsPublicApiClient({
    timeoutMs: 100,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    })
  });
  await assert.rejects(() => client.listPublished({ locale: "ru" }), error => error.code === "CMS_PUBLIC_API_TIMEOUT");
});


test("rejects cross-locale and cross-type list records", async () => {
  const wrongLocale = harness({ payload: { data: { items: [{ ...summary, locale: "en" }], total: 1, nextCursor: null } } });
  await assert.rejects(() => wrongLocale.client.listPublished({ locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
  const wrongType = harness({ payload: { data: { items: [{ ...summary, type: "page" }], total: 1, nextCursor: null } } });
  await assert.rejects(() => wrongType.client.listPublished({ locale: "ar", type: "article" }), error => error.code === "CMS_INVALID_RESPONSE");
});

test("rejects a detail response that does not match the requested identity", async () => {
  const wrongSlug = harness({ payload: { data: { ...summary, slug: "different-slug", body: "Text" } } });
  await assert.rejects(() => wrongSlug.client.getPublishedBySlug({ type: "article", slug: "robotics-notes", locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
  const wrongLocale = harness({ payload: { data: { ...summary, locale: "en", body: "Text" } } });
  await assert.rejects(() => wrongLocale.client.getPublishedBySlug({ type: "article", slug: "robotics-notes", locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
});

test("rejects insecure, credentialed and traversal asset URLs", async () => {
  for (const coverImage of ["http://images.example.test/a.jpg", "https://user:pass@images.example.test/a.jpg", "/images/%2e%2e/private.jpg", "//images.example.test/a.jpg"]) {
    const { client } = harness({ payload: { data: { items: [{ ...summary, coverImage }], total: 1, nextCursor: null } } });
    await assert.rejects(() => client.listPublished({ locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
  }
  const secure = harness({ payload: { data: { items: [{ ...summary, coverImage: "https://cdn.example.test/a.jpg" }], total: 1, nextCursor: null } } });
  await assert.doesNotReject(() => secure.client.listPublished({ locale: "ar" }));
});

test("rejects invalid publication dates, oversized fields and non-progressing cursors", async () => {
  const invalidDate = harness({ payload: { data: { items: [{ ...summary, publishedAt: "not-a-date" }], total: 1, nextCursor: null } } });
  await assert.rejects(() => invalidDate.client.listPublished({ locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
  const oversized = harness({ payload: { data: { items: [{ ...summary, title: "x".repeat(2001) }], total: 1, nextCursor: null } } });
  await assert.rejects(() => oversized.client.listPublished({ locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
  const repeatedCursor = harness({ payload: { data: { items: [summary], total: 1, nextCursor: "20" } } });
  await assert.rejects(() => repeatedCursor.client.listPublished({ locale: "ar", cursor: "20" }), error => error.code === "CMS_INVALID_RESPONSE");
});

test("rejects oversized published detail bodies", async () => {
  const { client } = harness({ payload: { data: { ...summary, body: "x".repeat(250001) } } });
  await assert.rejects(() => client.getPublishedBySlug({ type: "article", slug: "robotics-notes", locale: "ar" }), error => error.code === "CMS_INVALID_RESPONSE");
});


test("rejects backslash, encoded separators and traversal in custom endpoints", () => {
  for (const endpoint of ["/api\\content", "/api/../admin", "/api/%2e%2e/admin", "/api/%2f..", "/api/%5cadmin"]) {
    assert.throws(() => new CmsPublicApiClient({ endpoint }), /same-origin/);
  }
});
