import test from "node:test";
import assert from "node:assert/strict";
import {pageDraftStorageKey,pageWorkspaceConstants,readPageWorkspace,writePageWorkspace} from "../lib/editor/page-workspace.mjs";
import {createPageWorkspaceBackup,parsePageWorkspaceBackup,restorePageWorkspaceBackup,pageWorkspaceBackupConstants} from "../lib/editor/page-workspace-backup.mjs";
import {writeLocalDraft,readLocalDraft} from "../lib/editor/local-draft-store.mjs";
import {appendPageRevision,readPageRevisions,pageRevisionHistoryConstants} from "../lib/editor/page-revision-history.mjs";
function storage(seed={},failOnWrite=null){const values=new Map(Object.entries(seed));let writes=0;return{getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>{writes++;if(failOnWrite!==null&&writes===failOnWrite)throw Error("Quota exceeded");values.set(k,String(v));},removeItem:k=>values.delete(k),values};}
const page=(slug,text,version=1)=>({id:"page-"+slug,slug,status:"draft",version,nodes:[{id:"heading-"+slug,type:"heading",props:{level:1},content:{ar:text,en:text,ru:text}}]});
const utf8=value=>new TextEncoder().encode(value).byteLength;
test("workspace backup includes active edits, every saved page and each page revision timeline",()=>{
 const s=storage(),workspace={schemaVersion:1,slugs:["home","about"],activeSlug:"about"};writePageWorkspace(s,workspace);writeLocalDraft(s,pageDraftStorageKey("home"),page("home","Home snapshot"),"2026-12-24T08:00:00Z");
 appendPageRevision(s,"home",page("home","Home v1"),"2026-12-24T09:00:00Z");appendPageRevision(s,"home",page("home","Home v2",2),"2026-12-24T09:30:00Z");appendPageRevision(s,"about",page("about","About v1"),"2026-12-24T09:45:00Z");
 const raw=createPageWorkspaceBackup(s,workspace,page("about","About current edits"),"2026-12-24T10:00:00Z"),backup=parsePageWorkspaceBackup(raw);
 assert.deepEqual(backup.workspace,workspace);assert.equal(backup.pages.length,2);
 assert.equal(backup.pages.find(p=>p.slug==="home").document.nodes[0].content.ar,"Home snapshot");
 assert.equal(backup.pages.find(p=>p.slug==="about").document.nodes[0].content.ar,"About current edits");
 assert.equal(backup.pages.find(p=>p.slug==="home").savedAt,"2026-12-24T08:00:00Z");
 assert.equal(backup.pages.find(p=>p.slug==="about").savedAt,"2026-12-24T10:00:00Z");
 assert.equal(backup.pages.find(p=>p.slug==="home").revisions.length,2);assert.equal(backup.pages.find(p=>p.slug==="about").revisions.length,1);
 assert.ok(utf8(raw)<=pageWorkspaceBackupConstants.MAX_BACKUP_BYTES);
});
test("workspace backup refuses export when a non-active page draft is missing",()=>{const s=storage(),workspace={schemaVersion:1,slugs:["home","about"],activeSlug:"home"};assert.throws(()=>createPageWorkspaceBackup(s,workspace,page("home","Home")),/draft for page \/about is missing/);});
test("workspace restore replaces pages and revision timelines and clears removed-page history",()=>{
 const s=storage(),old={schemaVersion:1,slugs:["home","old-page"],activeSlug:"old-page"};writePageWorkspace(s,old);writeLocalDraft(s,pageDraftStorageKey("home"),page("home","Old home"));writeLocalDraft(s,pageDraftStorageKey("old-page"),page("old-page","Remove me"));appendPageRevision(s,"old-page",page("old-page","Old history"));
 const backup={kind:"qamariya-editor-workspace",schemaVersion:1,savedAt:"2026-12-24T10:00:00Z",workspace:{schemaVersion:1,slugs:["home","about"],activeSlug:"about"},pages:[
 {slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("home","Restored home"),revisions:[{id:"rev-home",savedAt:"2026-12-24T09:00:00Z",document:page("home","Home historic")}]},
 {slug:"about",savedAt:"2026-12-24T10:00:00Z",document:page("about","Restored about"),revisions:[{id:"rev-about",savedAt:"2026-12-24T09:30:00Z",document:page("about","About historic")}]}
 ]};
 const result=restorePageWorkspaceBackup(s,backup);
 assert.equal(result.restoredPages,2);assert.equal(result.restoredRevisionCount,2);assert.deepEqual(readPageWorkspace(s),backup.workspace);
 assert.equal(readLocalDraft(s,pageDraftStorageKey("home")).document.nodes[0].content.ar,"Restored home");
 assert.equal(readLocalDraft(s,pageDraftStorageKey("about")).document.nodes[0].content.ar,"Restored about");
 assert.equal(readPageRevisions(s,"home")[0].document.nodes[0].content.ar,"Home historic");
 assert.equal(readPageRevisions(s,"about")[0].document.nodes[0].content.ar,"About historic");
 assert.equal(s.getItem(pageDraftStorageKey("old-page")),null);assert.equal(s.getItem(pageRevisionHistoryConstants.KEY_PREFIX+"old-page"),null);
});
test("legacy backups without revision arrays remain valid and clear stale incoming history",()=>{
 const s=storage();appendPageRevision(s,"home",page("home","stale"));
 const legacy={kind:"qamariya-editor-workspace",schemaVersion:1,savedAt:"2026-12-24T10:00:00Z",workspace:{schemaVersion:1,slugs:["home"],activeSlug:"home"},pages:[{slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("home","Legacy restore")}]};
 const parsed=parsePageWorkspaceBackup(JSON.stringify(legacy));assert.deepEqual(parsed.pages[0].revisions,[]);
 restorePageWorkspaceBackup(s,legacy);assert.deepEqual(readPageRevisions(s,"home"),[]);
});
test("invalid or incomplete backups are rejected before storage changes",()=>{
 const s=storage();writePageWorkspace(s,{schemaVersion:1,slugs:["home"],activeSlug:"home"});writeLocalDraft(s,pageDraftStorageKey("home"),page("home","Keep me"));const before=new Map(s.values);
 const valid={kind:"qamariya-editor-workspace",schemaVersion:1,savedAt:"2026-12-24T10:00:00Z",workspace:{schemaVersion:1,slugs:["home","about"],activeSlug:"home"},pages:[{slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("home","Partial")}]};
 assert.throws(()=>parsePageWorkspaceBackup(JSON.stringify(valid)),/exactly one draft/);assert.throws(()=>parsePageWorkspaceBackup("{broken"),/not valid JSON/);assert.throws(()=>parsePageWorkspaceBackup("x".repeat(pageWorkspaceBackupConstants.MAX_BACKUP_BYTES+1)),/5 MB/);
 const malformed={...valid,workspace:{schemaVersion:1,slugs:["home"],activeSlug:"home"},pages:[{slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("home","Partial"),revisions:[{id:"bad",savedAt:"no-date",document:page("home","bad")} ]}]};
 assert.throws(()=>parsePageWorkspaceBackup(JSON.stringify(malformed)),/exactly one draft|malformed|valid JSON|valid timestamp/i);assert.deepEqual(new Map(s.values),before);
});
test("storage failure rolls pages, revision histories and workspace index back together",()=>{
 const s=storage();writePageWorkspace(s,{schemaVersion:1,slugs:["home"],activeSlug:"home"});writeLocalDraft(s,pageDraftStorageKey("home"),page("home","Original"));appendPageRevision(s,"home",page("home","Original history"));const before=new Map(s.values);
 const backup={kind:"qamariya-editor-workspace",schemaVersion:1,savedAt:"2026-12-24T10:00:00Z",workspace:{schemaVersion:1,slugs:["home","about"],activeSlug:"about"},pages:[
 {slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("home","Replacement"),revisions:[{id:"new-home",savedAt:"2026-12-24T09:00:00Z",document:page("home","New history")}]},
 {slug:"about",savedAt:"2026-12-24T10:00:00Z",document:page("about","New page"),revisions:[]}
 ]};
 let writes=0;const failing={getItem:k=>s.getItem(k),setItem:(k,v)=>{writes++;if(writes===3)throw Error("Quota exceeded");s.setItem(k,v);},removeItem:k=>s.removeItem(k)};
 assert.throws(()=>restorePageWorkspaceBackup(failing,backup),/Quota exceeded/);assert.deepEqual(new Map(s.values),before);assert.equal(readLocalDraft(s,pageDraftStorageKey("home")).document.nodes[0].content.ar,"Original");assert.equal(readPageRevisions(s,"home")[0].document.nodes[0].content.ar,"Original history");
});
test("workspace backup rejects mismatched slugs and duplicate page entries",()=>{
 const backup={kind:"qamariya-editor-workspace",schemaVersion:1,savedAt:"2026-12-24T10:00:00Z",workspace:{schemaVersion:1,slugs:["home"],activeSlug:"home"},pages:[{slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("not-home","Mismatch")}]};
 assert.throws(()=>parsePageWorkspaceBackup(JSON.stringify(backup)),/does not match/);
});

