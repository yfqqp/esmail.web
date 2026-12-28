import assert from "node:assert/strict";
import test from "node:test";
import { createEditorHttpHandler } from "../lib/editor/editor-http-handler.mjs";

const document = {
  id: "page-home",
  slug: "home",
  status: "draft",
  version: 1,
  nodes: [{
    id: "hero",
    type: "section",
    props: {},
    children: [{ id: "title", type: "heading", props: { level: 1 }, content: { en: "Home" } }]
  }]
};

function setup(principal = { id: "editor-1", roles: ["editor"], authenticated: true, assuranceLevel: "aal2" }, overrides = {}) {
  const calls = [];
  const repository = {
    list: async query => { calls.push({ operation: "list", query }); return { items: [], total: 0, nextCursor: null }; },
    getById: async id => id === "page-home" ? document : null,
    create: async (value, context) => { calls.push({ operation: "create", context }); return value; },
    update: async (id, value, version, context) => { calls.push({ operation: "update", context, id, version }); return value; }
  };
  const security = {
    withPrincipal: async (_request, callback) => callback(),
    verifyRequest: async () => true,
    rateLimit: async () => true,
    authorizer: { resolvePrincipal: async () => principal },
    ...overrides
  };
  return { handler: createEditorHttpHandler({ repository, security }), calls };
}

function request(method, path = "/api/editor", body, headers = {}) {
  return new Request("https://qamariya.test" + path, {
    method,
    headers: {
      "x-request-id": "request-0001",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...headers
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
  });
}

test("authenticated read/list and missing page", async () => {
  const { handler } = setup();
  assert.equal((await handler(request("GET"))).status, 200);
  assert.equal((await handler(request("GET", "/api/editor?id=page-home"))).status, 200);
  assert.equal((await handler(request("GET", "/api/editor?id=missing"))).status, 404);
});

test("editor responses are non-cacheable, vary by origin and always carry a traceable request ID", async () => {
  const { handler } = setup();
  const response = await handler(request("GET", "/api/editor", undefined, { "x-request-id": "bad id" }));
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.equal(response.headers.get("pragma"), "no-cache");
  assert.equal(response.headers.get("vary"), "Origin");
  assert.match(response.headers.get("x-request-id") ?? "", /^[0-9a-f-]{36}$/i);
});

test("mutations require editor role and AAL2", async () => {
  assert.equal((await setup({ id: "viewer", roles: ["viewer"], authenticated: true, assuranceLevel: "aal2" }).handler(request("POST", "/api/editor", { document }))).status, 403);
  assert.equal((await setup({ id: "editor", roles: ["editor"], authenticated: true, assuranceLevel: "aal1" }).handler(request("POST", "/api/editor", { document }))).status, 403);
});

test("rejects malformed principals, non-boolean authentication and unknown role claims", async () => {
  for (const principal of [
    { id: "editor", roles: [], authenticated: true, assuranceLevel: "aal2" },
    { id: "editor", roles: ["editor", "root"], authenticated: true, assuranceLevel: "aal2" },
    { id: "editor", roles: ["editor"], authenticated: true, assuranceLevel: "aal3" },
    { id: "editor", roles: ["editor"], authenticated: true, assuranceLevel: "aal1".repeat(100) },
    { id: "editor", roles: ["editor"], authenticated: "true", assuranceLevel: "aal2" },
    { id: "editor", roles: ["editor"], authenticated: 1, assuranceLevel: "aal2" }
  ]) {
    const { handler, calls } = setup(principal);
    const response = await handler(request("POST", "/api/editor", { document }));
    assert.equal(response.status, 403);
    assert.equal(calls.length, 0);
  }
});

test("creates and updates with the trusted actor identity", async () => {
  const { handler, calls } = setup();
  assert.equal((await handler(request("POST", "/api/editor", { document }))).status, 201);
  assert.equal((await handler(request("PUT", "/api/editor", { id: "page-home", document, expectedVersion: 1 }))).status, 200);
  assert.equal(calls[0].context.actorId, "editor-1");
  assert.equal(calls[1].context.requestId, "request-0001");
});

test("rejects invalid page documents before repository writes", async () => {
  const { handler, calls } = setup();
  assert.equal((await handler(request("POST", "/api/editor", { document: { ...document, nodes: [] } }))).status, 422);
  assert.equal(calls.length, 0);
});

test("maps oversized serialized documents to a validation response", async () => {\n  const { handler, calls } = setup();\n  const huge = { ...document, nodes: Array.from({ length: 210 }, (_, index) => ({ id: "paragraph-" + index, type: "paragraph", props: {}, content: { en: "x".repeat(5000) } })) };\n  const response = await handler(request("POST", "/api/editor", { document: huge }));\n  assert.equal(response.status, 422); assert.equal((await response.json()).error.code, "EDITOR_VALIDATION_FAILED"); assert.equal(calls.length, 0);\n});\ntest("rejects unsupported, repeated and malformed query parameters", async () => {
  const { handler } = setup();
  assert.equal((await handler(request("GET", "/api/editor?id=page-home&id=page-home"))).status, 400);
  assert.equal((await handler(request("GET", "/api/editor?unknown=1"))).status, 400);
  assert.equal((await handler(request("GET", "/api/editor?limit=101"))).status, 400);
  assert.equal((await handler(request("GET", "/api/editor?id=../secret"))).status, 400);
});

test("validates list query and preserves bounded search input", async () => {
  const { handler, calls } = setup();
  assert.equal((await handler(request("GET", "/api/editor?limit=25&cursor=10&search=home"))).status, 200);
  assert.deepEqual(calls[0].query, { limit: 25, cursor: "10", search: "home" });
});

test("rejects incorrect JSON media types and malformed JSON", async () => {
  const { handler } = setup();
  assert.equal((await handler(request("POST", "/api/editor", "{}", { "content-type": "application/jsonp" }))).status, 400);
  assert.equal((await handler(request("POST", "/api/editor", "{broken"))).status, 400);
});

test("rate limits requests with a retry hint", async () => {
  const { handler } = setup(undefined, { rateLimit: async () => false });
  const response = await handler(request("GET"));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "30");
  assert.equal((await response.json()).error.code, "EDITOR_RATE_LIMITED");
});

test("rejects principals without a stable actor identity", async () => {
  const { handler } = setup({ roles: ["editor"], authenticated: true, assuranceLevel: "aal2" });
  assert.equal((await handler(request("POST", "/api/editor", { document }))).status, 403);
});

test("returns a safe method response for unsupported verbs", async () => {
  const { handler } = setup();
  const response = await handler(request("DELETE"));
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, POST, PUT");
});
