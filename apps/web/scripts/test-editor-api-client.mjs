import test from "node:test";
import assert from "node:assert/strict";
import { editorApi, EditorApiError } from "../lib/editor/editor-api-client.mjs";
const originalFetch = globalThis.fetch;
const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
const mockCrypto = (value) => Object.defineProperty(globalThis, "crypto", { configurable: true, enumerable: true, writable: true, value });
const page = (overrides = {}) => ({ id: "page-valid-1", slug: "api-valid-page", status: "draft", version: 1, updatedAt: "2026-12-23T10:00:00.000Z", updatedBy: "actor-1", nodes: [], ...overrides });
const ok = (data, status = 200) => Response.json({ data }, { status });
test.afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalCryptoDescriptor) Object.defineProperty(globalThis, "crypto", originalCryptoDescriptor);
  else delete globalThis.crypto;
});
test("lists validated pages using same-origin no-store and secure request IDs", async () => {
  const seen = []; mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async (url, init) => { seen.push({ url, init }); return ok({ items: [page()], total: 1, nextCursor: null }); };
  const result = await editorApi.list({ search: "about" });
  assert.equal(result.total, 1); assert.match(seen[0].url, /search=about/);
  assert.equal(seen[0].init.credentials, "same-origin"); assert.equal(seen[0].init.cache, "no-store");
  assert.equal(seen[0].init.redirect, "error"); assert.ok(seen[0].init.headers["x-request-id"]);
});
test("creates and updates with explicit versioned payloads", async () => {
  const seen = []; mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async (_url, init) => { seen.push(init); const body = JSON.parse(init.body); return ok(page({ id: body.document.id, slug: body.document.slug, version: seen.length })); };
  const doc = page({ id: "page-create-1", slug: "api-create-page" }); await editorApi.create(doc);
  const updateDoc = { ...doc, slug: "api-update-page" }; await editorApi.update(doc.id, updateDoc, 1);
  assert.deepEqual(JSON.parse(seen[0].body), { document: doc });
  assert.deepEqual(JSON.parse(seen[1].body), { id: doc.id, document: updateDoc, expectedVersion: 1 });
});
test("rejects creating a different page under a cached slug", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" }); let calls = 0;
  globalThis.fetch = async () => { calls += 1; return ok({ items: [page({ id: "page-original-1", slug: "api-slug-collision" })], total: 1, nextCursor: null }); };
  await editorApi.list({ search: "api-slug-collision" });
  await assert.rejects(editorApi.create(page({ id: "page-other-1", slug: "api-slug-collision" })), { code: "EDITOR_PAGE_ID_CONFLICT" });
  assert.equal(calls, 1);
});
test("rejects a slug already cached for a different page ID", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" }); let calls = 0;
  globalThis.fetch = async () => { calls += 1; return ok({ items: [page({ id: "page-original-1", slug: "api-slug-collision" })], total: 1, nextCursor: null }); };
  await editorApi.list({ search: "api-slug-collision" });
  await assert.rejects(editorApi.update("page-other-1", page({ id: "page-other-1", slug: "api-slug-collision" }), 1), { code: "EDITOR_PAGE_ID_CONFLICT" });
  assert.equal(calls, 1);
});
test("rejects duplicate IDs or slugs in list responses", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async () => ok({ items: [page({ id: "page-a-001", slug: "api-duplicate" }), page({ id: "page-b-002", slug: "api-duplicate" })], total: 2, nextCursor: null });
  await assert.rejects(editorApi.list(), { code: "EDITOR_INVALID_RESPONSE" });
});
test("retains structured optimistic-lock conflicts and request IDs", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: "EDITOR_VERSION_CONFLICT", message: "Version conflict", actualVersion: 7 } }), { status: 409, headers: { "content-type": "application/json", "x-request-id": "response-12345678" } });
  await assert.rejects(editorApi.update("page-conflict", page({ id: "page-conflict", slug: "api-conflict" }), 4), (error) => error instanceof EditorApiError && error.status === 409 && error.code === "EDITOR_VERSION_CONFLICT" && error.actualVersion === 7 && error.requestId === "response-12345678");
});
test("rejects malformed success payloads, malformed pages and missing secure request IDs", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async () => new Response("bad", { status: 200 }); await assert.rejects(editorApi.list(), { code: "EDITOR_INVALID_RESPONSE" });
  globalThis.fetch = async () => ok({ items: [{ ...page(), nodes: "not-an-array" }], total: 1, nextCursor: null });
  await assert.rejects(editorApi.list(), { code: "EDITOR_INVALID_RESPONSE" });
  mockCrypto({}); await assert.rejects(editorApi.list(), /Secure random request IDs/);
});
test("rejects mismatched update IDs before network access", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" }); let calls = 0;
  globalThis.fetch = async () => { calls += 1; return ok(page()); };
  await assert.rejects(editorApi.update("page-other-1", page({ id: "page-valid-1", slug: "api-valid-page" }), 1), /must match/);
  assert.equal(calls, 0);
});
test("validates list limits, cursors and search bounds before network access", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" }); let calls = 0;
  globalThis.fetch = async () => { calls += 1; return ok({ items: [], total: 0, nextCursor: null }); };
  await assert.rejects(editorApi.list({ limit: 101 }), /limit/); await assert.rejects(editorApi.list({ cursor: "../1" }), /cursor/);
  await assert.rejects(editorApi.list({ search: "x".repeat(101) }), /search/); assert.equal(calls, 0);
});
test("serializes concurrent edits and advances the server version between writes", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  const requests = []; let version = 1;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body); requests.push({ expectedVersion: body.expectedVersion, text: body.document.nodes[0].text });
    await new Promise((resolve) => setTimeout(resolve, 8)); assert.equal(body.expectedVersion, version); version += 1;
    return ok(page({ id: "page-serial-1", slug: "api-serial-queue", version, nodes: body.document.nodes }));
  };
  const first = page({ id: "page-serial-1", slug: "api-serial-queue", nodes: [{ text: "first" }] });
  const second = { ...first, nodes: [{ text: "second" }] }; const third = { ...first, nodes: [{ text: "third" }] };
  const results = await Promise.all([editorApi.update(first.id, first, 1), editorApi.update(first.id, second, 1), editorApi.update(first.id, third, 1)]);
  assert.deepEqual(requests.map((request) => request.expectedVersion), [1, 2, 3]);
  assert.deepEqual(requests.map((request) => request.text), ["first", "second", "third"]);
  assert.deepEqual(results.map((result) => result.version), [2, 3, 4]);
});
test("serializes initial creates so concurrent initialization creates once then updates", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  const requests = []; let version = 0;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body); requests.push(init.method); await new Promise((resolve) => setTimeout(resolve, 8)); version += 1;
    return ok(page({ id: body.document.id, slug: body.document.slug, version, nodes: body.document.nodes }), init.method === "POST" ? 201 : 200);
  };
  const one = page({ id: "page-local-1", slug: "api-create-queue" });
  const two = { ...one, nodes: [{ id: "new", type: "heading" }] };
  const results = await Promise.all([editorApi.create(one), editorApi.create(two)]);
  assert.deepEqual(requests, ["POST", "PUT"]); assert.deepEqual(results.map((result) => result.version), [1, 2]);
});
test("keeps the newest known version when a stale list response arrives late", async () => {
  const slug = "api-stale-list"; mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  let phase = "list"; let updateCount = 0;
  globalThis.fetch = async (_url, init) => {
    if (phase === "list") return ok({ items: [page({ id: "page-stale-1", slug, version: 2 })], total: 1, nextCursor: null });
    const body = JSON.parse(init.body); updateCount += 1; assert.equal(body.expectedVersion, updateCount === 1 ? 2 : 3);
    return ok(page({ id: "page-stale-1", slug, version: updateCount + 2 }));
  };
  await editorApi.list({ search: slug }); phase = "update";
  await editorApi.update("page-stale-1", page({ id: "page-stale-1", slug, version: 2 }), 2);
  phase = "list"; await editorApi.list({ search: slug }); phase = "update";
  await assert.rejects(
    editorApi.update("page-stale-1", page({ id: "page-stale-1", slug, version: 2 }), 2),
    (error) => error.code === "EDITOR_VERSION_CONFLICT" && error.actualVersion === 3
  );
  assert.equal(updateCount, 1);
});
test("serializes different pages independently", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  const active = new Set(); const overlaps = [];
  globalThis.fetch = async (_url, init) => {
    const doc = JSON.parse(init.body).document; if (active.has(doc.slug)) overlaps.push(doc.slug);
    active.add(doc.slug); await new Promise((resolve) => setTimeout(resolve, 12)); active.delete(doc.slug);
    return ok(page({ id: doc.id, slug: doc.slug, nodes: doc.nodes }), init.method === "POST" ? 201 : 200);
  };
  await Promise.all([editorApi.create(page({ id: "page-parallel-a", slug: "api-parallel-a" })), editorApi.create(page({ id: "page-parallel-b", slug: "api-parallel-b" }))]);
  assert.deepEqual(overlaps, []);
});
import { createEditorSyncGate } from "../lib/editor/editor-sync-gate.mjs";
test("does not allow a page to autosave before its remote lookup completes", () => {
  const gate = createEditorSyncGate(); const token = gate.begin("about");
  assert.equal(gate.capture("about"), null); assert.equal(gate.isReady("about"), false);
  assert.equal(gate.markReady(token), true); assert.equal(gate.capture("about"), token);
});
test("ignores stale remote lookups after switching pages", () => {
  const gate = createEditorSyncGate(); const oldToken = gate.begin("about"); const newToken = gate.begin("projects");
  assert.equal(gate.markReady(oldToken), false); assert.equal(gate.isCurrent("about", oldToken), false);
  assert.equal(gate.isReady("projects"), false); assert.equal(gate.markReady(newToken), true);
  assert.equal(gate.capture("projects"), newToken);
});
test("invalidates old save callbacks when the active page changes", () => {
  const gate = createEditorSyncGate(); const oldToken = gate.begin("about"); gate.markReady(oldToken);
  assert.equal(gate.isCurrent("about", oldToken), true); gate.begin("contact");
  assert.equal(gate.isCurrent("about", oldToken), false); assert.equal(gate.isReady("contact"), false);
});
test("only the matching effect cleanup can invalidate its own page generation", () => {
  const gate = createEditorSyncGate(); const stale = gate.begin("home"); const current = gate.begin("home");
  assert.equal(gate.invalidateIfCurrent("home", stale), false); assert.equal(gate.isCurrent("home", current), true);
  assert.equal(gate.invalidateIfCurrent("home", current), true); assert.equal(gate.capture("home"), null);
});

