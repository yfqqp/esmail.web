import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresCmsHandler, createPostgresCmsPublicHandler } from "../lib/cms/postgres-runtime.ts";

function fakePool() {
  const calls = [];
  const query = async (sql, values = []) => {
      calls.push({ sql, values });
      if (/SELECT count\\(\\*\\)/i.test(sql)) return { rows: [{ total: 0 }] };
      return { rows: [] };
    };
  return {
    calls,
    query,
    async connect() {
      return { query, release() {} };
    }
  };
}

test("admin PostgreSQL runtime composes the repository and request security without opening a connection", async () => {
  const pool = fakePool();
  let sessionCalls = 0;
  let csrfCalls = 0;
  let limiterCalls = 0;
  const handler = createPostgresCmsHandler({
    pool,
    security: {
      allowedOrigins: ["https://cms.qamariya.test"],
      resolveSession: async () => {
        sessionCalls++;
        return { id: "editor-1", roles: ["editor"], authenticated: true, assuranceLevel: "aal1" };
      },
      verifyCsrf: async () => { csrfCalls++; return true; },
      consumeRateLimit: async ({ principal }) => { limiterCalls++; return principal.id === "editor-1"; }
    }
  });

  assert.equal(pool.calls.length, 0, "composition must not query or connect eagerly");
  const response = await handler(new Request("https://cms.qamariya.test/api/cms?type=project&status=draft", {
    headers: { origin: "https://cms.qamariya.test" }
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { items: [], total: 0, nextCursor: null } });
  assert.equal(sessionCalls, 1);
  assert.equal(csrfCalls, 0, "safe reads do not require CSRF");
  assert.equal(limiterCalls, 1);
  assert.equal(pool.calls.length, 2, "listing uses bounded page and count queries");
  assert.match(pool.calls[0].sql, /qamariya_cms_documents/);
  assert.deepEqual(pool.calls[0].values.slice(0, 3), ["project", "draft", null]);
});

test("admin PostgreSQL runtime rejects unverified sessions before touching the database", async () => {
  const pool = fakePool();
  const handler = createPostgresCmsHandler({
    pool,
    security: {
      allowedOrigins: ["https://cms.qamariya.test"],
      resolveSession: async () => null,
      verifyCsrf: async () => true,
      consumeRateLimit: async () => true
    }
  });
  const response = await handler(new Request("https://cms.qamariya.test/api/cms", {
    headers: { origin: "https://cms.qamariya.test" }
  }));
  assert.equal(response.status, 403);
  assert.equal(pool.calls.length, 0);
});

test("public PostgreSQL runtime is read-only and requires its own explicit limiter", async () => {
  const pool = fakePool();
  let limitCalls = 0;
  const handler = createPostgresCmsPublicHandler({
    pool,
    publicRateLimit: async request => {
      limitCalls++;
      return request.method === "GET";
    }
  });
  assert.equal(pool.calls.length, 0, "public composition must not query eagerly");
  const response = await handler(new Request("https://qamariya.test/api/content?type=project&locale=en"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { items: [], total: 0, nextCursor: null } });
  assert.equal(limitCalls, 1);
  assert.equal(pool.calls.length, 2);
  assert.deepEqual(pool.calls[0].values.slice(0, 3), ["project", "published", "en"]);
  assert.match(pool.calls[0].sql, /status = \$2/);
});

test("public PostgreSQL runtime refuses requests when its limiter denies access", async () => {
  const pool = fakePool();
  const handler = createPostgresCmsPublicHandler({ pool, publicRateLimit: async () => false });
  const response = await handler(new Request("https://qamariya.test/api/content?type=project&locale=en"));
  assert.equal(response.status, 429);
  assert.equal(pool.calls.length, 0);
});
