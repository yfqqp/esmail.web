import assert from "node:assert/strict";
import test from "node:test";
import { CmsWorkbenchRemoteDataSource } from "../lib/cms/cms-workbench-remote-data-source.mjs";
import { CmsWorkbenchSession } from "../lib/cms/cms-workbench-session.mjs";

function harness(role = "owner") {
  const docs = new Map(), versions = new Map(), audit = new Map();
  let activeRole = role;
  const copy = value => structuredClone(value);
  const write = () => { if (!["owner", "admin", "editor"].includes(activeRole)) throw Object.assign(new Error("CMS permission denied"), { status: 403, code: "CMS_FORBIDDEN" }); };
  const current = (id, version) => {
    const doc = docs.get(id);
    if (!doc) throw Object.assign(new Error("not found"), { status: 404 });
    if (doc.version !== version) throw Object.assign(new Error("CMS version conflict"), { status: 409, code: "CMS_VERSION_CONFLICT" });
    return doc;
  };
  const record = (doc, action, previousVersion) => {
    const snapshot = copy(doc);
    const history = versions.get(doc.id) ?? [];
    history.unshift({ id: doc.id+"-v"+doc.version, resourceId: doc.id, version: doc.version, snapshot, createdAt: "2026-12-24T10:00:00.000Z", createdBy: "editor" });
    versions.set(doc.id, history);
    const events = audit.get(doc.id) ?? [];
    events.unshift({ id: doc.id+"-a"+doc.version, actorId: "editor", action, resourceType: "content", resourceId: doc.id, previousVersion, nextVersion: doc.version, occurredAt: "2026-12-24T10:00:00.000Z", requestId: "request-"+String(doc.version).padStart(8,"0"), metadata: { role: activeRole } });
    audit.set(doc.id, events);
    return copy(doc);
  };
  const update = (id, expected, action, patch = {}, status) => {
    write(); const before = current(id, expected);
    const after = { ...before, ...copy(patch), ...(status ? { status } : {}), version: before.version+1 };
    docs.set(id, after); return record(after, action, before.version);
  };
  const client = {
    list: async () => ({ items: [...docs.values()].map(copy), nextCursor: null, total: docs.size }),
    get: async id => copy(docs.get(id) ?? null),
    versions: async (id, limit) => (versions.get(id) ?? []).slice(0,limit).map(copy),
    audit: async (id, limit) => (audit.get(id) ?? []).slice(0,limit).map(copy),
    createDraft: async input => { write(); const doc={...copy(input), id:input.id ?? "draft-1", version:1, status:"draft"}; docs.set(doc.id,doc); return record(doc,"created",null); },
    importDrafts: async () => { write(); return { imported:0 }; },
    saveDraft: async (id,patch,v) => update(id,v,"updated",patch),
    submitForReview: async (id,v) => update(id,v,"submitted_for_review",{},"review"),
    withdrawFromReview: async (id,v) => update(id,v,"updated",{},"draft"),
    publish: async (id,v) => update(id,v,"published",{},"published"),
    archive: async (id,v) => update(id,v,"archived",{},"archived"),
    restoreArchived: async (id,v) => update(id,v,"restored",{},"draft"),
    restoreVersion: async (id,source,v) => { const item=(versions.get(id)??[]).find(x=>x.version===source); if(!item) throw new Error("version missing"); return update(id,v,"restored",item.snapshot,"draft"); }
  };
  return { source:new CmsWorkbenchRemoteDataSource({client}), setRole(value){activeRole=value;}, externalUpdate(id){const before=docs.get(id);const after={...before,slug:"server-wins",version:before.version+1};docs.set(id,after);record(after,"updated",before.version);} };
}

test("remote API lifecycle persists create, edit, review, publish, archive and restore", async()=>{
 const h=harness(), session=new CmsWorkbenchSession({dataSource:h.source}); await session.load();
 const created=await session.createDraft({id:"lifecycle",slug:"lifecycle",translations:{en:{title:"Original"}}});
 assert.equal(created.status,"draft");
 assert.equal((await session.saveDraft({translations:{en:{title:"Edited"}}})).version,2);
 assert.equal((await session.submitForReview()).status,"review");
 assert.equal((await session.publish()).status,"published");
 assert.equal((await session.archive()).status,"archived");
 assert.equal((await session.restoreArchived()).status,"draft");
 assert.equal(session.getSnapshot().detail.document.version,6);
 assert.ok(session.getSnapshot().detail.audit.some(x=>x.action==="published"));
 const reloaded=new CmsWorkbenchSession({dataSource:h.source}); await reloaded.load();
 assert.equal(reloaded.getSnapshot().detail.document.id,created.id);
 assert.equal(reloaded.getSnapshot().detail.document.translations.en.title,"Edited");
});

test("optimistic conflict is surfaced and explicit reload adopts server state", async()=>{
 const h=harness(), session=new CmsWorkbenchSession({dataSource:h.source}); await session.load();
 await session.createDraft({id:"conflict",slug:"local"}); h.externalUpdate("conflict");
 await assert.rejects(()=>session.saveDraft({slug:"stale"}),e=>e.status===409&&e.code==="CMS_VERSION_CONFLICT");
 assert.equal(session.getSnapshot().detail.document.version,1);
 await session.load();
 assert.equal(session.getSnapshot().detail.document.version,2);
 assert.equal(session.getSnapshot().detail.document.slug,"server-wins");
});

test("permission denial never appears as a successful optimistic mutation", async()=>{
 const h=harness(), session=new CmsWorkbenchSession({dataSource:h.source}); await session.load();
 await session.createDraft({id:"protected",slug:"protected"}); h.setRole("viewer");
 await assert.rejects(()=>session.publish(),e=>e.status===403&&e.code==="CMS_FORBIDDEN");
 assert.equal(session.getSnapshot().detail.document.status,"draft");
 assert.equal(session.getSnapshot().busyAction,null);
 assert.equal(session.getSnapshot().error.code,"CMS_FORBIDDEN");
});

test("failed action can be retried after authorization is restored", async()=>{
 const h=harness(), session=new CmsWorkbenchSession({dataSource:h.source}); await session.load();
 await session.createDraft({id:"retry",slug:"retry"}); h.setRole("viewer");
 await assert.rejects(()=>session.submitForReview(),/permission denied/);
 h.setRole("editor");
 assert.equal((await session.submitForReview()).status,"review");
 assert.equal(session.getSnapshot().error,null);
});
