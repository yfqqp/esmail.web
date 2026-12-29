import assert from "node:assert/strict";
import test from "node:test";
import { CmsWorkbenchRemoteDataSource } from "../lib/cms/cms-workbench-remote-data-source.mjs";

function document(id, version = 1) { return { id, type: "project", version, status: "draft", slug: id }; }
function fakeClient(overrides = {}) {
  const calls = [];
  const client = {
    list: async (filters) => { calls.push(["list", filters]); return { items: [document("a")], nextCursor: null, total: 1 }; },
    get: async (id) => { calls.push(["get", id]); return document(id, 3); },
    versions: async (id, limit) => { calls.push(["versions", id, limit]); return [{
      id: "version-a-2", resourceId: id, version: 2, snapshot: document(id, 2),
      createdAt: "2026-12-20T10:00:00.000Z", createdBy: "editor-1"
    }]; },
    audit: async (id, limit) => { calls.push(["audit", id, limit]); return [{
      id: "audit-a-2", actorId: "editor-1", action: "updated", resourceType: "content",
      resourceId: id, previousVersion: 1, nextVersion: 2, occurredAt: "2026-12-20T10:00:00.000Z",
      requestId: "request-1234", metadata: { field: "title", approved: true }
    }]; },
    createDraft: async (value, options) => { calls.push(["createDraft", value, options]); return document("created"); },
    importDrafts: async (value, options) => { calls.push(["importDrafts", value, options]); return { imported: value.length }; },
    saveDraft: async (...args) => { calls.push(["saveDraft", ...args]); return document("a", 4); },
    submitForReview: async (...args) => { calls.push(["submitForReview", ...args]); return document("a", 5); },
    withdrawFromReview: async (...args) => { calls.push(["withdrawFromReview", ...args]); return document("a", 6); },
    publish: async (...args) => { calls.push(["publish", ...args]); return document("a", 7); },
    archive: async (...args) => { calls.push(["archive", ...args]); return document("a", 8); },
    restoreArchived: async (...args) => { calls.push(["restoreArchived", ...args]); return document("a", 9); },
    restoreVersion: async (...args) => { calls.push(["restoreVersion", ...args]); return document("a", 10); },
    reorder: async (type, ids, options) => { calls.push(["reorder", type, ids, options]); return { type, ids }; },
    ...overrides
  };
  return { client, calls };
}

test("requires a complete API client and bounded configuration", () => {
  assert.throws(() => new CmsWorkbenchRemoteDataSource({ client: {} }), /complete CMS API client/);
  const { client } = fakeClient();
  assert.throws(() => new CmsWorkbenchRemoteDataSource({ client, pageSize: 101 }), /pageSize/);
  assert.throws(() => new CmsWorkbenchRemoteDataSource({ client, maxDocuments: 501 }), /maxDocuments/);
});

test("loads every page using stable cursors and returns aggregate counts", async () => {
  let index = 0;
  const { client, calls } = fakeClient({ list: async (filters) => {
    calls.push(["list", filters]);
    index += 1;
    return index === 1
      ? { items: [document("a"), document("b")], nextCursor: "2", total: 3 }
      : { items: [document("c")], nextCursor: null, total: 3 };
  } });
  const source = new CmsWorkbenchRemoteDataSource({ client, pageSize: 2 });
  const result = await source.listAll({ status: "draft", locale: "ar" });
  assert.deepEqual(result.items.map((item) => item.id), ["a", "b", "c"]);
  assert.equal(result.total, 3);
  assert.equal(result.loaded, 3);
  assert.equal(calls[1][1].cursor, "2");
});

test("stops pagination when the API repeats a cursor", async () => {
  let page = 0;
  const { client } = fakeClient({ list: async () => ({ items: [document(page++ === 0 ? "a" : "b")], nextCursor: "1" }) });
  const source = new CmsWorkbenchRemoteDataSource({ client });
  await assert.rejects(() => source.listAll(), /cursor repeated/);
});

test("rejects malformed cursors and duplicate documents across pages", async () => {
  const malformedCursor = fakeClient({ list: async () => ({ items: [document("a")], nextCursor: "not-a-cursor" }) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: malformedCursor.client }).listAll(), /malformed content page/);
  let page = 0;
  const duplicate = fakeClient({ list: async () => ++page === 1
    ? { items: [document("same")], nextCursor: "1" }
    : { items: [document("same")], nextCursor: null } });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: duplicate.client }).listAll(), /duplicate document ID/);
});

