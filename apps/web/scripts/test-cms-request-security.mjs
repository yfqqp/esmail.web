import assert from "node:assert/strict";
import test from "node:test";
import { createCmsRequestSecurity } from "../lib/cms/cms-request-security.mjs";
import { createCmsHttpHandler } from "../lib/cms/cms-http-handler.mjs";

const principal = Object.freeze({ id: "editor-1", roles: ["editor"], authenticated: true, assuranceLevel: "aal1" });
const request = (method = "GET", headers = {}) => new Request("https://cms.example.test/api/cms", { method, headers });

function setup(overrides = {}) {
  const calls = [];
  const security = createCmsRequestSecurity({
    allowedOrigins: ["https://cms.example.test"],
    resolveSession: async () => principal,
    verifyCsrf: async () => true,
    consumeRateLimit: async ({ principal: actor }) => { calls.push(actor.id); return true; },
    ...overrides
  });
  return { security, calls };
}

test("requires explicit session, CSRF, rate-limit and trusted-origin configuration", () => {
  assert.throws(() => createCmsRequestSecurity({}), /adapters are required/);
  assert.throws(() => createCmsRequestSecurity({
    resolveSession: async () => principal, verifyCsrf: async () => true,
    consumeRateLimit: async () => true, allowedOrigins: []
  }), /trusted CMS origin/);
  assert.throws(() => createCmsRequestSecurity({
    resolveSession: async () => principal, verifyCsrf: async () => true,
    consumeRateLimit: async () => true, allowedOrigins: ["http://cms.example.test"]
  }), /HTTPS/);
});

test("resolves and exposes one immutable principal only inside the request scope", async () => {
  const { security } = setup();
  assert.equal(await security.authorizer.resolvePrincipal(), null);
  const result = await security.withPrincipal(request(), async () => ({
    verified: await security.verifyRequest(),
    resolved: await security.authorizer.resolvePrincipal()
  }));
  assert.equal(result.verified, true);
  assert.deepEqual(result.resolved, principal);
  assert.equal(Object.isFrozen(result.resolved), true);
  assert.equal(await security.authorizer.resolvePrincipal(), null);
});

test("fails closed for missing, invalid or unauthenticated sessions", async () => {
  for (const resolveSession of [async () => null, async () => ({ ...principal, authenticated: false }), async () => ({ ...principal, roles: ["root"] }), async () => ({ ...principal, id: "x".repeat(257) })]) {
    const { security } = setup({ resolveSession });
    const allowed = await security.withPrincipal(request(), () => security.verifyRequest());
    assert.equal(allowed, false);
  }
});

test("requires a trusted same-origin Origin header for unsafe requests", async () => {
  const { security } = setup();
  for (const headers of [
    { origin: "https://evil.example" },
    { origin: "https://cms.example.test.attacker.invalid" },
    { origin: "https://cms.example.test", "sec-fetch-site": "cross-site" },
    { "sec-fetch-site": "cross-site" }
  ]) {
    const allowed = await security.withPrincipal(request("POST", { "content-type": "application/json", ...headers }), () => security.verifyRequest());
    assert.equal(allowed, false);
  }
});

test("requires JSON and a successful CSRF verifier for mutations", async () => {
  let csrfCalls = 0;
  const { security } = setup({ verifyCsrf: async () => { csrfCalls++; return false; } });
  const noJson = await security.withPrincipal(request("POST", { origin: "https://cms.example.test" }), () => security.verifyRequest());
  assert.equal(noJson, false);
  const badCsrf = await security.withPrincipal(request("PATCH", { origin: "https://cms.example.test", "content-type": "application/json" }), () => security.verifyRequest());
  assert.equal(badCsrf, false);
  const jsonp = await security.withPrincipal(request("POST", { origin: "https://cms.example.test", "content-type": "application/jsonp" }), () => security.verifyRequest());
  assert.equal(jsonp, false);
  assert.equal(csrfCalls, 1);
});

test("allows safe same-origin reads without CSRF while rejecting cross-site fetches", async () => {
  const { security } = setup();
  assert.equal(await security.withPrincipal(request(), () => security.verifyRequest()), true);
  assert.equal(await security.withPrincipal(request("GET", { "sec-fetch-site": "cross-site" }), () => security.verifyRequest()), false);
});

