import assert from "node:assert/strict";
import test from "node:test";
import { CmsWorkbenchSession } from "../lib/cms/cms-workbench-session.mjs";

const doc = (id, version = 1, status = "draft") => ({ id, version, status });
function source(overrides = {}) {
  const store = new Map([["a", doc("a")], ["b", doc("b")]]);
  const data = {
    listAll: async () => ({ items: [...store.values()], total: store.size, loaded: store.size }),
    loadDetail: async (id) => {
      const document = store.get(id);
      if (!document) throw new Error("not found");
      return { document, versions: [], audit: [] };
    },
    createDraft: async (value) => {
      const created = doc(value.id);
      store.set(created.id, created);
      return created;
    },
    reorder: async (type, ids) => { const ordered = ids.map(id => store.get(id)).filter(Boolean); store.clear(); for (const item of ordered) store.set(item.id, item); return { type, ids }; },
    importDrafts: async (values) => {
      for (const value of values) store.set(value.id, doc(value.id));
      return { imported: values.length };
    },
    saveDraft: async (current) => persist(current, current.status),
    submitForReview: async (current) => persist(current, "review"),
    withdrawFromReview: async (current) => persist(current, "draft"),
    publish: async (current) => persist(current, "published"),
    archive: async (current) => persist(current, "archived"),
    restoreArchived: async (current) => persist(current, "draft"),
    restoreVersion: async (current) => persist(current, "draft"),
    ...overrides
  };
  function persist(current, status) {
    const updated = doc(current.id, current.version + 1, status);
    store.set(updated.id, updated);
    return updated;
  }
  return { data, store };
}

test("requires a complete remote source and exposes immutable snapshots", async () => {
  assert.throws(() => new CmsWorkbenchSession({ dataSource: {} }), /complete remote/);
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  assert.equal(session.getSnapshot().status, "ready");
  assert.equal(session.getSnapshot().selectedId, "a");
  assert.ok(Object.isFrozen(session.getSnapshot().items));
  assert.ok(Object.isFrozen(session.getSnapshot().detail));
});

test("notifies subscribers and supports unsubscribe", async () => {
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  let notifications = 0;
  const unsubscribe = session.subscribe(() => notifications++);
  await session.load();
  unsubscribe();
  const previous = notifications;
  await session.select("b");
  assert.ok(previous > 0);
  assert.equal(notifications, previous);
});

test("loads selection and updates list/detail after optimistic save", async () => {
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const saved = await session.saveDraft({ translations: { ar: { title: "عنوان" } } });
  assert.equal(saved.version, 2);
  assert.equal(session.getSnapshot().detail.document.version, 2);
  assert.equal(session.getSnapshot().items.find(item => item.id === "a").version, 2);
});

test("routes every lifecycle action through the remote data source", async () => {
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  assert.equal((await session.submitForReview()).status, "review");
  assert.equal((await session.withdrawFromReview()).status, "draft");
  assert.equal((await session.publish()).status, "published");
  assert.equal((await session.archive()).status, "archived");
  assert.equal((await session.restoreArchived()).status, "draft");
  assert.equal((await session.restoreVersion(1)).version, 7);
});

test("creates and imports drafts through the remote source, never local fallback", async () => {
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const created = await session.createDraft({ id: "new" });
  assert.equal(created.id, "new");
  assert.equal(session.getSnapshot().selectedId, "new");
  assert.deepEqual(await session.importDrafts([{ id: "x" }]), { imported: 1 });
});

test("rejects concurrent mutations and preserves errors without pretending success", async () => {
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  const { data } = source({ saveDraft: async (current) => { await pending; return doc(current.id, 2); } });
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const first = session.saveDraft({ title: "x" });
  await assert.rejects(() => session.archive(), /already in progress/);
  release();
  await first;
  const failing = new CmsWorkbenchSession({ dataSource: source({ publish: async () => { throw new Error("offline"); } }).data });
  await failing.load();
  await assert.rejects(() => failing.publish(), /offline/);
  assert.match(failing.getSnapshot().error.message, /offline/);
  assert.equal(failing.getSnapshot().busyAction, null);
});

test("ignores stale list responses and stale detail responses", async () => {
  let releaseFirstList;
  let listCalls = 0;
  const { data } = source({
    listAll: async (filters) => {
      listCalls++;
      if (listCalls === 1) await new Promise((resolve) => { releaseFirstList = resolve; });
      return { items: [doc(filters.key)], total: 1, loaded: 1 };
    }
  });
  data.loadDetail = async (id) => ({ document: doc(id), versions: [], audit: [] });
  const session = new CmsWorkbenchSession({ dataSource: data });
  const oldLoad = session.load({ key: "old" });
  const newLoad = session.load({ key: "new" });
  await newLoad;
  releaseFirstList();
  await oldLoad;
  assert.equal(session.getSnapshot().items[0].id, "new");
});

