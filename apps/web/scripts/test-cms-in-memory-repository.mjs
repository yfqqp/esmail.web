import assert from "node:assert/strict";
import test from "node:test";
import { InMemoryCmsRepository } from "../lib/cms/in-memory-repository.mjs";
const translations={ar:{title:"الخزان الذكي",summary:"مراقبة المياه",body:"تفاصيل المشروع"},en:{title:"Smart Tank",summary:"Water monitoring",body:"Project details"},ru:{title:"Умный бак",summary:"Контроль воды",body:"Описание проекта"}};
const draft=(id="project-one",slug="one")=>({id,type:"project",slug,status:"draft",translations,tags:["robotics"]});
const ctx=(requestId="request-0001",expectedVersion=null)=>({actorId:"editor-1",requestId,expectedVersion});
const event=(id,requestId="request-0001",previousVersion=0,nextVersion=1)=>({actorId:"editor-1",action:previousVersion?"updated":"created",resourceType:"content",resourceId:id,previousVersion,nextVersion,requestId});
let sequence=0; const make=(options={})=>new InMemoryCmsRepository({now:()=>"2026-12-23T12:00:00.000Z",idFactory:()=>"id-"+(++sequence),...options});
test("creates a versioned document and matching audit event atomically",async()=>{const r=make();const d=await r.createWithAudit(draft(),ctx(),event("project-one"));assert.equal(d.version,1);assert.equal(d.updatedBy,"editor-1");assert.equal((await r.getAuditTrail(d.id)).length,1);assert.equal((await r.listVersions(d.id))[0].version,1);});
test("idempotent create retries do not duplicate audit or versions",async()=>{const r=make();const a=await r.createWithAudit(draft(),ctx(),event("project-one"));assert.deepEqual(await r.createWithAudit(draft(),ctx(),event("project-one")),a);assert.equal((await r.getAuditTrail(a.id)).length,1);assert.equal((await r.listVersions(a.id)).length,1);});
test("rejects duplicate IDs and duplicate type/slug pairs",async()=>{const r=make();await r.createWithAudit(draft(),ctx(),event("project-one"));await assert.rejects(()=>r.createWithAudit(draft("project-one","two"),ctx("request-0002"),event("project-one","request-0002")));await assert.rejects(()=>r.createWithAudit(draft("project-two","one"),ctx("request-0003"),event("project-two","request-0003")));});
test("updates enforce optimistic concurrency and preserve historical snapshots",async()=>{const r=make();await r.createWithAudit(draft(),ctx(),event("project-one"));const d=await r.updateWithAudit("project-one",{slug:"one-v2"},ctx("request-0002",1),event("project-one","request-0002",1,2));assert.equal(d.version,2);assert.equal((await r.getVersion("project-one",1)).snapshot.slug,"one");await assert.rejects(()=>r.updateWithAudit("project-one",{},ctx("request-0003",1),event("project-one","request-0003",1,2)),/conflict/);});
test("failed commit hook leaves document, versions and audit untouched",async()=>{const r=make({beforeCommit:()=>{throw new Error("simulated transaction failure");}});await assert.rejects(()=>r.createWithAudit(draft(),ctx(),event("project-one")));assert.equal(await r.getById("project-one"),null);assert.equal((await r.getAuditTrail("project-one")).length,0);assert.equal((await r.listVersions("project-one")).length,0);});
test("bulk creation validates all records before one atomic commit",async()=>{const r=make(),items=[draft("project-one","one"),draft("project-two","two")],events=items.map(x=>event(x.id));const saved=await r.createManyWithAudit(items,ctx(),events);assert.equal(saved.length,2);assert.equal((await r.list({limit:10})).total,2);assert.equal((await r.getAuditTrail("project-two")).length,1);const bad=[draft("project-three","three"),draft("project-four","two")];await assert.rejects(()=>r.createManyWithAudit(bad,ctx("request-0002"),bad.map(x=>event(x.id,"request-0002"))));assert.equal((await r.list({limit:10})).total,2);});
test("bulk retries are idempotent",async()=>{const r=make(),items=[draft("project-one","one"),draft("project-two","two")],events=items.map(x=>event(x.id));const a=await r.createManyWithAudit(items,ctx(),events);assert.deepEqual(await r.createManyWithAudit(items,ctx(),events),a);assert.equal((await r.list({limit:10})).total,2);assert.equal((await r.getAuditTrail("project-one")).length,1);});
test("filters and paginates deterministically without exposing mutable internal state",async()=>{const r=make();await r.createWithAudit(draft("project-one","one"),ctx(),event("project-one"));await r.createWithAudit(draft("project-two","two"),ctx("request-0002"),event("project-two","request-0002"));const first=await r.list({search:"SMART",locale:"en",limit:1});assert.equal(first.total,2);assert.ok(first.nextCursor);first.items[0].translations.en.title="tampered";const second=await r.list({limit:1,cursor:first.nextCursor});assert.equal(second.items.length,1);assert.equal((await r.list({search:"tampered"})).total,0);});
test("published lookup requires published status and requested locale",async()=>{const r=make();await r.createWithAudit(draft(),ctx(),event("project-one"));assert.equal(await r.getPublishedBySlug("project","one","en"),null);await r.updateWithAudit("project-one",{status:"published",publishedAt:"2026-12-23T12:00:00.000Z",publishedBy:"publisher"},ctx("request-0002",1),event("project-one","request-0002",1,2));assert.equal((await r.getPublishedBySlug("project","one","ru")).status,"published");assert.equal(await r.getPublishedBySlug("project","one","fr"),null);});
test("bounds pagination, audit and version reads",async()=>{const r=make();await assert.rejects(()=>r.list({limit:101}));await assert.rejects(()=>r.list({cursor:"1.5"}));await assert.rejects(()=>r.getAuditTrail("project-one",101));await assert.rejects(()=>r.listVersions("project-one",51));});