test("rate limits the same authenticated principal and fails closed on limiter errors", async () => {
  const { security, calls } = setup();
  const allowed = await security.withPrincipal(request(), () => security.rateLimit(request()));
  assert.equal(allowed, true);
  assert.deepEqual(calls, ["editor-1"]);
  const failing = setup({ consumeRateLimit: async () => { throw new Error("backend unavailable"); } }).security;
  assert.equal(await failing.withPrincipal(request(), () => failing.rateLimit(request())), false);
});

test("does not leak request identity across concurrent requests", async () => {
  const { security } = setup({ resolveSession: async req => ({ ...principal, id: req.headers.get("x-actor") }) });
  const [a, b] = await Promise.all(["actor-a", "actor-b"].map(id =>
    security.withPrincipal(request("GET", { "x-actor": id }), async () => {
      await new Promise(resolve => setTimeout(resolve, id === "actor-a" ? 8 : 1));
      return (await security.authorizer.resolvePrincipal())?.id;
    })
  ));
  assert.equal(a, "actor-a");
  assert.equal(b, "actor-b");
});

test("binds the HTTP boundary and service authorizer to the same verified request principal", async () => {
  const security = createCmsRequestSecurity({
    allowedOrigins: ["https://cms.example.test"],
    resolveSession: async () => principal,
    verifyCsrf: async () => true,
    consumeRateLimit: async ({ principal: actor }) => actor.id === "editor-1"
  });
  let observedPrincipal = null;
  const handler = createCmsHttpHandler({
    service: {
      async list() {
        observedPrincipal = await security.authorizer.resolvePrincipal();
        return { items: [], total: 0, nextCursor: null };
      },
      async getById() {}, async listVersions() {}, async getAuditTrail() {},
      async createDraft() {}, async importDrafts() {}, async saveDraft() {},
      async submitForReview() {}, async withdrawFromReview() {}, async publish() {},
      async archive() {}, async restoreArchived() {}, async restoreVersion() {}
    },
    withPrincipal: security.withPrincipal,
    verifyRequest: security.verifyRequest,
    rateLimit: security.rateLimit
  });
  const response = await handler(new Request("https://cms.example.test/api/cms", {
    headers: { origin: "https://cms.example.test" }
  }));
  assert.equal(response.status, 200);
  assert.equal(observedPrincipal.id, "editor-1");
  assert.equal(await security.authorizer.resolvePrincipal(), null);
  const denied = await handler(new Request("https://cms.example.test/api/cms", {
    headers: { origin: "https://attacker.example" }
  }));
  assert.equal(denied.status, 403);
});

test("keeps separate security adapter instances isolated from each other", async () => {
  const first = setup().security;
  const second = setup({ resolveSession: async () => ({ ...principal, id: "other-instance" }) }).security;
  const seen = await first.withPrincipal(request(), async () => ({
    first: (await first.authorizer.resolvePrincipal())?.id,
    second: await second.authorizer.resolvePrincipal()
  }));
  assert.equal(seen.first, "editor-1");
  assert.equal(seen.second, null);
});


test("fails closed when session, CSRF or rate-limit adapters throw or deny", async () => {
  const sessionFailure = setup({ resolveSession: async () => { throw new Error("session backend detail"); } }).security;
  assert.equal(await sessionFailure.withPrincipal(request(), () => sessionFailure.verifyRequest()), false);

  const csrfFailure = setup({ verifyCsrf: async () => { throw new Error("csrf backend detail"); } }).security;
  assert.equal(await csrfFailure.withPrincipal(request("POST", {
    origin: "https://cms.example.test", "content-type": "application/json"
  }), () => csrfFailure.verifyRequest()), false);

  const limiterDenial = setup({ consumeRateLimit: async () => false }).security;
  assert.equal(await limiterDenial.withPrincipal(request(), () => limiterDenial.rateLimit(request())), false);
});

test("rejects malformed and insecure configured origins before serving requests", () => {
  for (const origin of ["https://cms.example.test/path", "https://user:pass@cms.example.test", "https://cms.example.test?x=1", "ftp://cms.example.test"]) {
    assert.throws(() => setup({ allowedOrigins: [origin] }), /bare HTTP\(S\) origins/);
  }
});
