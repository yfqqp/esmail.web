import assert from "node:assert/strict";
import test from "node:test";
import { createCmsHttpHandler } from "../lib/cms/cms-http-handler.mjs";

function harness(overrides = {}) {
  const calls = [];
  const service = {
    async list(query) { calls.push(["list", query]); return { items: [], total: 0, nextCursor: null }; },
    async getById(id) { calls.push(["getById", id]); return { id }; },
    async reorder(type, ids, requestId) { calls.push(["reorder", type, ids, requestId]); return { type, ids }; },
    async submitForReview(id, version, requestId) { calls.push(["submitForReview", id, version, requestId]); return { id, version: version + 1 }; },
    async withdrawFromReview(id, version, requestId) { calls.push(["withdrawFromReview", id, version, requestId]); return { id, version: version + 1 }; },
    async publish(id, version, requestId) { calls.push(["publish", id, version, requestId]); return { id, version: version + 1 }; },
    async archive(id, version, requestId) { calls.push(["archive", id, version, requestId]); return { id, version: version + 1 }; },
    async restoreArchived(id, version, requestId) { calls.push(["restoreArchived", id, version, requestId]); return { id, version: version + 1 }; },
    async restoreVersion(id, sourceVersion, version, requestId) { calls.push(["restoreVersion", id, sourceVersion, version, requestId]); return { id, version: version + 1 }; },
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
  const jsonp = await h.handler(new Request("https://cms.example.test/api/cms", { method: "POST", headers: { "content-type": "application/jsonp" }, body: "{}" }));
  assert.equal(jsonp.status, 400);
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
  const aal2 = harness({ service: { list: async () => { const error = new Error("AAL2 required"); error.code = "CMS_AAL2_REQUIRED"; throw error; } } });\n  const aal2Response = await aal2.handler(request(""));\n  assert.equal(aal2Response.status, 403);\n  assert.equal((await aal2Response.json()).error.code, "CMS_AAL2_REQUIRED");\n  const internal = harness({ service: { list: async () => { throw new Error("secret database detail"); } } });
  const response = await internal.handler(request(""));
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /secret database detail/);
});

test("rejects unsupported methods", async () => {
  const h = harness();
  assert.equal((await h.handler(request("", "DELETE"))).status, 405);
});

test("reads a single CMS document through an authenticated service method", async () => {
  const h = harness();
  const response = await h.handler(request("?mode=document&id=page-home"));
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls[0], ["getById", "page-home"]);
});

test("exposes the full editorial lifecycle through explicit POST actions", async () => {
  const actions = [
    ["submit-review", "submitForReview"],
    ["withdraw-review", "withdrawFromReview"],
    ["publish", "publish"],
    ["archive", "archive"],
    ["restore-archived", "restoreArchived"]
  ];
  for (const [mode, method] of actions) {
    const h = harness({service: {
      async [method](id, version, requestId) { h.calls.push([method, id, version, requestId]); return { id, version: version + 1 }; }
    }});
    const response = await h.handler(request("?mode=" + mode, "POST", { id: "page-home", expectedVersion: 7 }));
    assert.equal(response.status, 200, mode);
    assert.deepEqual(h.calls[0], [method, "page-home", 7, response.headers.get("x-request-id")]);
  }
});

