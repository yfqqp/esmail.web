import assert from "node:assert/strict";
import test from "node:test";
import { createCmsPublicHttpHandler } from "../lib/cms/cms-public-http-handler.mjs";

const published = {
  id: "private-id", type: "project", slug: "smart-tank", status: "published", version: 4,
  translations: { en: { title: "Smart Tank", summary: "Water monitor", body: "Full project body.", seoTitle: "Tank SEO" } },
  coverImage: { url: "https://cdn.example/tank.webp", alt: "Smart tank" },
  tags: ["robotics"], publishedAt: "2026-12-23T12:00:00.000Z",
  publishedBy: "owner-secret", updatedBy: "editor-secret", updatedAt: "2026-12-23T12:00:00.000Z"
};
function harness({ rateLimit = async () => true, document = published, page } = {}) {
  const calls = [];
  const service = {
    async getPublishedBySlug(...args) { calls.push(["detail", ...args]); return document; },
    async listPublished(input) { calls.push(["list", input]); return page ?? { items: [document], total: 1, nextCursor: null }; }
  };
  return { calls, handler: createCmsPublicHttpHandler({ service, rateLimit }) };
}
const request = (query = "", method = "GET", headers = {}) => new Request("https://qamariya.example/api/cms/public" + query, { method, headers });

test("requires published-content service and an explicit rate limiter", () => {
  assert.throws(() => createCmsPublicHttpHandler({ service: {}, rateLimit: () => true }), /required/);
  assert.throws(() => createCmsPublicHttpHandler({ service: { listPublished() {}, getPublishedBySlug() {} } }), /required/);
});

test("serves a localized public detail DTO without leaking editor identifiers or audit metadata", async () => {
  const h = harness();
  const response = await h.handler(request("?type=project&slug=smart-tank&locale=en"));
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(data.title, "Smart Tank");
  assert.equal(data.body, "Full project body.");
  assert.equal(data.locale, "en");
  assert.equal(data.coverImage, "https://cdn.example/tank.webp");
  assert.equal("alt" in data, false);
  assert.equal("id" in data, false);
  assert.equal("publishedBy" in data, false);
  assert.equal("updatedBy" in data, false);
  assert.equal("version" in data, false);
  assert.deepEqual(h.calls[0], ["detail", "project", "smart-tank", "en"]);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.equal(response.headers.get("pragma"), "no-cache");
  assert.equal(response.headers.get("vary"), "Origin");
});

test("serves public listing cards with pagination and omits full body text", async () => {
  const h = harness();
  const response = await h.handler(request("?type=project&locale=en&search=tank&limit=10&cursor=20"));
  const { data } = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.items[0].title, "Smart Tank");
  assert.equal(data.items[0].coverImage, "https://cdn.example/tank.webp");
  assert.equal("body" in data.items[0], false);
  assert.equal(data.total, 1);
  assert.equal(h.calls[0][1].cursor, "20");
  assert.equal(h.calls[0][1].limit, 10);
});

test("hides missing or non-published detail results as not found", async () => {
  const missing = harness({ document: null });
  assert.equal((await missing.handler(request("?type=project&slug=missing&locale=en"))).status, 404);
  const draft = harness({ document: { ...published, status: "draft" } });
  assert.equal((await draft.handler(request("?type=project&slug=smart-tank&locale=en"))).status, 404);
});

test("rejects malformed, duplicate and unsupported query parameters before service access", async () => {
  const h = harness();
  for (const query of [
    "?type=project&locale=fr",
    "?type=project&slug=../secret&locale=en",
    "?type=project&slug=smart-tank&locale=en&search=x",
    "?type=project&type=article&locale=en",
    "?type=project&locale=en&unexpected=1",
    "?type=project&locale=en&limit=999",
    "?type=project&locale=en&cursor=-1"
  ]) assert.equal((await h.handler(request(query))).status, 400, query);
  assert.equal(h.calls.length, 0);
});

test("enforces read-only methods and rate limits", async () => {
  const h = harness();
  assert.equal((await h.handler(request("", "POST"))).status, 405);
  const limited = harness({ rateLimit: async () => false });
  assert.equal((await limited.handler(request("?type=project&locale=en"))).status, 429);
  assert.equal(limited.calls.length, 0);
});

test("fails closed and redacts unexpected service errors", async () => {
  const h = harness();
  h.handler = createCmsPublicHttpHandler({ service: {
    async listPublished() { throw new Error("private database password"); },
    async getPublishedBySlug() { throw new Error("private database password"); }
  }, rateLimit: () => true });
  const response = await h.handler(request("?type=project&locale=en"));
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /private database password/);
});

test("uses a supplied safe request ID and rejects unsafe values", async () => {
  const h = harness();
  const response = await h.handler(request("?type=project&locale=en", "GET", { "x-request-id": "public-read-123" }));
  assert.equal(response.headers.get("x-request-id"), "public-read-123");
  assert.equal((await h.handler(request("?type=project&locale=en", "GET", { "x-request-id": "bad id" }))).status, 400);
});