test("enforces the same 64-character page ID and 60-character slug limits as the document schema",async()=>{mockCrypto({randomUUID:()=> "12345678-1234-4234-8234-123456789abc"});let calls=0;globalThis.fetch=async()=>{calls++;return ok(page());};await assert.rejects(editorApi.get("a".repeat(65)),/page ID/);await assert.rejects(editorApi.create(page({slug:"a".repeat(61)})),/slug/);assert.equal(calls,0);});


test("rejects a stale edit when a newer remote version was already known before save was queued", async () => {
  const slug="api-stale-edit"; mockCrypto({randomUUID:()=> "12345678-1234-4234-8234-123456789abc"});
  let requests=0;
  globalThis.fetch=async (_url,init)=>{
    requests++;
    if(init.method==="GET" || !init.method) return ok({items:[page({id:"page-stale-2",slug,version:5})],total:1,nextCursor:null});
    return ok(page({id:"page-stale-2",slug,version:6}));
  };
  await editorApi.list({search:slug});
  await assert.rejects(
    editorApi.update("page-stale-2",page({id:"page-stale-2",slug,version:4}),4),
    error=>error.code==="EDITOR_VERSION_CONFLICT" && error.actualVersion===5
  );
  assert.equal(requests,1);
});

test("still chains saves that were queued together before the first response advanced the cache", async () => {
  mockCrypto({randomUUID:()=> "12345678-1234-4234-8234-123456789abc"});
  let version=1; const expected=[];
  globalThis.fetch=async (_url,init)=>{
    const body=JSON.parse(init.body); expected.push(body.expectedVersion);
    assert.equal(body.expectedVersion,version); version++;
    return ok(page({id:"page-queue-2",slug:"api-queue-2",version,nodes:body.document.nodes}));
  };
  const base=page({id:"page-queue-2",slug:"api-queue-2",version:1});
  await Promise.all([
    editorApi.update(base.id,base,1),
    editorApi.update(base.id,{...base,nodes:[{id:"node-a",type:"heading",props:{level:1}}]},1),
    editorApi.update(base.id,{...base,nodes:[{id:"node-b",type:"heading",props:{level:1}}]},1)
  ]);
  assert.deepEqual(expected,[1,2,3]);
});


