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
  globalThis.fetch = async (_url, init) => { seen.push(init); return Response.json({ data: { id: "page-1", version: 2 } }, { status: init.method === "POST" ? 201 : 200 }); };
  const doc = { id: "page-1", slug: "about", status: "draft", version: 1, nodes: [] };
  await editorApi.create(doc);
  await editorApi.update("page-1", doc, 1);
  assert.deepEqual(JSON.parse(seen[0].body), { document: doc });
  assert.deepEqual(JSON.parse(seen[1].body), { id: "page-1", document: doc, expectedVersion: 1 });
});

test("retains structured optimistic-lock conflicts", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async () => Response.json({ error: { code: "EDITOR_VERSION_CONFLICT", message: "Version conflict", actualVersion: 7 } }, { status: 409 });
  await assert.rejects(editorApi.update("page-1", { id: "page-1" }, 4), (error) => error instanceof EditorApiError && error.status === 409 && error.code === "EDITOR_VERSION_CONFLICT" && error.actualVersion === 7);
});

test("rejects malformed success payloads and missing secure request IDs", async () => {
  mockCrypto({ randomUUID: () => "12345678-1234-4234-8234-123456789abc" });
  globalThis.fetch = async () => new Response("bad", { status: 200 });
  await assert.rejects(editorApi.list(), { code: "EDITOR_INVALID_RESPONSE" });
  mockCrypto({});
  await assert.rejects(editorApi.list(), /Secure request IDs/);
});