test("concurrent writes from the same expected version allow only one winner",async()=>{
 const r=make(); await r.createWithAudit(draft(),ctx(),event("project-one"));
 const writes=await Promise.allSettled([
  r.updateWithAudit("project-one",{slug:"winner-a"},ctx("request-race01",1),event("project-one","request-race01",1,2)),
  r.updateWithAudit("project-one",{slug:"winner-b"},ctx("request-race02",1),event("project-one","request-race02",1,2))
 ]);
 assert.equal(writes.filter(x=>x.status==="fulfilled").length,1);
 assert.equal(writes.filter(x=>x.status==="rejected").length,1);
 assert.equal((await r.getById("project-one")).version,2);
 assert.equal((await r.listVersions("project-one")).length,2);
 assert.equal((await r.getAuditTrail("project-one")).length,2);
});
test("failed bulk transaction leaves every document, version and audit event untouched",async()=>{
 const r=make({beforeCommit:({operation})=>{if(operation==="createManyWithAudit")throw new Error("bulk transaction aborted");}});
 const items=[draft("project-one","one"),draft("project-two","two")];
 await assert.rejects(()=>r.createManyWithAudit(items,ctx(),items.map(x=>event(x.id))));
 assert.equal((await r.list({limit:10})).total,0);
 assert.equal((await r.getAuditTrail("project-one")).length,0);
 assert.equal((await r.listVersions("project-two")).length,0);
});


test("idempotency keys are scoped to actor and reject payload changes",async()=>{
 const r=make();
 const first=await r.createWithAudit(draft("project-one","one"),ctx("request-shared1"),event("project-one","request-shared1"));
 assert.deepEqual(await r.createWithAudit(draft("project-one","one"),ctx("request-shared1"),event("project-one","request-shared1")),first);
 await assert.rejects(
  ()=>r.createWithAudit(draft("project-one","changed"),ctx("request-shared1"),event("project-one","request-shared1")),
  error=>error.code==="CMS_IDEMPOTENCY_CONFLICT"
 );
 const otherActor={actorId:"editor-2",requestId:"request-shared1",expectedVersion:null};
 await assert.rejects(
  ()=>r.createWithAudit(draft("project-one","one"),otherActor,{...event("project-one","request-shared1"),actorId:"editor-2"}),
  /ID already exists/
 );
 assert.equal((await r.getAuditTrail("project-one")).length,1);
});

test("update idempotency is scoped and binds the full mutation payload",async()=>{
 const r=make();
 await r.createWithAudit(draft(),ctx("request-create1"),event("project-one","request-create1"));
 const updateContext=ctx("request-update1",1);
 const updateAudit=event("project-one","request-update1",1,2);
 const first=await r.updateWithAudit("project-one",{slug:"renamed"},updateContext,updateAudit);
 assert.deepEqual(await r.updateWithAudit("project-one",{slug:"renamed"},updateContext,updateAudit),first);
 await assert.rejects(
  ()=>r.updateWithAudit("project-one",{slug:"different"},updateContext,updateAudit),
  error=>error.code==="CMS_IDEMPOTENCY_CONFLICT"
 );
 assert.equal((await r.getById("project-one")).slug,"renamed");
 assert.equal((await r.getAuditTrail("project-one")).length,2);
});

test("bulk idempotency rejects a changed batch without partially writing it",async()=>{
 const r=make();
 const items=[draft("project-one","one"),draft("project-two","two")];
 const audits=items.map(x=>event(x.id,"request-bulk01"));
 await r.createManyWithAudit(items,ctx("request-bulk01"),audits);
 const changed=[draft("project-one","one"),draft("project-three","three")];
 const changedAudits=changed.map(x=>event(x.id,"request-bulk01"));
 await assert.rejects(
  ()=>r.createManyWithAudit(changed,ctx("request-bulk01"),changedAudits),
  error=>error.code==="CMS_IDEMPOTENCY_CONFLICT"
 );
 assert.equal((await r.list({limit:10})).total,2);
 assert.equal((await r.getAuditTrail("project-one")).length,1);
});


test("reorders a complete project collection without changing document versions", async () => {
  const documents = [
    { ...draft("project-a", "a"), version: 1, updatedAt: "2026-12-22T12:00:00.000Z", updatedBy: "editor-1" },
    { ...draft("project-b", "b"), version: 3, updatedAt: "2026-12-23T12:00:00.000Z", updatedBy: "editor-1" }
  ];
  const repository = make({ documents });
  const result = await repository.reorder("project", ["project-a", "project-b"], ctx("request-order-1"));
  assert.deepEqual(result.ids, ["project-a", "project-b"]);
  assert.deepEqual((await repository.list({ type: "project" })).items.map(item => item.id), result.ids);
  assert.equal((await repository.getById("project-b")).version, 3);
  assert.deepEqual(await repository.reorder("project", result.ids, ctx("request-order-1")), result);
  await assert.rejects(() => repository.reorder("project", ["project-a"], ctx("request-order-2")), /collection changed/);
});