test("rejects a successful update response that does not advance exactly one version", async () => {
  mockCrypto({randomUUID:()=> "12345678-1234-4234-8234-123456789abc"});
  globalThis.fetch=async()=>ok(page({id:"page-version-check",slug:"api-version-check",version:5}));
  await assert.rejects(
    editorApi.update("page-version-check",page({id:"page-version-check",slug:"api-version-check",version:3}),3),
    error=>error.code==="EDITOR_INVALID_RESPONSE" && /advance the page version/.test(error.message)
  );
});

test("rejects a create response that does not start at version one", async () => {
  mockCrypto({randomUUID:()=> "12345678-1234-4234-8234-123456789abc"});
  globalThis.fetch=async()=>ok(page({id:"page-create-version",slug:"api-create-version",version:2}),201);
  await assert.rejects(
    editorApi.create(page({id:"page-create-version",slug:"api-create-version"})),
    error=>error.code==="EDITOR_INVALID_RESPONSE" && /advance the page version/.test(error.message)
  );
});

import { reconcileEditorVersions } from "../lib/editor/editor-sync-gate.mjs";
test("reconciles local drafts against remote versions without overwriting newer server state", () => {
  const snapshot = JSON.stringify({ nodes: ["same"] });
  assert.equal(reconcileEditorVersions(null, { version: 3 }), "use-remote");
  assert.equal(reconcileEditorVersions({ version: 4, snapshot }, { version: 3, snapshot }), "local-ahead");
  assert.equal(reconcileEditorVersions({ version: 3, snapshot }, { version: 3, snapshot }), "identical");
  assert.equal(reconcileEditorVersions({ version: 2, snapshot }, { version: 3, snapshot }), "remote-ahead");
  assert.equal(reconcileEditorVersions({ version: 3, snapshot: "local" }, { version: 3, snapshot: "remote" }), "same-version-conflict");
});
test("rejects malformed version reconciliation inputs", () => {
  assert.throws(() => reconcileEditorVersions({ version: 0, snapshot: "{}" }, { version: 1, snapshot: "{}" }), /Valid local and remote/);
  assert.throws(() => reconcileEditorVersions({ version: 1, snapshot: "{}" }, { version: 0, snapshot: "{}" }), /valid remote page version/);
});
