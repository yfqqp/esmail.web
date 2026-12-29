import assert from "node:assert/strict";
import test from "node:test";
import { createConfiguredCmsRouteAdapter, configureCmsRuntimeResolvers, getCmsRuntimeResolvers } from "../lib/cms/cms-runtime-provider.mjs";

test("configured route adapter is fail-closed before trusted runtime installation", async () => {
  const adapter = createConfiguredCmsRouteAdapter();
  const response = await adapter.public.GET(new Request("https://qamariya.example/api/content?locale=en"));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.match(await response.text(), /CMS_RUNTIME_UNAVAILABLE/);
});

test("runtime installation requires both request-scoped resolvers", () => {
  assert.throws(() => configureCmsRuntimeResolvers({}), /Both request-scoped/);
  assert.equal(getCmsRuntimeResolvers(), null);
});

test("installed public resolver is resolved per request and returns its handler", async () => {
  const seen = [];
  configureCmsRuntimeResolvers({
    getAdminHandler: request => async () => Response.json({ method: request.method }),
    getPublicHandler: request => async () => {
      seen.push(request.url);
      return Response.json({ published: true });
    }
  });
  const adapter = createConfiguredCmsRouteAdapter();
  const response = await adapter.public.GET(new Request("https://qamariya.example/api/content?locale=ar"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { published: true });
  assert.deepEqual(seen, ["https://qamariya.example/api/content?locale=ar"]);
  assert.throws(() => configureCmsRuntimeResolvers({
    getAdminHandler: async () => null,
    getPublicHandler: async () => null
  }), /already been configured/);
});
