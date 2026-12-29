import assert from "node:assert/strict";
import test from "node:test";
import { createEditorRequestSecurity } from "../lib/editor/editor-request-security.mjs";
import { createEditorHttpHandler } from "../lib/editor/editor-http-handler.mjs";

const principal = Object.freeze({ id: "editor-1", roles: ["editor"], authenticated: true, assuranceLevel: "aal2" });
const request = (method = "GET", headers = {}, body) => new Request("https://editor.example.test/api/editor", {
  method, headers, ...(body === undefined ? {} : { body })
});

function setup(overrides = {}) {
  const calls = [];
  const security = createEditorRequestSecurity({
    allowedOrigins: ["https://editor.example.test"],
    resolveSession: async () => principal,
    verifyCsrf: async () => true,
    consumeRateLimit: async ({ principal: actor }) => { calls.push(actor.id); return true; },
    ...overrides
  });
  return { security, calls };
}

test("requires explicit session, CSRF, rate-limit and trusted-origin configuration", () => {
  assert.throws(() => createEditorRequestSecurity({}), /adapters are required/);
  assert.throws(() => createEditorRequestSecurity({
    resolveSession: async () => principal, verifyCsrf: async () => true,
    consumeRateLimit: async () => true, allowedOrigins: []
  }), /trusted editor origin/);
  assert.throws(() => createEditorRequestSecurity({
    resolveSession: async () => principal, verifyCsrf: async () => true,
    consumeRateLimit: async () => true, allowedOrigins: ["http://editor.example.test"]
  }), /HTTPS/);
  assert.throws(() => createEditorRequestSecurity({
    resolveSession: async () => principal, verifyCsrf: async () => true,
    consumeRateLimit: async () => true, allowedOrigins: ["https://user:pass@editor.example.test"]
  }), /bare HTTP/);
});

test("resolves one immutable principal only inside the request scope", async () => {
  const { security } = setup();
  assert.equal(await security.authorizer.resolvePrincipal(), null);
  const result = await security.withPrincipal(request(), async () => ({
    verified: await security.verifyRequest(),
    resolved: await security.authorizer.resolvePrincipal()
  }));
  assert.equal(result.verified, true);
  assert.deepEqual(result.resolved, principal);
  assert.equal(Object.isFrozen(result.resolved), true);
  assert.equal(Object.isFrozen(result.resolved.roles), true);
  assert.equal(await security.authorizer.resolvePrincipal(), null);
});

test("fails closed for malformed, unauthenticated and unsupported principals", async () => {
  const invalid = [
    null,
    { ...principal, authenticated: false },
    { ...principal, authenticated: "true" },
    { ...principal, roles: [] },
    { ...principal, roles: ["editor", "root"] },
    { ...principal, roles: [1] },
    { ...principal, id: "x".repeat(257) },
    { ...principal, assuranceLevel: "aal3" }
  ];
  for (const candidate of invalid) {
    const { security } = setup({ resolveSession: async () => candidate });
    assert.equal(await security.withPrincipal(request(), () => security.verifyRequest()), false);
  }
});

test("requires an exact trusted same-origin Origin for unsafe requests", async () => {
  const { security } = setup();
  for (const headers of [
    { origin: "https://evil.example" },
    { origin: "https://editor.example.test.attacker.invalid" },
    { origin: "https://editor.example.test", "sec-fetch-site": "cross-site" },
    { "sec-fetch-site": "cross-site" }
  ]) {
    assert.equal(await security.withPrincipal(request("POST", {
      "content-type": "application/json", ...headers
    }), () => security.verifyRequest()), false);
  }
  assert.equal(await security.withPrincipal(request("POST", {
    origin: "https://editor.example.test", "content-type": "application/json"
  }), () => security.verifyRequest()), true);
});

test("requires exact JSON content type and a successful CSRF verifier for mutations", async () => {
  let csrfCalls = 0;
  const { security } = setup({ verifyCsrf: async () => { csrfCalls++; return false; } });
  for (const contentType of ["text/plain", "application/jsonp", "application/x-www-form-urlencoded"]) {
    assert.equal(await security.withPrincipal(request("POST", {
      origin: "https://editor.example.test", "content-type": contentType
    }), () => security.verifyRequest()), false);
  }
  assert.equal(await security.withPrincipal(request("PUT", {
    origin: "https://editor.example.test", "content-type": "application/json; charset=utf-8"
  }), () => security.verifyRequest()), false);
  assert.equal(csrfCalls, 1);
});

