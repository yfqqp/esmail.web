import test from "node:test";import assert from "node:assert/strict";
import{appendPageRevision,clearPageRevisions,pageRevisionHistoryConstants,readPageRevisions,restorePageRevision}from"../lib/editor/page-revision-history.mjs";
function store(seed={}){const values=new Map(Object.entries(seed));return{getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k),values};}
const page=(text,v=1)=>({id:"page-home",slug:"home",status:"draft",version:v,nodes:[{id:"heading",type:"heading",props:{level:1},content:{ar:text,en:text,ru:text}}]});
test("appends newest-first validated snapshots and restores an isolated copy",()=>{const s=store(),a=appendPageRevision(s,"home",page("first"),"2026-12-24T10:00:00Z")[0],b=appendPageRevision(s,"home",page("second",2),"2026-12-24T10:01:00Z")[0];assert.equal(readPageRevisions(s,"home")[0].id,b.id);const r=restorePageRevision(s,"home",a.id);r.document.nodes[0].content.ar="changed";assert.equal(restorePageRevision(s,"home",a.id).document.nodes[0].content.ar,"first");});
test("deduplicates consecutive identical documents",()=>{const s=store(),a=appendPageRevision(s,"home",page("same"))[0],b=appendPageRevision(s,"home",page("same"),"2026-12-24T10:02:00Z");assert.equal(b.length,1);assert.equal(b[0].id,a.id);});
test("bounds history to the newest configured revision count",()=>{const s=store();for(let i=0;i<pageRevisionHistoryConstants.MAX_REVISIONS+3;i++)appendPageRevision(s,"home",page("snapshot "+i,i+1),new Date(Date.UTC(2026,0,1,0,0,i)).toISOString());const r=readPageRevisions(s,"home");assert.equal(r.length,12);assert.equal(r[0].document.nodes[0].content.en,"snapshot 14");assert.equal(r.at(-1).document.nodes[0].content.en,"snapshot 3");});
test("rejects malformed history, unsafe slugs, mismatched documents and unknown IDs",()=>{const s=store({[pageRevisionHistoryConstants.KEY_PREFIX+"home"]:"{bad"});assert.throws(()=>readPageRevisions(s,"home"),/valid JSON/);assert.throws(()=>appendPageRevision(store(),"../home",page("x")));assert.throws(()=>appendPageRevision(store(),"about",page("x")));assert.equal(restorePageRevision(store(),"home","missing"),null);});
test("clearing history leaves the recoverable page draft untouched",()=>{const s=store();appendPageRevision(s,"home",page("x"));s.setItem("qamariya:visual-editor:home:v1","draft");clearPageRevisions(s,"home");assert.deepEqual(readPageRevisions(s,"home"),[]);assert.equal(s.getItem("qamariya:visual-editor:home:v1"),"draft");});
test("storage quota errors propagate",()=>{const s={getItem:()=>null,setItem:()=>{throw Error("quota exceeded");},removeItem(){}};assert.throws(()=>appendPageRevision(s,"home",page("x")),/quota exceeded/);});

test("writes a complete validated revision history for a renamed page", async () => {
  const { writePageRevisions } = await import("../lib/editor/page-revision-history.mjs");
  const source = store();
  const first = appendPageRevision(source, "home", page("first"), "2026-12-24T10:00:00Z")[0];
  const second = appendPageRevision(source, "home", page("second", 2), "2026-12-24T10:01:00Z")[0];
  const renamed = [second, first].map((revision) => ({ ...revision, document: { ...revision.document, slug: "profile" } }));
  const target = store();
  assert.equal(writePageRevisions(target, "profile", renamed).length, 2);
  assert.deepEqual(readPageRevisions(target, "profile").map((revision) => revision.document.slug), ["profile", "profile"]);
  assert.throws(() => writePageRevisions(target, "profile", [renamed[0], renamed[0]]), /identifiers must be unique/);
  assert.throws(() => writePageRevisions(target, "profile", [{ ...renamed[0], document: page("home") }]), /different page/);
  assert.deepEqual(readPageRevisions(target, "profile").map((revision) => revision.id), renamed.map((revision) => revision.id));
});

test("rejects stale, conflicting and cross-page snapshots instead of reordering local history", () => {
  const s=store();
  appendPageRevision(s,"home",page("newer",5),"2026-12-24T10:05:00Z");
  assert.throws(()=>appendPageRevision(s,"home",page("older",4),"2026-12-24T10:04:00Z"),/stale or conflicting/);
  assert.throws(()=>appendPageRevision(s,"home",page("same-version-different-content",5),"2026-12-24T10:06:00Z"),/stale or conflicting/);
  const current=readPageRevisions(s,"home");
  assert.throws(()=>writePageRevisions(s,"home",[
    {...current[0],document:page("other-page",5)}
  ]),/same page identity/);
  assert.deepEqual(readPageRevisions(s,"home").map(x=>x.document.version),[5]);
});
test("rejects malformed revision identifiers and non-descending imported histories", async () => {
  const {writePageRevisions}=await import("../lib/editor/page-revision-history.mjs");
  const s=store();
  const older=appendPageRevision(s,"home",page("old",2))[0];
  const newest=appendPageRevision(s,"home",page("new",3))[0];
  assert.throws(()=>writePageRevisions(store(),"home",[{...newest,id:"x",document:newest.document}]),/malformed/);
  assert.throws(()=>writePageRevisions(store(),"home",[older,newest]),/strictly descending/);
});

test("restoring an older revision creates a new local version instead of rewinding history",()=>{
  const s=store();
  const old=appendPageRevision(s,"home",page("old",2),"2026-12-24T10:00:00Z")[0];
  appendPageRevision(s,"home",page("new",7),"2026-12-24T10:05:00Z");
  const restored=restorePageRevision(s,"home",old.id);
  assert.equal(restored.document.nodes[0].content.en,"old");
  assert.equal(restored.restoredFromVersion,2);
  assert.equal(restored.document.version,8);
  const next=appendPageRevision(s,"home",restored.document,"2026-12-24T10:06:00Z");
  assert.equal(next[0].document.version,8);
  assert.deepEqual(next.map(x=>x.document.version),[8,7,2]);
});
test("rejects malformed revision IDs before reading or mutating storage",()=>{
  const s=store();
  assert.throws(()=>restorePageRevision(s,"home","bad"),/valid revision identifier/);
  assert.equal(s.values.size,0);
});
