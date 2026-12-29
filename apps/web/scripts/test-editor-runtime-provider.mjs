import assert from "node:assert/strict";
import test from "node:test";
import {
  configureEditorRuntimeResolver,
  createConfiguredEditorRouteAdapter,
  getEditorRuntimeResolver
} from "../lib/editor/editor-runtime-provider.mjs";

const route = createConfiguredEditorRouteAdapter();
const request = (method, mode) => new Request("https://qamariya.test/api/editor", {
  method,
  headers: mode ? { "x-test-mode": mode } : {}
});

test("mounted editor routes fail closed before trusted runtime installation", async () => {
  for (const [method, handler] of [["GET", route.GET], ["POST", route.POST], ["PUT", route.PUT]]) {
    const response = await handler(request(method));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
    assert.equal(response.headers.get("retry-after"), "30");
    assert.equal((await response.json()).error.code, "EDITOR_RUNTIME_UNAVAILABLE");
  }
  assert.equal(getEditorRuntimeResolver(), null);
});

test("requires exactly one trusted resolver", () => {
  assert.throws(() => configureEditorRuntimeResolver(null), /trusted editor runtime resolver/);
  const seen = [];
  const resolver = async incoming => {
    const mode = incoming.headers.get("x-test-mode");
    if (mode === "throw") throw new Error("private resolver detail");
    if (mode === "invalid") return { handle: true };
    if (mode === "empty-response") return async () => null;
    return async request => {
      seen.push(request);
      return Response.json({ method: request.method, ok: true });
    };
  };
  configureEditorRuntimeResolver(resolver);
  assert.equal(getEditorRuntimeResolver(), resolver);
  assert.throws(() => configureEditorRuntimeResolver(async () => null), /already been configured/);
});

test("dispatches GET, POST and PUT through request-scoped handlers", async () => {
  for (const [method, handler] of [["GET", route.GET], ["POST", route.POST], ["PUT", route.PUT]]) {
    const incoming = request(method);
    const response = await handler(incoming);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { method, ok: true });
  }
});

test("rejects method mismatches without calling the resolver", async () => {
  const response = await route.GET(request("POST"));
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, POST, PUT");
  assert.equal((await response.json()).error.code, "EDITOR_METHOD_NOT_ALLOWED");
});

test("maps resolver exceptions, invalid handlers and non-Response results to generic 503", async () => {
  for (const mode of ["throw", "invalid", "empty-response"]) {
    const response = await route.POST(request("POST", mode));
    assert.equal(response.status, 503);
    const payload = await response.json();
    assert.equal(payload.error.code, "EDITOR_RUNTIME_UNAVAILABLE");
    assert.equal(JSON.stringify(payload).includes("private resolver detail"), false);
  }
});