test("enforces filter allowlists and maximum remote result size", async () => {
  const { client } = fakeClient({ list: async () => ({ items: [document("a"), document("b")], nextCursor: null }) });
  const source = new CmsWorkbenchRemoteDataSource({ client, maxDocuments: 1 });
  await assert.rejects(() => source.listAll(), /configured workbench document limit/);
  await assert.rejects(() => source.listAll({ owner: "root" }), /Unsupported CMS filter/);
  await assert.rejects(() => source.listAll({ status: "unknown" }), /Unsupported CMS status/);
});

test("loads document, version history and audit trail concurrently", async () => {
  const { client, calls } = fakeClient();
  const source = new CmsWorkbenchRemoteDataSource({ client });
  const result = await source.loadDetail("a", { historyLimit: 12, auditLimit: 70 });
  assert.equal(result.document.version, 3);
  assert.equal(result.versions[0].version, 2);
  assert.equal(result.audit[0].action, "updated");
  assert.deepEqual(calls.map((call) => call[0]).sort(), ["audit", "get", "versions"]);
  await assert.rejects(() => source.loadDetail("a", { historyLimit: 51 }), /historyLimit/);
});

test("AAL1 owner sessions can edit drafts without receiving protected AAL2 audit history", async () => {
  const restricted = fakeClient({
    audit: async () => { throw Object.assign(new Error("AAL2 required"), { status: 403, code: "CMS_PERMISSION_DENIED" }); }
  });
  const result = await new CmsWorkbenchRemoteDataSource({ client: restricted.client }).loadDetail("a");
  assert.equal(result.document.version, 3);
  assert.equal(result.versions[0].version, 2);
  assert.deepEqual(result.audit, []);

  const unavailable = fakeClient({
    audit: async () => { throw Object.assign(new Error("database unavailable"), { status: 503, code: "CMS_INTERNAL_ERROR" }); }
  });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: unavailable.client }).loadDetail("a"), /database unavailable/);
});

test("rejects malformed remote history payloads", async () => {
  const { client } = fakeClient({ versions: async () => ({ items: [] }) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client }).loadDetail("a"), /malformed or oversized version and audit history/);
});

