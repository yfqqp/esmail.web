import assert from "node:assert/strict";
import test from "node:test";
import { CmsApiClient, CmsApiError } from "../lib/cms/cms-api-client.mjs";

function harness({ response = { status: 200, ok: true, data: { id: "page-home" } }, csrf = "csrf-token-123" } = {}) {
  const calls = [];
  const client = new CmsApiClient({
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(response), {
        status: response.status, headers: { "content-type": "application/json", "x-request-id": "server-request-123" }
      });
    },
    getCsrfToken: async () => csrf,
    requestIdFactory: () => "client-request-123"
  });
  return { client, calls };
}

test("requires explicit fetch, CSRF provider and a same-origin endpoint", () => {
  assert.throws(() => new CmsApiClient({}), /requires fetch/);
  assert.throws(() => new CmsApiClient({ getCsrfToken: () => "x", endpoint: "https://evil.example/api" }), /same-origin/);
  assert.throws(() => new CmsApiClient({ getCsrfToken: () => "x", endpoint: "//evil.example/api" }), /same-origin/);
});

test("invokes the browser fetch implementation with its global receiver", async () => {
  let receiver;
  const client = new CmsApiClient({
    getCsrfToken: async () => "csrf-token-123",
    fetchImpl: async function () {
      receiver = this;
      return new Response(JSON.stringify({ data: { id: "page-home" } }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
  });
  await client.get("page-home");
  assert.equal(receiver, globalThis);
});

test("performs uncached same-origin reads without requesting a CSRF token", async () => {
  const { client, calls } = harness();
  await client.list({ type: "project", status: "draft", locale: "ar", search: "robot", limit: 10, cursor: "20" });
  assert.equal(calls[0].url, "/api/cms?type=project&status=draft&locale=ar&search=robot&limit=10&cursor=20");
  assert.equal(calls[0].init.credentials, "same-origin");
  assert.equal(calls[0].init.cache, "no-store");
  assert.equal(calls[0].init.headers["x-request-id"], "client-request-123");
  assert.equal(calls[0].init.headers["x-csrf-token"], undefined);
});

test("sends a CSRF token and stable request ID with every mutation", async () => {
  const { client, calls } = harness();
  await client.publish("page-home", 4, { requestId: "retry-request-123" });
  assert.equal(calls[0].url, "/api/cms?mode=publish");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers["x-csrf-token"], "csrf-token-123");
  assert.equal(calls[0].init.headers["x-request-id"], "retry-request-123");
  assert.deepEqual(JSON.parse(calls[0].init.body), { id: "page-home", expectedVersion: 4 });
});

test("exposes the full CMS lifecycle with strict request bodies", async () => {
  const { client, calls } = harness();
  await client.get("page-home");
  await client.versions("page-home", 15);
  await client.audit("page-home", 70);
  await client.createDraft({ id: "new-page" });
  await client.importDrafts([{ id: "one" }]);
  await client.saveDraft("page-home", { slug: "home-v2" }, 3);
  await client.submitForReview("page-home", 4);
  await client.withdrawFromReview("page-home", 5);
  await client.archive("page-home", 6);
  await client.restoreArchived("page-home", 7);
  await client.restoreVersion("page-home", 2, 8);
  assert.equal(calls.length, 11);
  assert.equal(calls[0].url, "/api/cms?mode=document&id=page-home");
  assert.equal(calls[1].url, "/api/cms?mode=versions&id=page-home&limit=15");
  assert.equal(calls[2].url, "/api/cms?mode=audit&id=page-home&limit=70");
  assert.deepEqual(JSON.parse(calls[3].init.body), { document: { id: "new-page" } });
  assert.deepEqual(JSON.parse(calls[4].init.body), { documents: [{ id: "one" }] });
  assert.deepEqual(JSON.parse(calls[5].init.body), { id: "page-home", patch: { slug: "home-v2" }, expectedVersion: 3 });
  assert.deepEqual(JSON.parse(calls[10].init.body), { id: "page-home", sourceVersion: 2, expectedVersion: 8 });
});

test("fails before sending a mutation when no CSRF token is available", async () => {
  const { client, calls } = harness({ csrf: "" });
  await assert.rejects(() => client.archive("page-home", 1), error => error instanceof CmsApiError && error.code === "CMS_CSRF_TOKEN_UNAVAILABLE");
  assert.equal(calls.length, 0);
});

test("maps server validation and conflict responses to typed errors", async () => {
  const validation = harness({ response: { status: 422, ok: false, error: { code: "CMS_VALIDATION_FAILED", message: "Invalid content", issues: [{ path: "slug" }] } } });
  await assert.rejects(() => validation.client.createDraft({}), error =>
    error instanceof CmsApiError && error.status === 422 && error.code === "CMS_VALIDATION_FAILED" && error.details[0].path === "slug"
  );
  const conflict = harness({ response: { status: 409, ok: false, error: { code: "CMS_VERSION_CONFLICT", message: "Stale version" } } });
  await assert.rejects(() => conflict.client.saveDraft("page-home", {}, 2), error =>
    error instanceof CmsApiError && error.status === 409 && error.code === "CMS_VERSION_CONFLICT"
  );
});

test("rejects malformed success payloads and invalid local identifiers or versions", async () => {
  const malformed = harness({ response: { status: 200, ok: true } });
  await assert.rejects(() => malformed.client.get("page-home"), error => error.code === "CMS_INVALID_RESPONSE");
  const { client } = harness();
  assert.throws(() => client.get(" "), /content ID/);
  assert.throws(() => client.publish("page-home", 0), /positive expected/);
  assert.throws(() => client.versions("page-home", 100), /Version limit/);
});

test("mutation options cannot replace the protected method or request body", async()=>{const {client,calls}=harness();await client.publish("page-home",4,{method:"GET",body:{admin:true},requestId:"retry-request-123"});assert.equal(calls[0].init.method,"POST");assert.deepEqual(JSON.parse(calls[0].init.body),{id:"page-home",expectedVersion:4});assert.equal(calls[0].init.headers["x-request-id"],"retry-request-123");});
test("passes AbortSignal through CMS requests", async()=>{const {client,calls}=harness();const controller=new AbortController();await client.list({}, {signal:controller.signal});assert.equal(calls[0].init.signal,controller.signal);});

test("forwards AbortSignal through CMS document, version and audit reads",async()=>{const {client,calls}=harness();const controller=new AbortController();await client.get("page-home",{signal:controller.signal});await client.versions("page-home",10,{signal:controller.signal});await client.audit("page-home",10,{signal:controller.signal});assert.deepEqual(calls.map(x=>x.init.signal),[controller.signal,controller.signal,controller.signal]);});


test("sends a CSRF-protected manual reorder request and validates its input", async () => {
  const { client, calls } = harness({ response: { status: 200, ok: true, data: { type: "project", ids: ["p2", "p1"] } } });
  assert.deepEqual(await client.reorder("project", ["p2", "p1"]), { type: "project", ids: ["p2", "p1"] });
  assert.match(calls[0].url, /mode=reorder$/);
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers["x-csrf-token"], "csrf-token-123");
  assert.deepEqual(JSON.parse(calls[0].init.body), { type: "project", ids: ["p2", "p1"] });
  assert.throws(() => client.reorder("experience", ["p1"]), /supported collection/);
  assert.throws(() => client.reorder("project", ["p1", "p1"]), /unique content IDs/);
});
