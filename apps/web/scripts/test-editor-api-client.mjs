import test from "node:test";
import assert from "node:assert/strict";
import { editorApi, EditorApiError } from "../lib/editor/editor-api-client.mjs";

const originalFetch = globalThis.fetch;
const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
const mockCrypto = (value) => Object.defineProperty(globalThis, "crypto", { configurable: true, enumerable: true, writable: true, value });

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalCryptoDescriptor) Object.defineProperty(globalThis, "crypto", originalCryptoDescriptor);
  else delete globalThis.crypto;
});

test("lists using same-origin no-store and request IDs", async () => {
  const seen = [];
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async (url, init) => { seen.push({ url, init }); return Response.json({ data: { items: [], total: 0, nextCursor: null } }); };
  const result = await editorApi.list({ search: "about" });
  assert.equal(result.total, 0);
  assert.match(seen[0].url, /search=about/);
  assert.equal(seen[0].init.credentials, "same-origin");
  assert.equal(seen[0].init.cache, "no-store");
  assert.ok(seen[0].init.headers["x-request-id"]);
});

test("creates and updates with explicit versioned payloads", async () => {
  const seen = [];
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async (_url, init) => { seen.push(init); return Response.json({ data: { id: "page-1", slug: "api-basic-" + seen.length, version: 2 } }, { status: init.method === "POST" ? 201 : 200 }); };
  const doc = { id: "page-1", slug: "api-basic-create", status: "draft", version: 1, nodes: [] };
  await editorApi.create(doc);
  const updateDoc = { ...doc, slug: "api-basic-update" };
  await editorApi.update("page-1", updateDoc, 1);
  assert.deepEqual(JSON.parse(seen[0].body), { document: doc });
  assert.deepEqual(JSON.parse(seen[1].body), { id: "page-1", document: updateDoc, expectedVersion: 1 });
});

test("retains structured optimistic-lock conflicts", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async () => Response.json({ error: { code: "EDITOR_VERSION_CONFLICT", message: "Version conflict", actualVersion: 7 } }, { status: 409 });
  await assert.rejects(editorApi.update("page-conflict", { id: "page-conflict", slug: "api-conflict", version: 1 }, 4), (error) => error instanceof EditorApiError && error.status === 409 && error.code === "EDITOR_VERSION_CONFLICT" && error.actualVersion === 7);
});

test("rejects malformed success payloads and missing secure request IDs", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async () => new Response("bad", { status: 200 });
  await assert.rejects(editorApi.list(), { code: "EDITOR_INVALID_RESPONSE" });
  mockCrypto({});
  await assert.rejects(editorApi.list(), /Secure request IDs/);
});

test("serializes concurrent edits and advances the server version between writes", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  const requests = [];
  let version = 1;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    requests.push({ expectedVersion: body.expectedVersion, text: body.document.nodes[0].text });
    await new Promise((resolve) => setTimeout(resolve, 8));
    assert.equal(body.expectedVersion, version);
    version += 1;
    return Response.json({ data: { id: "page-serial", slug: "api-serial-queue", version, nodes: body.document.nodes } });
  };
  const first = { id: "page-serial", slug: "api-serial-queue", version: 1, nodes: [{ text: "first" }] };
  const second = { ...first, nodes: [{ text: "second" }] };
  const third = { ...first, nodes: [{ text: "third" }] };
  const results = await Promise.all([
    editorApi.update("page-serial", first, 1),
    editorApi.update("page-serial", second, 1),
    editorApi.update("page-serial", third, 1)
  ]);
  assert.deepEqual(requests.map((request) => request.expectedVersion), [1, 2, 3]);
  assert.deepEqual(requests.map((request) => request.text), ["first", "second", "third"]);
  assert.deepEqual(results.map((result) => result.version), [2, 3, 4]);
});

