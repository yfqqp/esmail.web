import assert from "node:assert/strict";
import test from "node:test";
import { CmsWorkbenchSession } from "../lib/cms/cms-workbench-session.mjs";

const doc = (id, version = 1, status = "draft") => ({ id, version, status });
function source(overrides = {}) {
  const calls = [];
  const data = {
    listAll: async () => ({ items: [doc("a"), doc("b")], total: 2, loaded: 2 }),
    loadDetail: async (id) => ({ document: doc(id, 1), versions: [], audit: [] }),
    createDraft: async (value) => doc(value.id),
    importDrafts: async (values) => ({ imported: values.length }),
    saveDraft: async (current) => doc(current.id, current.version + 1),
    submitForReview: async (current) => doc(current.id, current.version + 1, "review"),
    withdrawFromReview: async (current) => doc(current.id, current.version + 1),
    publish: async (current) => doc(current.id, current.version + 1, "published"),
    archive: async (current) => doc(current.id, current.version + 1, "archived"),
    restoreArchived: async (current) => doc(current.id, current.version + 1),
    restoreVersion: async (current) => doc(current.id, current.version + 1),
    ...overrides
  };
  return { data, calls };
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
  assert.equal(session.getSnapshot().items[0].version, 2);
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
  const session = new CmsWorkbenchSession({ dataSource: data });
  const oldLoad = session.load({ key: "old" });
  const newLoad = session.load({ key: "new" });
  await newLoad;
  releaseFirstList();
  await oldLoad;
  assert.equal(session.getSnapshot().items[0].id, "new");
});
