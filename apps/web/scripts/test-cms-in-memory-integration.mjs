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