test("restores an immutable historical version as a new version", async () => {
  const h = harness({service: {
    async restoreVersion(id, sourceVersion, expectedVersion, requestId) {
      h.calls.push(["restoreVersion", id, sourceVersion, expectedVersion, requestId]); return { id, version: expectedVersion + 1 };
    }
  }});
  const response = await h.handler(request("?mode=restore-version", "POST", {
    id: "page-home", sourceVersion: 2, expectedVersion: 8
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls[0], ["restoreVersion", "page-home", 2, 8, response.headers.get("x-request-id")]);
});

test("rejects malformed lifecycle actions and unknown POST modes without service calls", async () => {
  const h = harness();
  assert.equal((await h.handler(request("?mode=publish", "POST", { id: "page-home" }))).status, 400);
  assert.equal((await h.handler(request("?mode=restore-version", "POST", {
    id: "page-home", sourceVersion: 0, expectedVersion: 2
  }))).status, 400);
  assert.equal((await h.handler(request("?mode=not-real", "POST", { id: "page-home", expectedVersion: 1 }))).status, 400);
  assert.equal(h.calls.length, 0);
});

test("maps missing documents to 404 and requires the complete service surface", async () => {
  const missing = harness({ service: { async getById() { const error = new Error("missing"); error.code = "CMS_NOT_FOUND"; throw error; } } });
  assert.equal((await missing.handler(request("?mode=document&id=missing"))).status, 404);
  const requiredMethods = ["list", "getById", "listVersions", "getAuditTrail", "createDraft", "importDrafts", "saveDraft", "submitForReview", "withdrawFromReview", "publish", "archive", "restoreArchived", "restoreVersion"];
  for (const method of requiredMethods) {
    const service = Object.fromEntries(requiredMethods.filter(name => name !== method).map(name => [name, () => {}]));
    assert.throws(() => createCmsHttpHandler({
      service,
      verifyRequest: () => true, rateLimit: () => true, withPrincipal: (_request, callback) => callback()
    }), /adapters are required/, method);
  }
  assert.doesNotThrow(() => createCmsHttpHandler({
    service: Object.fromEntries(requiredMethods.map(name => [name, () => {}])),
    verifyRequest: () => true, rateLimit: () => true, withPrincipal: (_request, callback) => callback()
  }));
});

test("fails closed when the request-scoped identity adapter cannot establish context", async () => {
  const h = harness({ withPrincipal: async () => { throw new Error("private session details"); } });
  const response = await h.handler(request(""));
  assert.equal(response.status, 500);
  const body = await response.text();
  assert.equal(JSON.parse(body).error.code, "CMS_REQUEST_CONTEXT_FAILED");
  assert.doesNotMatch(body, /private session details/);
});

test("preserves a validated request ID when request-context setup fails", async () => {
  const h = harness({ withPrincipal: async () => { throw new Error("private session details"); } });
  const correlated = await h.handler(request("", "GET", undefined, { "x-request-id": "trace-cms-123" }));
  assert.equal(correlated.status, 500);
  assert.equal(correlated.headers.get("x-request-id"), "trace-cms-123");
  assert.equal((await correlated.json()).error.code, "CMS_REQUEST_CONTEXT_FAILED");

  const invalid = await h.handler(request("", "GET", undefined, { "x-request-id": "bad id" }));
  assert.equal(invalid.status, 500);
  assert.equal(invalid.headers.get("x-request-id"), "unassigned");
  assert.doesNotMatch(await invalid.text(), /private session details/);
});

test("rejects extra query parameters on single-document reads", async () => {
  const h = harness();
  assert.equal((await h.handler(request("?mode=document&id=page-home&unexpected=1"))).status, 400);
  assert.equal(h.calls.length, 0);
});

test("rejects invalid UTF-8 request bodies instead of silently replacing bytes", async () => {
  const h = harness();
  const response = await h.handler(new Request("https://cms.example.test/api/cms", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: new Uint8Array([0xff, 0xfe])
  }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "CMS_INVALID_REQUEST");
});

test("rejects duplicate query parameters and unsupported history filters", async () => {
  const h = harness();
  for (const path of [
    "?status=draft&status=published",
    "?mode=versions&id=page-home&id=other",
    "?mode=audit&id=page-home&actor=someone",
    "?mode=document&id=" + "x".repeat(129)
  ]) assert.equal((await h.handler(request(path))).status, 400, path);
  assert.equal(h.calls.length, 0);
});

test("rejects query parameters on mutation routes except the single action mode", async () => {
  const h = harness();
  const response = await h.handler(request("?mode=publish&force=true", "POST", { id: "page-home", expectedVersion: 1 }));
  assert.equal(response.status, 400);
  const patch = await h.handler(request("?unexpected=1", "PATCH", { id: "page-home", patch: {}, expectedVersion: 1 }));
  assert.equal(patch.status, 400);
  assert.equal(h.calls.length, 0);
});


test("accepts only a complete, unique project or article reorder payload", async () => {
  const h = harness();
  const response = await h.handler(request("?mode=reorder", "POST", { type: "project", ids: ["p2", "p1"] }));
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls[0].slice(0, 3), ["reorder", "project", ["p2", "p1"]]);
  assert.equal(h.calls[0][3], response.headers.get("x-request-id"));
  for (const body of [
    { type: "experience", ids: ["a"] },
    { type: "project", ids: [] },
    { type: "article", ids: ["a", "a"] },
    { type: "project", ids: ["a"], unexpected: true }
  ]) {
    assert.equal((await h.handler(request("?mode=reorder", "POST", body))).status, 400);
  }
  assert.equal(h.calls.length, 1);
});