test("serializes initial creates so concurrent page initialization cannot create duplicate slugs", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  const requests = [];
  let version = 0;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    requests.push(init.method);
    await new Promise((resolve) => setTimeout(resolve, 8));
    version += 1;
    return Response.json({ data: { id: "page-create-queue", slug: body.document.slug, version, nodes: body.document.nodes } }, { status: init.method === "POST" ? 201 : 200 });
  };
  const one = { id: "local-one", slug: "api-create-queue", version: 1, nodes: [] };
  const two = { ...one, nodes: [{ id: "new", type: "heading" }] };
  const results = await Promise.all([editorApi.create(one), editorApi.create(two)]);
  assert.deepEqual(requests, ["POST", "PUT"]);
  assert.deepEqual(results.map((result) => result.version), [1, 2]);
});

test("keeps the newest known version when a stale list response arrives late", async () => {
  const slug = "api-stale-list";
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  let phase = "list";
  let updateCount = 0;
  globalThis.fetch = async (_url, init) => {
    if (phase === "list") return Response.json({ data: { items: [{ id: "page-stale", slug, version: 2 }], total: 1, nextCursor: null } });
    const body = JSON.parse(init.body);
    updateCount += 1;
    assert.equal(body.expectedVersion, updateCount === 1 ? 2 : 3);
    return Response.json({ data: { id: "page-stale", slug, version: updateCount + 2 } });
  };
  await editorApi.list({ search: slug });
  phase = "update";
  await editorApi.update("page-stale", { id: "page-stale", slug, version: 2, nodes: [] }, 2);
  phase = "list";
  await editorApi.list({ search: slug });
  phase = "update";
  await editorApi.update("page-stale", { id: "page-stale", slug, version: 2, nodes: [] }, 2);
  assert.equal(updateCount, 2);
});

test("serializes different pages independently", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  const active = new Set();
  const overlaps = [];
  globalThis.fetch = async (_url, init) => {
    const slug = JSON.parse(init.body).document.slug;
    if (active.has(slug)) overlaps.push(slug);
    active.add(slug);
    await new Promise((resolve) => setTimeout(resolve, 12));
    active.delete(slug);
    return Response.json({ data: { id: "id-" + slug, slug, version: 1, nodes: [] } }, { status: init.method === "POST" ? 201 : 200 });
  };
  await Promise.all([
    editorApi.create({ id: "a", slug: "api-parallel-a", version: 1, nodes: [] }),
    editorApi.create({ id: "b", slug: "api-parallel-b", version: 1, nodes: [] })
  ]);
  assert.deepEqual(overlaps, []);
});

import { createEditorSyncGate } from "../lib/editor/editor-sync-gate.mjs";

test("does not allow a page to autosave before its remote lookup completes", () => {
  const gate = createEditorSyncGate();
  const token = gate.begin("about");
  assert.equal(gate.capture("about"), null);
  assert.equal(gate.isReady("about"), false);
  assert.equal(gate.markReady(token), true);
  assert.equal(gate.capture("about"), token);
});

test("ignores stale remote lookups after switching pages", () => {
  const gate = createEditorSyncGate();
  const oldToken = gate.begin("about");
  const newToken = gate.begin("projects");
  assert.equal(gate.markReady(oldToken), false);
  assert.equal(gate.isCurrent("about", oldToken), false);
  assert.equal(gate.isReady("projects"), false);
  assert.equal(gate.markReady(newToken), true);
  assert.equal(gate.capture("projects"), newToken);
});

test("invalidates old save callbacks when the active page changes", () => {
  const gate = createEditorSyncGate();
  const oldToken = gate.begin("about");
  gate.markReady(oldToken);
  assert.equal(gate.isCurrent("about", oldToken), true);
  const newToken = gate.begin("contact");
  assert.equal(gate.isCurrent("about", oldToken), false);
  assert.equal(gate.isReady("contact"), false);
  gate.markReady(newToken);
  assert.equal(gate.isCurrent("contact", newToken), true);
});

test("only the matching effect cleanup can invalidate its own page generation", () => {
  const gate = createEditorSyncGate();
  const stale = gate.begin("home");
  const current = gate.begin("home");
  assert.equal(gate.invalidateIfCurrent("home", stale), false);
  assert.equal(gate.isCurrent("home", current), true);
  assert.equal(gate.invalidateIfCurrent("home", current), true);
  assert.equal(gate.capture("home"), null);
});
