import assert from "node:assert/strict";
import test from "node:test";
import { createCmsHttpHandler } from "../lib/cms/cms-http-handler.mjs";

function harness(overrides = {}) {
  const calls = [];
  const service = {
    async list(query) { calls.push(["list", query]); return { items: [], total: 0, nextCursor: null }; },
    async listVersions(id, limit) { calls.push(["versions", id, limit]); return []; },
    async getAuditTrail(id, limit) { calls.push(["audit", id, limit]); return []; },
    async createDraft(document, requestId) { calls.push(["create", document, requestId]); return { id: document.id, status: "draft" }; },
    async importDrafts(documents, requestId) { calls.push(["import", documents, requestId]); return documents.map(document => ({ ...document, status: "draft" })); },
    async saveDraft(id, patch, version, requestId) { calls.push(["save", id, patch, version, requestId]); return { id, version: version + 1 }; },
    ...overrides.service
  };
  const handler = createCmsHttpHandler({
    service,
    verifyRequest: overrides.verifyRequest ?? (async () => true),
    rateLimit: overrides.rateLimit ?? (async () => true),
    withPrincipal: overrides.withPrincipal ?? (async (_request, callback) => callback())
  });
  return { handler, calls };
}
const request = (path, method = "GET", body, headers = {}) => new Request("https://cms.example.test/api/cms" + path, {
  method, headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
  ...(body === undefined ? {} : { body: JSON.stringify(body) })
});

test("requires explicit request verification and rate-limit adapters", () => {
  assert.throws(() => createCmsHttpHandler({ service: {}, verifyRequest: () => true }), /adapters are required/);
  assert.throws(() => createCmsHttpHandler({ service: {}, rateLimit: () => true, verifyRequest: () => true }), /adapters are required/);
  assert.throws(() => createCmsHttpHandler({ service: {}, rateLimit: () => true, verifyRequest: () => true, withPrincipal: null }), /adapters are required/);
});

test("lists content with validated filters and bounded pagination", async () => {
  const h = harness();
  const response = await h.handler(request("?type=project&status=draft&locale=ar&limit=10&cursor=20&search=robot"));
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls[0], ["list", { type: "project", status: "draft", locale: "ar", search: "robot", limit: 10, cursor: "20" }]);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.ok(response.headers.get("x-request-id"));
});

test("rejects unknown query parameters, invalid filters and malformed pagination", async () => {
  const h = harness();
  for (const path of ["?unexpected=1", "?type=unknown", "?status=live", "?locale=fr", "?limit=1000", "?cursor=-1"]) {
    assert.equal((await h.handler(request(path))).status, 400, path);
  }
  assert.equal(h.calls.length, 0);
});

test("supports version and audit reads with bounded limits", async () => {
  const h = harness();
  assert.equal((await h.handler(request("?mode=versions&id=page-home&limit=50"))).status, 200);
  assert.equal((await h.handler(request("?mode=audit&id=page-home&limit=100"))).status, 200);
  assert.deepEqual(h.calls, [["versions", "page-home", 50], ["audit", "page-home", 100]]);
  assert.equal((await h.handler(request("?mode=versions&id=page-home&limit=51"))).status, 400);
});

test("creates drafts and imports through separate strict JSON contracts", async () => {
  const h = harness();
  const created = await h.handler(request("", "POST", { document: { id: "page-home" } }));
  assert.equal(created.status, 201);
  const requestId = created.headers.get("x-request-id");
  assert.match(requestId, /^[a-f0-9-]{36}$/);
  assert.deepEqual(h.calls[0], ["create", { id: "page-home" }, requestId]);
  const imported = await h.handler(request("?mode=import", "POST", { documents: [{ id: "p1" }, { id: "p2" }] }));
  assert.equal(imported.status, 201);
  assert.equal(h.calls[1][0], "import");
  assert.equal(h.calls[1][2], imported.headers.get("x-request-id"));
  assert.equal((await h.handler(request("", "POST", { document: {}, admin: true }))).status, 400);
});

test("updates require an expected version and pass request IDs to the service", async () => {
  const h = harness();
  const response = await h.handler(request("", "PATCH", { id: "page-home", patch: { slug: "home-v2" }, expectedVersion: 4 }));
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls[0].slice(0, 4), ["save", "page-home", { slug: "home-v2" }, 4]);
  assert.equal((await h.handler(request("", "PATCH", { id: "page-home", patch: {}, expectedVersion: 0 }))).status, 400);
});

test("rejects unauthenticated, cross-origin or CSRF-unverified requests before service calls", async () => {
  const h = harness({ verifyRequest: async () => false });
  const response = await h.handler(request("", "POST", { document: { id: "nope" } }));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error.code, "CMS_REQUEST_FORBIDDEN");
  assert.equal(h.calls.length, 0);
});

test("applies rate limits before service calls", async () => {
  const h = harness({ rateLimit: async () => false });
  const response = await h.handler(request("?limit=10"));
  assert.equal(response.status, 429);
  assert.equal(h.calls.length, 0);
});

test("enforces JSON content type, malformed JSON, body bounds and safe request IDs", async () => {
  const h = harness();
  const noType = await h.handler(new Request("https://cms.example.test/api/cms", { method: "POST", body: "{}" }));
  assert.equal(noType.status, 400);
  const bad = await h.handler(new Request("https://cms.example.test/api/cms", { method: "POST", headers: { "content-type": "application/json" }, body: "{" }));
  assert.equal(bad.status, 400);
  const large = await h.handler(new Request("https://cms.example.test/api/cms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ document: { body: "x".repeat(2 * 1024 * 1024) } }) }));
  assert.equal(large.status, 400);
  const invalidId = await h.handler(request("", "GET", undefined, { "x-request-id": "bad id" }));
  assert.equal(invalidId.status, 400);
});

test("maps service conflicts, validation and permission failures without leaking unknown errors", async () => {
  const conflict = harness({ service: { list: async () => { const error = new Error("stale"); error.code = "CMS_VERSION_CONFLICT"; error.expectedVersion = 2; error.actualVersion = 3; throw error; } } });
  assert.equal((await conflict.handler(request(""))).status, 409);
  const forbidden = harness({ service: { list: async () => { const error = new Error("denied"); error.code = "CMS_PERMISSION_DENIED"; throw error; } } });
  assert.equal((await forbidden.handler(request(""))).status, 403);
  const internal = harness({ service: { list: async () => { throw new Error("secret database detail"); } } });
  const response = await internal.handler(request(""));
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /secret database detail/);
});

test("rejects unsupported methods", async () => {
  const h = harness();
  assert.equal((await h.handler(request("", "DELETE"))).status, 405);
});
