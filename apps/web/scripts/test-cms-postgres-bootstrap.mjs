import assert from "node:assert/strict";
import test from "node:test";
import { configurePostgresCmsRuntime } from "../lib/cms/cms-postgres-runtime-bootstrap.ts";
import { createConfiguredCmsRouteAdapter } from "../lib/cms/cms-runtime-provider.mjs";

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

test("PostgreSQL bootstrap installs reusable admin and public handlers without eager database access", async () => {
  const pool = fakePool();
  let sessions = 0;
  let publicLimits = 0;
  configurePostgresCmsRuntime({
    pool,
    security: {
      allowedOrigins: ["https://cms.qamariya.test"],
      resolveSession: async () => {
        sessions++;
        return { id: "owner-1", roles: ["owner"], authenticated: true, assuranceLevel: "aal2" };
      },
      verifyCsrf: async () => true,
      consumeRateLimit: async () => true
    },
    publicRateLimit: async request => { publicLimits++; return request.method === "GET"; }
  });
  assert.equal(pool.calls.length, 0);
  const routes = createConfiguredCmsRouteAdapter();
  const admin = await routes.admin.GET(new Request("https://cms.qamariya.test/api/cms?type=project", {
    headers: { origin: "https://cms.qamariya.test" }
  }));
  assert.equal(admin.status, 200);
  assert.deepEqual(await admin.json(), { data: { items: [], total: 0, nextCursor: null } });
  const published = await routes.public.GET(new Request("https://cms.qamariya.test/api/content?locale=en&type=project"));
  assert.equal(published.status, 200);
  assert.deepEqual(await published.json(), { data: { items: [], total: 0, nextCursor: null } });
  assert.equal(sessions, 1);
  assert.equal(publicLimits, 1);
  assert.equal(pool.calls.length, 4);
});