test("allows safe same-origin reads without CSRF but rejects cross-site fetch metadata", async () => {
  const { security } = setup({ verifyCsrf: async () => { throw new Error("must not run"); } });
  assert.equal(await security.withPrincipal(request(), () => security.verifyRequest()), true);
  assert.equal(await security.withPrincipal(request("GET", { "sec-fetch-site": "cross-site" }), () => security.verifyRequest()), false);
  assert.equal(await security.withPrincipal(request("GET", { origin: "https://evil.example" }), () => security.verifyRequest()), false);
});

test("rate limits only a verified request principal and fails closed on backend errors", async () => {
  const { security, calls } = setup();
  assert.equal(await security.withPrincipal(request(), () => security.rateLimit(request())), true);
  assert.deepEqual(calls, ["editor-1"]);
  const failing = setup({ consumeRateLimit: async () => { throw new Error("backend unavailable"); } }).security;
  assert.equal(await failing.withPrincipal(request(), () => failing.rateLimit(request())), false);
  assert.equal(await failing.rateLimit(request()), false);
});

test("keeps request principals isolated across concurrent requests", async () => {
  const { security } = setup({ resolveSession: async req => ({ ...principal, id: req.headers.get("x-actor") }) });
  const results = await Promise.all(["actor-a", "actor-b"].map(id =>
    security.withPrincipal(request("GET", { "x-actor": id }), async () => {
      await new Promise(resolve => setTimeout(resolve, id === "actor-a" ? 8 : 1));
      return (await security.authorizer.resolvePrincipal())?.id;
    })
  ));
  assert.deepEqual(results, ["actor-a", "actor-b"]);
});

test("binds editor HTTP authorization to the same verified request context", async () => {
  const { security } = setup();
  const document = {
    id: "page-secure-1", slug: "secure-editor-page", status: "draft", version: 1,
    nodes: [{ id: "heading", type: "heading", props: { level: 1 }, content: { en: "Secure" } }]
  };
  const writes = [];
  const handler = createEditorHttpHandler({
    repository: {
      async list() { return { items: [], total: 0, nextCursor: null }; },
      async getById() { return null; },
      async create(value, context) { writes.push({ value, context }); return value; },
      async update() { throw new Error("not expected"); }
    },
    security
  });
  const allowed = await security.withPrincipal(request("POST", {
    origin: "https://editor.example.test", "content-type": "application/json"
  }), () => handler(request("POST", {
    origin: "https://editor.example.test", "content-type": "application/json",
    "x-request-id": "editor-request-0001"
  }, JSON.stringify({ document }))));
  assert.equal(allowed.status, 201);
  assert.equal(writes[0].context.actorId, "editor-1");
  const denied = await security.withPrincipal(request("POST", {
    origin: "https://attacker.example", "content-type": "application/json"
  }), () => handler(request("POST", {
    origin: "https://attacker.example", "content-type": "application/json"
  }, JSON.stringify({ document }))));
  assert.equal(denied.status, 403);
  assert.equal(writes.length, 1);
});

test("does not share state between independent adapter instances", async () => {
  const first = setup().security;
  const second = setup({ resolveSession: async () => ({ ...principal, id: "second" }) }).security;
  const result = await first.withPrincipal(request(), async () => ({
    first: (await first.authorizer.resolvePrincipal())?.id,
    second: await second.authorizer.resolvePrincipal()
  }));
  assert.deepEqual(result, { first: "editor-1", second: null });
});


test("fails closed when session, CSRF or rate-limit adapters throw or deny", async () => {
  const sessionFailure = setup({ resolveSession: async () => { throw new Error("session backend detail"); } }).security;
  assert.equal(await sessionFailure.withPrincipal(request(), () => sessionFailure.verifyRequest()), false);

  const csrfFailure = setup({ verifyCsrf: async () => { throw new Error("csrf backend detail"); } }).security;
  assert.equal(await csrfFailure.withPrincipal(request("POST", {
    origin: "https://editor.example.test", "content-type": "application/json"
  }), () => csrfFailure.verifyRequest()), false);

  const limiterDenial = setup({ consumeRateLimit: async () => false }).security;
  assert.equal(await limiterDenial.withPrincipal(request(), () => limiterDenial.rateLimit(request())), false);
});

test("rejects malformed and insecure configured origins before serving requests", () => {
  for (const origin of ["https://editor.example.test/path", "https://user:pass@editor.example.test", "https://editor.example.test?x=1", "ftp://editor.example.test"]) {
    assert.throws(() => setup({ allowedOrigins: [origin] }), /bare HTTP\(S\) origins/);
  }
});
