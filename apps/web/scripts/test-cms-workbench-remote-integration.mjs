import { canNavigateAwayFromCmsDraft } from "../lib/cms/cms-workbench-navigation.mjs";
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
    events.unshift({ id: doc.id+"-a"+doc.version, actorId: "editor", action, resourceType: "content", resourceId: doc.id, previousVersion: previousVersion ?? 0, nextVersion: doc.version, occurredAt: "2026-12-24T10:00:00.000Z", requestId: "request-"+String(doc.version).padStart(8,"0"), metadata: { role: activeRole } });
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
    importDrafts: async (inputs) => {
      write();
      const ids = new Set();
      for (const input of inputs) {
        const id = input.id;
        if (typeof id !== "string" || !id || ids.has(id) || docs.has(id)) {
          throw Object.assign(new Error("CMS import contains a duplicate or invalid ID"), { status: 409, code: "CMS_IMPORT_CONFLICT" });
        }
        ids.add(id);
      }
      for (const input of inputs) {
        const doc = { ...copy(input), version: 1, status: "draft" };
        docs.set(doc.id, doc);
        record(doc, "created", null);
      }
      return { imported: inputs.length };
    },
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
 assert.equal((await session.withdrawFromReview()).status,"draft");
 assert.equal((await session.saveDraft({translations:{en:{title:"Latest edit"}}})).version,5);
 assert.equal((await session.publish()).status,"published");
 assert.equal((await session.archive()).status,"archived");
 assert.equal((await session.restoreArchived()).status,"draft");
 assert.equal((await session.restoreVersion(2)).version,9);
 assert.equal(session.getSnapshot().detail.document.translations.en.title,"Edited");
 assert.equal(session.getSnapshot().detail.document.status,"draft");
 assert.equal(session.getSnapshot().detail.document.version,9);
 assert.ok(session.getSnapshot().detail.audit.some(x=>x.action==="published"));
 assert.ok(session.getSnapshot().detail.audit.some(x=>x.action==="restored"));
 const reloaded=new CmsWorkbenchSession({dataSource:h.source}); await reloaded.load();
 assert.equal(reloaded.getSnapshot().detail.document.id,created.id);
 assert.equal(reloaded.getSnapshot().detail.document.translations.en.title,"Edited");
 assert.equal(reloaded.getSnapshot().detail.document.version,9);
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

test("remote bulk import creates persistent drafts and rejects duplicate IDs atomically", async()=>{
 const h=harness(), session=new CmsWorkbenchSession({dataSource:h.source}); await session.load();
 const result=await session.importDrafts([
  {id:"import-a",type:"page",slug:"import-a",translations:{en:{title:"Imported A"}}},
  {id:"import-b",type:"page",slug:"import-b",translations:{en:{title:"Imported B"}}}
 ]);
 assert.deepEqual(result,{imported:2});
 assert.deepEqual(session.getSnapshot().items.map(item=>item.id).sort(),["import-a","import-b"]);
 const before=session.getSnapshot().items.length;
 await assert.rejects(()=>session.importDrafts([
  {id:"import-c",type:"page",slug:"import-c"},
  {id:"import-a",type:"page",slug:"duplicate"}
 ]),error=>error.status===409&&error.code==="CMS_IMPORT_CONFLICT");
 assert.equal(session.getSnapshot().items.length,before);
 const reloaded=new CmsWorkbenchSession({dataSource:h.source}); await reloaded.load();
 assert.equal(reloaded.getSnapshot().items.length,2);
 assert.ok(reloaded.getSnapshot().items.every(item=>item.status==="draft"));
});

test("confirmed remote writes remain visible when the follow-up history read fails", async()=>{
 let failHistory=false;
 const h=harness();
 const client=h.source.client;
 const wrapped={...client,versions:async(...args)=>{
  if(failHistory){failHistory=false;throw Object.assign(new Error("history temporarily unavailable"),{status:503});}
  return client.versions(...args);
 }};
 const source=new CmsWorkbenchRemoteDataSource({client:wrapped});
 const session=new CmsWorkbenchSession({dataSource:source}); await session.load();
 await session.createDraft({id:"history-failure",slug:"before"});
 failHistory=true;
 const saved=await session.saveDraft({slug:"confirmed"});
 assert.equal(saved.version,2);
 assert.equal(session.getSnapshot().detail.document.slug,"confirmed");
 assert.equal(session.getSnapshot().error.message,"history temporarily unavailable");
 assert.equal(session.getSnapshot().busyAction,null);
 await session.select("history-failure");
 assert.equal(session.getSnapshot().detail.document.slug,"confirmed");
 assert.equal(session.getSnapshot().error,null);
});

test("remote CMS navigation preserves clean drafts and requires explicit discard confirmation",()=>{
 assert.equal(canNavigateAwayFromCmsDraft({dirty:false}),true);
 let prompts=0;
 assert.equal(canNavigateAwayFromCmsDraft({dirty:true,confirmDiscard:()=>{prompts++;return false;}}),false);
 assert.equal(canNavigateAwayFromCmsDraft({dirty:true,confirmDiscard:()=>{prompts++;return true;}}),true);
 assert.equal(prompts,2);
 assert.equal(canNavigateAwayFromCmsDraft({dirty:true}),false);
 assert.throws(()=>canNavigateAwayFromCmsDraft({dirty:"false"}),/dirty state must be explicit/);
});