test("prevents a stale collection read from overwriting a committed mutation", async () => {
  let listCalls = 0;
  let releaseStaleList;
  let signalStaleListStarted;
  const staleListStarted = new Promise((resolve) => { signalStaleListStarted = resolve; });
  const staleList = new Promise((resolve) => { releaseStaleList = resolve; });
  const { data } = source({
    listAll: async () => {
      listCalls += 1;
      if (listCalls === 2) {
        signalStaleListStarted();
        await staleList;
      }
      return { items: [doc("a")], total: 1, loaded: 1 };
    }
  });
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const pendingReload = session.load({ status: "draft" });
  await staleListStarted;
  await session.publish();
  releaseStaleList();
  await pendingReload;
  const snapshot = session.getSnapshot();
  assert.equal(snapshot.items[0].status, "published");
  assert.equal(snapshot.detail.document.status, "published");
  assert.equal(snapshot.detail.document.version, 2);
});

test("keeps the selected detail and collection coherent after a mutation", async () => {
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  await session.publish();
  const snapshot = session.getSnapshot();
  assert.equal(snapshot.detail.document.status, "published");
  assert.equal(snapshot.items.find(item => item.id === snapshot.selectedId).status, "published");
  assert.equal(snapshot.detail.document.version, 2);
});

test("ignores a stale detail response after a newer selection", async () => {
  let releaseOld;
  const { data } = source({
    loadDetail: async (id) => {
      if (id === "a") await new Promise((resolve) => { releaseOld = resolve; });
      return { document: doc(id, id === "b" ? 2 : 1), versions: [], audit: [] };
    }
  });
  const session = new CmsWorkbenchSession({ dataSource: data });
  const oldSelection = session.select("a");
  const newSelection = session.select("b");
  await newSelection;
  releaseOld();
  await oldSelection;
  assert.equal(session.getSnapshot().selectedId, "b");
  assert.equal(session.getSnapshot().detail.document.id, "b");
  assert.equal(session.getSnapshot().detail.document.version, 2);
});


test("a deliberate selection invalidates an older in-flight collection load", async () => {
  let releaseList;
  let signalList;
  const listStarted = new Promise((resolve) => { signalList = resolve; });
  const pendingList = new Promise((resolve) => { releaseList = resolve; });
  const { data } = source({
    listAll: async () => {
      signalList();
      await pendingList;
      return { items: [doc("a")], total: 1, loaded: 1 };
    },
    loadDetail: async (id) => ({ document: doc(id, id === "b" ? 4 : 1), versions: [], audit: [] })
  });
  const session = new CmsWorkbenchSession({ dataSource: data });
  const oldLoad = session.load({ search: "old-filter" });
  await listStarted;
  await session.select("b");
  releaseList();
  await oldLoad;
  const snapshot = session.getSnapshot();
  assert.equal(snapshot.selectedId, "b");
  assert.equal(snapshot.detail.document.id, "b");
  assert.equal(snapshot.detail.document.version, 4);
  assert.deepEqual(snapshot.items, []);
});


test("rejects external selection and reload while a mutation is in flight without losing the committed selection", async () => {
  let releaseSave;
  let signalSave;
  const saveStarted = new Promise((resolve) => { signalSave = resolve; });
  const pendingSave = new Promise((resolve) => { releaseSave = resolve; });
  const { data, store } = source({ saveDraft: async (current) => {
    signalSave();
    await pendingSave;
    const updated = doc(current.id, current.version + 1, "published");
    store.set(updated.id, updated);
    return updated;
  } });
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const save = session.saveDraft({ title: "committed" });
  await saveStarted;
  await assert.rejects(() => session.select("b"), /already in progress/);
  await assert.rejects(() => session.load({ search: "new query" }), /already in progress/);
  assert.equal(session.getSnapshot().selectedId, "a");
  releaseSave();
  await save;
  const snapshot = session.getSnapshot();
  assert.equal(snapshot.selectedId, "a");
  assert.equal(snapshot.detail.document.status, "published");
  assert.equal(snapshot.detail.document.version, 2);
  assert.equal(snapshot.items.find((item) => item.id === "a").status, "published");
});


