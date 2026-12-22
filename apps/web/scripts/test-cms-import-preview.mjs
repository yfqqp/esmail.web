import assert from "node:assert/strict";
import test from "node:test";
import { applyCmsContentImport, prepareCmsContentImport, serializeCmsContentExport } from "../lib/cms/cms-import-preview.mjs";
const translations={ar:{title:"مشروع",summary:"ملخص المشروع",body:"تفاصيل المشروع"},en:{title:"Project",summary:"Project summary",body:"Project details"},ru:{title:"Проект",summary:"Краткое описание",body:"Описание проекта"}};
const doc=(id,slug)=>({id,type:"project",slug,status:"published",version:7,updatedAt:"2026-12-01T00:00:00.000Z",updatedBy:"old-user",publishedAt:"2026-12-02T00:00:00.000Z",publishedBy:"old-user",translations,tags:["robotics"]});
test("previews supported raw arrays and versioned exports while converting records to safe drafts",()=>{
 const preview=prepareCmsContentImport(JSON.stringify({schemaVersion:1,documents:[doc("one","one")]}));
 assert.deepEqual(preview.counts,{total:1,ready:1,invalid:0,conflicts:0});
 const [imported]=applyCmsContentImport(preview,[]);
 assert.equal(imported.status,"draft");assert.equal(imported.version,undefined);assert.equal(imported.publishedAt,undefined);assert.equal(imported.publishedBy,undefined);
});
test("rejects malformed, oversized, unsupported and empty import files",()=>{
 assert.throws(()=>prepareCmsContentImport("{bad"),/valid JSON/);
 assert.throws(()=>prepareCmsContentImport("x".repeat(2*1024*1024+1)),/2 MB/);
 assert.throws(()=>prepareCmsContentImport({schemaVersion:2,documents:[]}),/schemaVersion 1/);
 assert.throws(()=>prepareCmsContentImport([]),/between 1 and 50/);
 assert.throws(()=>prepareCmsContentImport(Array.from({length:51},(_,i)=>doc("id-"+i,"slug-"+i))),/between 1 and 50/);
});
test("reports invalid records and duplicate IDs/slugs against existing and incoming content",()=>{
 const existing=[doc("existing","taken")];
 const preview=prepareCmsContentImport([doc("existing","new"),doc("new-id","taken"),doc("valid","valid"),doc("valid","valid-two"),doc("other","valid")],existing);
 assert.equal(preview.counts.ready,1);assert.equal(preview.counts.conflicts,4);
 assert.equal(preview.rows[0].conflict,"duplicate_id");assert.equal(preview.rows[1].conflict,"duplicate_slug");
 assert.equal(preview.rows[3].conflict,"duplicate_id");assert.equal(preview.rows[4].conflict,"duplicate_slug");
});
test("schema errors are visible per record without blocking other valid records",()=>{
 const invalid={...doc("bad","bad"),translations:{en:{title:"",summary:"",body:""}}};
 const preview=prepareCmsContentImport([invalid,doc("good","good")]);
 assert.equal(preview.counts.invalid,1);assert.equal(preview.counts.ready,1);
 assert.ok(preview.rows[0].issues.some(issue=>issue.code==="required"));
});
test("apply imports only selected ready records and rechecks conflicts against live state",()=>{
 const preview=prepareCmsContentImport([doc("one","one"),doc("two","two")]);
 assert.deepEqual(applyCmsContentImport(preview,[],[1]).map(item=>item.id),["two"]);
 assert.throws(()=>applyCmsContentImport(preview,[doc("one","other")]),/stale/);
 assert.throws(()=>applyCmsContentImport(preview,[],[99]),/valid, conflict-free/);\n assert.throws(()=>applyCmsContentImport(preview,[],[-1]),/valid, conflict-free/);\n assert.throws(()=>applyCmsContentImport(preview,[],[0.5]),/valid, conflict-free/);
 assert.throws(()=>applyCmsContentImport(preview,[],[]),/Select at least one/);
});
test("rejects content with no supported locale translation",()=>{\n const preview=prepareCmsContentImport([{...doc("empty-locale","empty-locale"),translations:{}}]);\n assert.equal(preview.counts.invalid,1);\n assert.ok(preview.rows[0].issues.some(issue=>issue.code==="missing_translation"));\n});\ntest("rejects dangerous and unknown schema fields instead of silently importing them",()=>{
 const preview=prepareCmsContentImport([{...doc("bad","bad"),admin:true},doc("good","good")]);
 assert.equal(preview.counts.ready,1);
 assert.ok(preview.rows[0].issues.some(issue=>issue.code==="unknown_field"));
});

test("exports a portable versioned content package without server-owned metadata",()=>{
 const source=doc("portable","portable-slug");
 const payload=JSON.parse(serializeCmsContentExport([source]));
 assert.equal(payload.schemaVersion,1);assert.equal(payload.documents.length,1);
 assert.equal(payload.documents[0].id,"portable");assert.equal(payload.documents[0].publishedAt,undefined);
 const preview=prepareCmsContentImport(JSON.stringify(payload));
 assert.equal(preview.counts.ready,1);
 assert.equal(applyCmsContentImport(preview,[])[0].status,"draft");
});
test("refuses empty, oversized and invalid content exports",()=>{
 assert.throws(()=>serializeCmsContentExport([]),/between 1 and 50/);
 assert.throws(()=>serializeCmsContentExport(Array.from({length:51},(_,i)=>doc("id-"+i,"slug-"+i))),/between 1 and 50/);
 assert.throws(()=>serializeCmsContentExport([{...doc("bad","bad"),translations:{}}]),/invalid CMS content/);
});