test("workspace backups require the supported workspace schema version",()=>{
 const valid={kind:"qamariya-editor-workspace",schemaVersion:1,savedAt:"2026-12-24T10:00:00Z",workspace:{schemaVersion:1,slugs:["home"],activeSlug:"home"},pages:[{slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("home","Home"),revisions:[]}]};
 for(const schemaVersion of [0,2,"1",null]){
  const altered={...valid,workspace:{...valid.workspace,schemaVersion}};
  assert.throws(()=>parsePageWorkspaceBackup(JSON.stringify(altered)),/between 1 and 50 pages|workspace/i);
 }
});
test("workspace backups reject duplicate document identities across different slugs",()=>{
 const backup={kind:"qamariya-editor-workspace",schemaVersion:1,savedAt:"2026-12-24T10:00:00Z",workspace:{schemaVersion:1,slugs:["home","about"],activeSlug:"home"},pages:[
  {slug:"home",savedAt:"2026-12-24T10:00:00Z",document:page("home","Home"),revisions:[]},
  {slug:"about",savedAt:"2026-12-24T10:00:00Z",document:{...page("about","About"),id:"page-home"},revisions:[]}
 ]};
 assert.throws(()=>parsePageWorkspaceBackup(JSON.stringify(backup)),/unique document identity/);
});
