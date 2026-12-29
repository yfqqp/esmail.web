import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresAiRuntime } from "../lib/ai/postgres-runtime.mjs";

const NOW = 1_800_000_000_000;
const env = {
  OPENAI_API_KEY: "sk-" + "x".repeat(40),
  ANTHROPIC_API_KEY: "sk-ant-" + "y".repeat(40),
  AI_OPENAI_MODEL: "configured-openai-model",
  AI_ANTHROPIC_MODEL: "configured-anthropic-model",
  AI_TASK_POLICY_JSON: JSON.stringify({
    "draft-content": { enabled: true, maxOutputTokens: 512 },
    translate: { enabled: true, maxOutputTokens: 512 },
    summarize: { enabled: true, maxOutputTokens: 512 },
    "seo-metadata": { enabled: true, maxOutputTokens: 512 }
  })
};
const payload = { locale: "ar", task: "draft-content", input: "اكتب وصفاً للمشروع" };

function poolHarness({ count = 0, oldest = null, failAt = null } = {}) {
  const calls = [];
  let releaseCount = 0;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (failAt && sql.includes(failAt)) throw new Error("postgres://private-password");
      if (sql.startsWith("SELECT COUNT")) {
        return { rows: [{ event_count: count, oldest_event: oldest }] };
      }
      return { rows: [], rowCount: 0 };
    },
    release() { releaseCount += 1; }
  };
  return {
    calls,
    get releaseCount() { return releaseCount; },
    async connect() { return client; },
    async query(sql, values = []) { calls.push({ sql, values }); return { rowCount: 0 }; }
  };
}

function makeRuntime({ count = 0, oldest = null, fail = false, verified = true, principal = true } = {}) {
  const pool = poolHarness({ count, oldest, failAt: fail ? "COUNT" : null });
  const events = [];
  const adapters = {
    openai: {
      async generate() {
        events.push("provider:openai");
        return { text: "تم إنشاء المسودة" };
      }
    },
    anthropic: {
      async generate() {
        events.push("provider:anthropic");
        return { text: "مسودة بديلة" };
      }
    }
  };
  const authorizer = {
    async resolvePrincipal({ request } = {}) {
      events.push({ type: "principal", request, actorHeader: request?.headers.get("x-test-actor") });
      return principal
        ? { id: "trusted-owner-id", roles: ["owner"], authenticated: true, assuranceLevel: "aal2" }
        : null;
    }
  };
  const audit = {
    async record(event) {
      events.push({ type: "audit", actorId: event.actorId, inputCharacters: event.inputCharacters });
    }
  };
  const runtime = createPostgresAiRuntime({
    pool, env, authorizer, adapters, audit,
    verifyRequest: async () => verified,
    clock: () => NOW,
    timeoutMs: 1000
  });
  return { ...runtime, pool, events };
}

function makeRequest(body = payload) {
  return new Request("https://qamariya.test/api/ai/generate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://qamariya.test",
      "x-test-actor": "untrusted-header-value"
    },
    body: JSON.stringify(body)
  });
}

test("composes request verifier, trusted principal, PostgreSQL limiter, provider and audit", async () => {
  const h = makeRuntime();
  const response = await h.handler.POST(makeRequest());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    data: { text: "تم إنشاء المسودة", provider: "openai", model: "configured-openai-model", usedFallback: false }
  });
  const sql = h.pool.calls.map((call) => call.sql);
  assert.deepEqual(sql.map((value) => value === "BEGIN" ? "BEGIN" : value === "COMMIT" ? "COMMIT" : value.includes("pg_advisory_xact_lock") ? "LOCK" : value.startsWith("SELECT") ? "SELECT" : value.startsWith("DELETE") ? "DELETE" : value.startsWith("INSERT") ? "INSERT" : "UNKNOWN"),
    ["BEGIN", "LOCK", "DELETE", "SELECT", "INSERT", "COMMIT"]);
  const lock = h.pool.calls.find((call) => call.sql.includes("pg_advisory_xact_lock"));
  assert.deepEqual(lock.values, [JSON.stringify(["trusted-owner-id", "draft-content"])]);
  assert.equal(h.events[0].type, "principal");
  assert.equal(h.events[0].request.method, "POST");
  assert.equal(h.events[0].actorHeader, "untrusted-header-value");
  assert.equal(h.events[1], "provider:openai");
  assert.deepEqual(h.events[2], { type: "audit", actorId: "trusted-owner-id", inputCharacters: payload.input.length });
  assert.equal(h.pool.releaseCount, 1);
});

test("returns 429 with Retry-After and never calls a provider when the shared window is full", async () => {
  const h = makeRuntime({ count: 12, oldest: new Date(NOW - 30_000) });
  const response = await h.handler.POST(makeRequest());
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "30");
  assert.equal(h.events.some((event) => typeof event === "string" && event.startsWith("provider:")), false);
  assert.equal(h.pool.calls.some((call) => call.sql.startsWith("INSERT")), false);
});

test("fails closed with sanitized 503 when PostgreSQL cannot make a rate decision", async () => {
  const h = makeRuntime({ fail: true });
  const response = await h.handler.POST(makeRequest());
  assert.equal(response.status, 503);
  assert.equal((await response.text()).includes("private-password"), false);
  assert.equal(h.events.some((event) => typeof event === "string" && event.startsWith("provider:")), false);
  assert.equal(h.pool.calls.at(-1).sql, "ROLLBACK");
});

test("rejects unverified requests before principal resolution or database access", async () => {
  const h = makeRuntime({ verified: false });
  const response = await h.handler.POST(makeRequest());
  assert.equal(response.status, 403);
  assert.equal(h.events.length, 0);
  assert.equal(h.pool.calls.length, 0);
});

test("rejects caller-supplied actor IDs before opening a database connection", async () => {
  const h = makeRuntime();
  const response = await h.handler.POST(makeRequest({ ...payload, actorId: "attacker-controlled" }));
  assert.equal(response.status, 400);
  assert.equal(h.pool.calls.length, 0);
  assert.equal(h.events.some((event) => typeof event === "string" && event.startsWith("provider:")), false);
});

test("requires a trusted authenticated AAL2 owner/admin principal before rate limiting", async () => {
  const h = makeRuntime({ principal: false });
  const response = await h.handler.POST(makeRequest());
  assert.equal(response.status, 400);
  assert.equal(h.pool.calls.length, 0);
  assert.equal(h.events.some((event) => typeof event === "string" && event.startsWith("provider:")), false);
});

test("composition is side-effect free and does not connect to PostgreSQL", () => {
  let connections = 0;
  const pool = {
    async connect() { connections += 1; throw new Error("unexpected connection"); },
    async query() { throw new Error("unexpected query"); }
  };
  const runtime = createPostgresAiRuntime({
    pool, env,
    authorizer: { async resolvePrincipal() { return null; } },
    adapters: {},
    audit: { async record() {} },
    verifyRequest() { return true; }
  });
  assert.equal(connections, 0);
  assert.equal(typeof runtime.handler.POST, "function");
});

test("rejects incomplete infrastructure rather than falling back to memory or no-op adapters", () => {
  assert.throws(() => createPostgresAiRuntime({}), /PostgreSQL pool/);
  const pool = poolHarness();
  assert.throws(() => createPostgresAiRuntime({
    pool, env, authorizer: {}, adapters: {}, audit: { record() {} }, verifyRequest() {}
  }), /authorizer/);
  assert.throws(() => createPostgresAiRuntime({
    pool, env, authorizer: { resolvePrincipal() {} }, adapters: {}, audit: {}, verifyRequest() {}
  }), /audit writer/);
});
