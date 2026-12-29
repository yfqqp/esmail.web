import assert from "node:assert/strict";
import test from "node:test";
import { createCmsNextRouteAdapter } from "../lib/cms/cms-next-route-adapter.mjs";

const request = (method = "GET", path = "/api/cms") =>
  new Request("https://qamariya.example" + path, { method });

test("requires explicit admin and public runtime resolvers", () => {
  assert.throws(() => createCmsNextRouteAdapter({}), /runtime resolvers are required/);
  assert.throws(() => createCmsNextRouteAdapter({ getAdminHandler() {} }), /runtime resolvers are required/);
});

test("delegates admin methods to a request-resolved handler without consuming the request", async () => {
  const seen = [];
  const adapter = createCmsNextRouteAdapter({
    getAdminHandler: async req => async incoming => {
      seen.push([req, incoming, await incoming.text()]);
      return new Response("admin", { status: 202 });
    },
    getPublicHandler: async () => async () => new Response("public")
  });
  const req = new Request("https://qamariya.example/api/cms", {
    method: "POST", body: '{"document":{"id":"draft-1"}}'
  });
  const response = await adapter.admin.POST(req);
  assert.equal(response.status, 202);
  assert.equal(await response.text(), "admin");
  assert.equal(seen.length, 1);
  assert.equal(seen[0][0], req);
  assert.equal(seen[0][1], req);
  assert.equal(seen[0][2], '{"document":{"id":"draft-1"}}');
});

test("resolves runtime per request and does not retain one request's handler", async () => {
  const actors = [];
  const adapter = createCmsNextRouteAdapter({
    getAdminHandler: req => async () => {
      actors.push(req.headers.get("x-actor"));
      return Response.json({ actor: req.headers.get("x-actor") });
    },
    getPublicHandler: async () => async () => Response.json({ ok: true })
  });
  const [a, b] = await Promise.all(["a", "b"].map(actor =>
    adapter.admin.GET(new Request("https://qamariya.example/api/cms", { headers: { "x-actor": actor } }))
  ));
  assert.deepEqual(await a.json(), { actor: "a" });
  assert.deepEqual(await b.json(), { actor: "b" });
  assert.deepEqual(actors.sort(), ["a", "b"]);
});

test("returns a fail-closed 503 when runtime is missing, throws or returns an invalid handler", async () => {
  const cases = [
    { getAdminHandler: async () => null, getPublicHandler: async () => null },
    { getAdminHandler: async () => { throw new Error("secret connection string"); }, getPublicHandler: async () => async () => new Response() },
    { getAdminHandler: async () => async () => ({}), getPublicHandler: async () => async () => new Response() }
  ];
  for (const resolvers of cases) {
    const adapter = createCmsNextRouteAdapter(resolvers);
    const response = await adapter.admin.GET(request());
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
    assert.equal(response.headers.get("retry-after"), "30");
    assert.doesNotMatch(await response.text(), /secret connection string/);
  }
});

test("returns explicit method allowlists without initializing runtime", async () => {
  let resolutions = 0;
  const adapter = createCmsNextRouteAdapter({
    getAdminHandler: async () => { resolutions++; return async () => new Response(); },
    getPublicHandler: async () => { resolutions++; return async () => new Response(); }
  });
  const admin = await adapter.admin.GET(request("DELETE"));
  const publicResponse = await adapter.public.GET(request("POST", "/api/content"));
  assert.equal(admin.status, 405);
  assert.equal(admin.headers.get("allow"), "GET, POST, PATCH");
  assert.equal(publicResponse.status, 405);
  assert.equal(publicResponse.headers.get("allow"), "GET");
  assert.equal(resolutions, 0);
});

test("keeps the public route read-only and delegates it to the public handler", async () => {
  const calls = [];
  const adapter = createCmsNextRouteAdapter({
    getAdminHandler: async () => async () => new Response("admin"),
    getPublicHandler: async req => async incoming => {
      calls.push([req.url, incoming.method]);
      return new Response("published-only", { headers: { "cache-control": "no-store" } });
    }
  });
  const response = await adapter.public.GET(request("GET", "/api/content?locale=ar"));
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "published-only");
  assert.deepEqual(calls, [["https://qamariya.example/api/content?locale=ar", "GET"]]);
});

test("does not accept non-Response results from the runtime handler", async () => {
  const adapter = createCmsNextRouteAdapter({
    getAdminHandler: async () => async () => ({ status: 200 }),
    getPublicHandler: async () => async () => new Response()
  });
  assert.equal((await adapter.admin.GET(request())).status, 503);
});