test("deep-freezes nested document, version and audit snapshots", async () => {
  const { data } = source();
  data.loadDetail = async (id) => ({
    document: { ...doc(id), translations: { en: { title: "Original" } } },
    versions: [{ version: 1, snapshot: { translations: { en: { title: "Original" } } } }],
    audit: [{ action: "created", metadata: { source: "test" } }]
  });
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const detail = session.getSnapshot().detail;
  assert.ok(Object.isFrozen(detail.document.translations.en));
  assert.ok(Object.isFrozen(detail.versions[0].snapshot.translations.en));
  assert.ok(Object.isFrozen(detail.audit[0].metadata));
  assert.throws(() => { detail.audit[0].metadata.source = "changed"; }, TypeError);
});

test("isolates subscriber exceptions so they cannot interrupt state commits", async () => {
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  let notified = 0;
  session.subscribe(() => { throw new Error("broken observer"); });
  session.subscribe(() => { notified += 1; });
  await session.load();
  assert.ok(notified > 0);
  assert.equal(session.getSnapshot().status, "ready");
});

test("keeps a confirmed server mutation visible when the follow-up detail refresh fails", async () => {
  const store = new Map([["a", doc("a")]]);
  let detailCalls = 0;
  const { data } = source({
    loadDetail: async (id) => {
      detailCalls += 1;
      if (detailCalls > 1) throw new Error("history service unavailable");
      return { document: store.get(id), versions: [{ version: 1 }], audit: [{ action: "created" }] };
    },
    publish: async (current) => {
      const updated = doc(current.id, current.version + 1, "published");
      store.set(updated.id, updated);
      return updated;
    }
  });
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const published = await session.publish();
  const snapshot = session.getSnapshot();
  assert.equal(published.status, "published");
  assert.equal(snapshot.items.find(item => item.id === "a").status, "published");
  assert.equal(snapshot.detail.document.status, "published");
  assert.equal(snapshot.detail.document.version, 2);
  assert.equal(snapshot.detail.versions.length, 1);
  assert.match(snapshot.error.message, /history service unavailable/);
  assert.equal(snapshot.busyAction, null);
});

test("rejects malformed detail payloads and mismatched document identities", async () => {
  const malformed = source({ loadDetail: async () => ({ document: doc("a"), versions: null, audit: [] }) });
  const session = new CmsWorkbenchSession({ dataSource: malformed.data });
  await assert.rejects(() => session.load(), /malformed document history/);
  const mismatch = source({ loadDetail: async () => ({ document: doc("other"), versions: [], audit: [] }) });
  const other = new CmsWorkbenchSession({ dataSource: mismatch.data });
  await assert.rejects(() => other.select("a"), /different document/);
});

test("rejects duplicate documents in a remote collection before exposing an ambiguous list", async () => {
  const { data } = source({ listAll: async () => ({ items: [doc("a"), doc("a")], total: 2, loaded: 2 }) });
  const session = new CmsWorkbenchSession({ dataSource: data });
  await assert.rejects(() => session.load(), /duplicate content identifiers/);
  assert.equal(session.getSnapshot().status, "error");
});

test("rejects mutation responses that change identity or fail to advance version", async () => {
  const { data } = source({ publish: async () => doc("other", 2, "published") });
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  await assert.rejects(() => session.publish(), /invalid document identity or version/);
  assert.equal(session.getSnapshot().detail.document.id, "a");
  assert.equal(session.getSnapshot().busyAction, null);
});

test("reads a complete collection without mutating the current workbench selection", async () => {
  const { data } = source();
  let requestedFilters;
  const originalList = data.listAll;
  data.listAll = async (filters) => { requestedFilters = filters; return originalList(filters); };
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load({ status: "draft" });
  const selectedBefore = session.getSnapshot().selectedId;
  const result = await session.listAll({});
  assert.deepEqual(requestedFilters, {});
  assert.deepEqual(result.items.map(item => item.id), ["a", "b"]);
  assert.equal(session.getSnapshot().selectedId, selectedBefore);
  assert.deepEqual(session.getSnapshot().filters, { status: "draft" });
});
test("rejects malformed or duplicate results from direct collection reads", async () => {
  const malformed = source({ listAll: async () => ({ items: [doc("a"), doc("a")] }) });
  const session = new CmsWorkbenchSession({ dataSource: malformed.data });
  await assert.rejects(() => session.listAll({}), /duplicate content identifiers/);
});


test("persists manual ordering through the remote source and refreshes the collection", async () => {
  const { data } = source();
  const session = new CmsWorkbenchSession({ dataSource: data });
  await session.load();
  const result = await session.reorder("project", ["b", "a"]);
  assert.deepEqual(result, { type: "project", ids: ["b", "a"] });
  assert.deepEqual(session.getSnapshot().items.map(item => item.id), ["b", "a"]);
  await assert.rejects(() => session.reorder("experience", ["a"]), /supported CMS collection/);
});
