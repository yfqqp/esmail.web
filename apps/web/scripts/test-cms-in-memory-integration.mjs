import assert from "node:assert/strict";
import test from "node:test";
import { CmsContentService } from "../lib/cms/content-service.ts";
import { InMemoryCmsRepository } from "../lib/cms/in-memory-repository.mjs";
const translations={
 ar:{title:"الخزان الذكي",summary:"نظام مراقبة المياه",body:"تفاصيل المشروع."},
 en:{title:"Smart Tank",summary:"A water monitoring system",body:"Project details."},
 ru:{title:"Умный бак",summary:"Система контроля воды",body:"Описание проекта."}
};
function setup(roles=["owner"],assuranceLevel="aal2"){
 const repository=new InMemoryCmsRepository({now:()=>"2026-12-23T12:00:00.000Z",idFactory:(()=>{let n=0;return()=> "integration-"+(++n);})()});
 const authorizer={async resolvePrincipal(){return{id:"owner-1",roles,authenticated:true,assuranceLevel};}};
 return {repository,service:new CmsContentService(repository,authorizer)};
}
const newDraft=(id,slug)=>({id,type:"project",slug,status:"draft",translations,tags:["robotics","mechatronics"]});
test("CMS service completes create, edit, review, publish, archive and restore through the real repository",async()=>{
 const {repository,service}=setup();
 const created=await service.createDraft(newDraft("project-smart-tank","smart-tank"),"service-create-001");
 assert.equal(created.version,1);assert.equal(created.status,"draft");
 const edited=await service.saveDraft(created.id,{slug:"smart-tank-v2"},1,"service-edit-001");
 assert.equal(edited.version,2);assert.equal(edited.slug,"smart-tank-v2");
 const review=await service.submitForReview(edited.id,2,"service-review-001");
 assert.equal(review.status,"review");
 const published=await service.publish(review.id,3,"service-publish-01");
 assert.equal(published.status,"published");
 assert.equal((await repository.getPublishedBySlug("project","smart-tank-v2","ar")).id,created.id);
 const archived=await service.archive(published.id,4,"service-archive-01");
 assert.equal(archived.status,"archived");
 const restored=await service.restoreArchived(archived.id,5,"service-restore-01");
 assert.equal(restored.status,"draft");assert.equal(restored.version,6);
 assert.deepEqual((await service.listVersions(restored.id,10)).map(v=>v.version),[6,5,4,3,2,1]);
 assert.equal((await service.getAuditTrail(restored.id,20)).length,6);
});
test("CMS service bulk import persists a complete batch with version and audit records",async()=>{
 const {repository,service}=setup();
 const result=await service.importDrafts([newDraft("project-one","one"),newDraft("project-two","two")],"service-bulk-001");
 assert.deepEqual(result.map(x=>x.version),[1,1]);
 assert.equal((await repository.list({limit:10})).total,2);
 assert.equal((await service.getAuditTrail("project-one",10)).length,1);
});
test("service conflicts and failed bulk writes do not leave partial records",async()=>{
 const {repository,service}=setup();
 const created=await service.createDraft(newDraft("project-one","one"),"service-create-002");
 await service.saveDraft(created.id,{slug:"one-v2"},1,"service-edit-002");
 await assert.rejects(()=>service.saveDraft(created.id,{slug:"stale"},1,"service-stale-001"));
 await assert.rejects(()=>service.importDrafts([newDraft("project-two","two"),newDraft("project-three","two")],"service-bulk-002"));
 assert.equal((await repository.list({limit:10})).total,1);
 assert.equal((await service.getAuditTrail("project-one",10)).length,2);
});
test("low-assurance principals cannot publish or inspect audit history",async()=>{
 const {service}=setup(["editor"],"aal1");
 const created=await service.createDraft(newDraft("project-one","one"),"service-create-003");
 await assert.rejects(()=>service.getAuditTrail(created.id),/permission/i);
 await assert.rejects(()=>service.publish(created.id,1,"service-publish-02"),/permission/i);
});