test("rejects foreign, duplicate or malformed CMS version records", async () => {
  const foreign = fakeClient({ versions: async () => [{
    id: "version-1", resourceId: "other", version: 1, snapshot: document("other"),
    createdAt: "2026-12-20T10:00:00.000Z", createdBy: "editor"
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: foreign.client }).loadDetail("a"), /mismatched content version/);

  const duplicate = fakeClient({ versions: async () => [1, 2].map(version => ({
    id: "version-" + version, resourceId: "a", version: 2, snapshot: document("a", 2),
    createdAt: "2026-12-20T10:00:00.000Z", createdBy: "editor"
  })) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: duplicate.client }).loadDetail("a"), /duplicate or out-of-range content version/);

  const invalidSnapshot = fakeClient({ versions: async () => [{
    id: "version-1", resourceId: "a", version: 1, snapshot: document("other", 1),
    createdAt: "2026-12-20T10:00:00.000Z", createdBy: "editor"
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: invalidSnapshot.client }).loadDetail("a"), /mismatched content version/);
});

test("rejects a mismatched current document and future version or audit entries", async () => {
  const wrongDocument = fakeClient({ get: async () => document("other", 3) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: wrongDocument.client }).loadDetail("a"), /different content identifier/);

  const futureVersion = fakeClient({ versions: async () => [{
    id: "version-4", resourceId: "a", version: 4, snapshot: document("a", 4),
    createdAt: "2026-12-20T10:00:00.000Z", createdBy: "editor"
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: futureVersion.client }).loadDetail("a"), /duplicate or out-of-range content version/);

  const futureAudit = fakeClient({ audit: async () => [{
    id: "audit-4", actorId: "editor", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: 3, nextVersion: 4,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-1234"
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: futureAudit.client }).loadDetail("a"), /duplicate or out-of-range content audit/);
});

test("rejects foreign or malformed CMS audit records and oversized history", async () => {
  const foreign = fakeClient({ audit: async () => [{
    id: "audit-1", actorId: "editor", action: "published", resourceType: "content",
    resourceId: "other", previousVersion: 1, nextVersion: 2,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-1234"
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: foreign.client }).loadDetail("a"), /mismatched content audit/);

  const invalidMetadata = fakeClient({ audit: async () => [{
    id: "audit-1", actorId: "editor", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: 1, nextVersion: 2,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-1234", metadata: { nested: { unsafe: true } }
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: invalidMetadata.client }).loadDetail("a"), /mismatched content audit/);

  const oversized = fakeClient({ versions: async () => Array.from({ length: 3 }, (_, index) => ({
    id: "version-" + index, resourceId: "a", version: index + 1, snapshot: document("a", index + 1),
    createdAt: "2026-12-20T10:00:00.000Z", createdBy: "editor"
  })) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: oversized.client }).loadDetail("a", { historyLimit: 2 }), /oversized version and audit history/);
});

test("passes optimistic versions to every lifecycle mutation", async () => {
  const { client, calls } = fakeClient();
  const source = new CmsWorkbenchRemoteDataSource({ client });
  const current = document("a", 3);
  await source.saveDraft(current, { slug: "updated" }, { requestId: "stable-save-123" });
  await source.submitForReview(current);
  await source.withdrawFromReview(current);
  await source.publish(current);
  await source.archive(current);
  await source.restoreArchived(current);
  await source.restoreVersion(current, 2);
  const writes = calls.filter((call) => ["saveDraft", "submitForReview", "withdrawFromReview", "publish", "archive", "restoreArchived", "restoreVersion"].includes(call[0]));
  assert.deepEqual(writes.map((call) => call[0]), ["saveDraft", "submitForReview", "withdrawFromReview", "publish", "archive", "restoreArchived", "restoreVersion"]);
  assert.equal(writes[0][3], 3);
  assert.equal(writes[1][2], 3);
  assert.equal(writes[6][2], 2);
  assert.equal(writes[6][3], 3);
});

test("bounds bulk imports and validates all returned documents", async () => {
  const { client } = fakeClient();
  const source = new CmsWorkbenchRemoteDataSource({ client });
  assert.deepEqual(await source.importDrafts([document("a")]), { imported: 1 });
  await assert.rejects(() => source.importDrafts([]), /between 1 and 50/);
  await assert.rejects(() => source.importDrafts(Array.from({ length: 51 }, (_, i) => document(String(i)))), /between 1 and 50/);
  const malformed = new CmsWorkbenchRemoteDataSource({ client: { ...client, createDraft: async () => ({ id: "bad", version: 0 }) } });
  await assert.rejects(() => malformed.createDraft({}), /malformed content document/);
});

test("rejects malformed pages and documents rather than accepting partial data", async () => {
  const { client } = fakeClient({ list: async () => ({ items: [{ id: "broken", version: 0 }] }) });
  const source = new CmsWorkbenchRemoteDataSource({ client });
  await assert.rejects(() => source.listAll(), /malformed content document/);
  const malformed = new CmsWorkbenchRemoteDataSource({ client: { ...client, get: async () => ({ id: "broken" }) } });
  await assert.rejects(() => malformed.loadDetail("broken"), /malformed content document/);
});

test("forwards cancellation to every page and detail request",async()=>{const controller=new AbortController();const {client,calls}=fakeClient({list:async(filters,options)=>{calls.push(["list",filters,options]);return{items:[document("a")],nextCursor:null,total:1};},get:async(id,options)=>{calls.push(["get",id,options]);return document(id,3);},versions:async(id,limit,options)=>{calls.push(["versions",id,limit,options]);return[];},audit:async(id,limit,options)=>{calls.push(["audit",id,limit,options]);return[];}});const source=new CmsWorkbenchRemoteDataSource({client});await source.listAll({}, {signal:controller.signal});await source.loadDetail("a",{signal:controller.signal});assert.equal(calls[0][2].signal,controller.signal);assert.ok(calls.slice(1).every(call=>call.at(-1).signal===controller.signal));});
test("rejects pagination that ends before the reported total or changes total mid-stream",async()=>{const short=fakeClient({list:async()=>({items:[document("a")],nextCursor:null,total:2})});await assert.rejects(()=>new CmsWorkbenchRemoteDataSource({client:short.client}).listAll(),/ended before all reported/);let page=0;const changed=fakeClient({list:async()=>++page===1?{items:[document("a")],nextCursor:"1",total:2}:{items:[document("b")],nextCursor:null,total:3}});await assert.rejects(()=>new CmsWorkbenchRemoteDataSource({client:changed.client}).listAll(),/total changed/);});

test("rejects duplicate audit request IDs when they would make the history ambiguous", async () => {
  const { client } = fakeClient({ audit: async () => [1, 2].map(index => ({
    id: "audit-" + index, actorId: "editor-1", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: index, nextVersion: index + 1,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "same-request-123"
  })) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client }).loadDetail("a"), /duplicate.*audit/);
});
test("rejects audit records whose version transitions are not contiguous or whose metadata is oversized", async () => {
  const gap = fakeClient({ audit: async () => [{
    id: "audit-gap", actorId: "editor-1", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: 1, nextVersion: 3,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-gap-123"
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: gap.client }).loadDetail("a"), /malformed or mismatched content audit/);
  const oversized = fakeClient({ audit: async () => [{
    id: "audit-large", actorId: "editor-1", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: 1, nextVersion: 2,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-large-123",
    metadata: { detail: "x".repeat(501) }
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: oversized.client }).loadDetail("a"), /malformed or mismatched content audit/);
});

test("rejects duplicate version transitions and malformed audit metadata", async () => {
  const duplicateTransition = fakeClient({ audit: async () => [1, 2].map(index => ({
    id: "audit-transition-" + index, actorId: "editor-1", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: 1, nextVersion: 2,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-transition-" + index
  })) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: duplicateTransition.client }).loadDetail("a"), /duplicate or out-of-range content audit/);
  const tooManyFields = Object.fromEntries(Array.from({ length: 21 }, (_, index) => ["field" + index, true]));
  const oversizedMetadata = fakeClient({ audit: async () => [{
    id: "audit-many-fields", actorId: "editor-1", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: 1, nextVersion: 2,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-many-fields", metadata: tooManyFields
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: oversizedMetadata.client }).loadDetail("a"), /malformed or mismatched content audit/);
  const invalidKey = fakeClient({ audit: async () => [{
    id: "audit-invalid-key", actorId: "editor-1", action: "updated", resourceType: "content",
    resourceId: "a", previousVersion: 1, nextVersion: 2,
    occurredAt: "2026-12-20T10:00:00.000Z", requestId: "request-invalid-key", metadata: { "bad key": true }
  }] });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: invalidKey.client }).loadDetail("a"), /malformed or mismatched content audit/);
});

test("rejects incomplete or malformed remote bulk-import counts", async () => {
  for (const result of [null, [], {}, { imported: 1 }, { imported: 2.5 }, { imported: "2" }]) {
    const { client } = fakeClient({ importDrafts: async () => result });
    const source = new CmsWorkbenchRemoteDataSource({ client });
    await assert.rejects(() => source.importDrafts([document("a"), document("b")]), /malformed or incomplete bulk-import result/);
  }
  const { client } = fakeClient({ importDrafts: async () => ({ imported: 2, unexpected: true }) });
  const result = await new CmsWorkbenchRemoteDataSource({ client }).importDrafts([document("a"), document("b")]);
  assert.deepEqual(result, { imported: 2 });
  assert.equal(Object.isFrozen(result), true);
});


test("rejects duplicate or malformed bulk identities before making a remote request", async () => {
 const duplicateIds=fakeClient();
 const duplicateSource=new CmsWorkbenchRemoteDataSource({client:duplicateIds.client});
 await assert.rejects(()=>duplicateSource.importDrafts([{id:"same",type:"project",slug:"one"},{id:"same",type:"project",slug:"two"}]),/duplicate document IDs/);
 assert.equal(duplicateIds.calls.some(call=>call[0]==="importDrafts"),false);
 const duplicateSlugs=fakeClient();
 const slugSource=new CmsWorkbenchRemoteDataSource({client:duplicateSlugs.client});
 await assert.rejects(()=>slugSource.importDrafts([{id:"one",type:"project",slug:"same"},{id:"two",type:"project",slug:"same"}]),/duplicate type\/slug identities/);
 assert.equal(duplicateSlugs.calls.some(call=>call[0]==="importDrafts"),false);
 const wrongType=fakeClient();
 await assert.rejects(()=>new CmsWorkbenchRemoteDataSource({client:wrongType.client}).importDrafts([{id:"one",type:"unknown",slug:"one"}]),/malformed type\/slug identity/);
});

test("enforces the serialized bulk-import byte limit and rejects non-JSON values locally", async () => {
 const {client,calls}=fakeClient();
 const source=new CmsWorkbenchRemoteDataSource({client});
 await assert.rejects(()=>source.importDrafts([{id:"large",payload:"x".repeat(2*1024*1024)}]),/cannot exceed 2 MB/);
 const cyclic={id:"cyclic"};cyclic.self=cyclic;
 await assert.rejects(()=>source.importDrafts([cyclic]),/valid JSON data/);
 assert.equal(calls.some(call=>call[0]==="importDrafts"),false);
});


test("validates and forwards persistent collection ordering", async () => {
  const { client, calls } = fakeClient();
  const source = new CmsWorkbenchRemoteDataSource({ client });
  assert.deepEqual(await source.reorder("project", ["b", "a"]), { type: "project", ids: ["b", "a"] });
  assert.deepEqual(calls[0], ["reorder", "project", ["b", "a"], undefined]);
  await assert.rejects(() => source.reorder("page", ["a"]), /supported collection/);
  const malformed = fakeClient({ reorder: async () => ({ type: "project", ids: ["a"] }) });
  await assert.rejects(() => new CmsWorkbenchRemoteDataSource({ client: malformed.client }).reorder("project", ["a", "b"]), /malformed editorial ordering/);
});