test("public delivery reads only published content in a supported locale without requiring a CMS session",async()=>{
 const repository=new InMemoryCmsRepository({now:()=>"2026-12-23T12:00:00.000Z"});
 const service=new CmsContentService(repository,{async resolvePrincipal(){return null;}});
 const created=await repository.createWithAudit(newDraft("project-public","public-project"),{actorId:"owner-1",requestId:"public-create-01",expectedVersion:null},{actorId:"owner-1",action:"created",resourceType:"content",resourceId:"project-public",previousVersion:0,nextVersion:1,requestId:"public-create-01"});
 assert.equal(await service.getPublishedBySlug("project","public-project","en"),null);
 const reviewed=await repository.updateWithAudit(created.id,{status:"review"},{actorId:"owner-1",requestId:"public-review-01",expectedVersion:1},{actorId:"owner-1",action:"submitted_for_review",resourceType:"content",resourceId:created.id,previousVersion:1,nextVersion:2,requestId:"public-review-01"});
 await repository.updateWithAudit(reviewed.id,{status:"published",publishedAt:"2026-12-23T12:00:00.000Z",publishedBy:"owner-1"},{actorId:"owner-1",requestId:"public-publish-01",expectedVersion:2},{actorId:"owner-1",action:"published",resourceType:"content",resourceId:created.id,previousVersion:2,nextVersion:3,requestId:"public-publish-01"});
 const delivered=await service.getPublishedBySlug("project","public-project","ru");
 assert.equal(delivered.id,created.id);assert.equal(delivered.status,"published");assert.equal(delivered.translations.ru.title,"Умный бак");
});
test("public delivery rejects malformed route keys and fails closed on a repository returning the wrong record",async()=>{
 const {repository}=setup();
 const service=new CmsContentService(repository,{async resolvePrincipal(){return null;}});
 await assert.rejects(()=>service.getPublishedBySlug("../private","slug","en"),/valid content type/);
 await assert.rejects(()=>service.getPublishedBySlug("project","Uppercase","en"),/valid content type/);
 await assert.rejects(()=>service.getPublishedBySlug("project","valid-slug","fr"),/valid content type/);
 const unsafeRepository={...repository,async getPublishedBySlug(){return fixturePublishedDraft();}};
 function fixturePublishedDraft(){return {id:"secret-draft",type:"project",slug:"valid-slug",status:"draft",version:1,translations,tags:[],updatedAt:"2026-12-23T12:00:00.000Z",updatedBy:"owner-1"};}
 const guarded=new CmsContentService(unsafeRepository,{async resolvePrincipal(){return null;}});
 assert.equal(await guarded.getPublishedBySlug("project","valid-slug","en"),null);
});

test("public listing and detail API serve published translations only through the real CMS service",async()=>{
 const {repository,service}=setup();
 const {createCmsPublicHttpHandler}=await import("../lib/cms/cms-public-http-handler.mjs");
 const handler=createCmsPublicHttpHandler({service,rateLimit:async()=>true});
 const created=await service.createDraft(newDraft("project-public-api","public-api-project"),"public-api-create-01");
 assert.equal((await handler(new Request("https://site.test/api/cms/public?type=project&locale=en"))).status,200);
 await service.submitForReview(created.id,1,"public-api-review-01");
 await service.publish(created.id,2,"public-api-publish-01");
 const listing=await handler(new Request("https://site.test/api/cms/public?type=project&locale=ru"));
 const listed=await listing.json();
 assert.equal(listed.data.total,1);
 assert.equal(listed.data.items[0].title,"Умный бак");
 assert.equal("body" in listed.data.items[0],false);
 const detail=await handler(new Request("https://site.test/api/cms/public?type=project&slug=public-api-project&locale=ar"));
 const detailed=await detail.json();
 assert.equal(detailed.data.body,"تفاصيل المشروع.");
 assert.equal("updatedBy" in detailed.data,false);
 await service.archive(created.id,3,"public-api-archive-01");
 assert.equal((await handler(new Request("https://site.test/api/cms/public?type=project&slug=public-api-project&locale=en"))).status,404);
});
