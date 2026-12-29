import assert from "node:assert/strict";
import test from "node:test";
import {evaluateCmsContentQuality,buildCmsContentQualityQueue,filterCmsContentQualityQueue,summarizeCmsContentQualityQueue,serializeCmsContentQualityQueueCsv,buildCmsContentQualityReport,serializeCmsContentQualityReport,serializeCmsContentQualityReportCsv} from "../lib/cms/cms-content-quality.mjs";
const translation=(title="A well formed title",summary="A sufficiently detailed summary that gives readers useful context.",body="This is a longer body with enough detail to explain the content and provide useful information to readers.",seoTitle="A dedicated search title",seoDescription="A dedicated search description for this content.")=>({title,summary,body,seoTitle,seoDescription});
const doc=()=>({id:"quality-case",translations:{ar:translation("عنوان واضح","هذا ملخص مفصل يقدم سياقا مفيدا للقارئ.","هذا محتوى أطول يتضمن تفاصيل كافية لشرح الموضوع وتقديم معلومات مفيدة للقارئ مع أمثلة إضافية."),en:translation(),ru:translation("Подробный заголовок","Это достаточно подробное описание, которое дает читателю полезный контекст.","Это более длинный текст с достаточным количеством подробностей и полезной информации для читателя.")},tags:["engineering"]});
test("reports a fully prepared three-language document as ready",()=>{const r=evaluateCmsContentQuality(doc());assert.equal(r.ready,true);assert.equal(r.blockerCount,0);assert.equal(r.locales.length,3);assert.ok(r.locales.every(x=>x.score===100));});
test("blocks missing required fields per locale",()=>{const d=doc();d.translations.ru={title:"",summary:"",body:""};const r=evaluateCmsContentQuality(d);assert.equal(r.ready,false);assert.equal(r.blockerCount,3);assert.deepEqual(r.locales[2].issues.map(x=>x.code),["missing_title","missing_summary","missing_body","missing_seo_title","missing_seo_description"]);});
test("reports SEO omissions as warnings, not blockers",()=>{const d=doc();delete d.translations.en.seoTitle;delete d.translations.en.seoDescription;const r=evaluateCmsContentQuality(d);assert.equal(r.ready,true);assert.equal(r.blockerCount,0);assert.equal(r.warningCount,2);});
test("flags short summaries and bodies and long titles",()=>{const d=doc();d.translations.ar.title="A".repeat(65);d.translations.ar.summary="Too short";d.translations.ar.body="Short";const r=evaluateCmsContentQuality(d);assert.deepEqual(r.locales[0].issues.map(x=>x.code),["title_too_long","summary_too_short","body_too_short"]);});
test("requires descriptive alt text when a cover image exists",()=>{const d=doc();d.coverImage={url:"https://cdn.example/cover.webp",alt:" "};const r=evaluateCmsContentQuality(d);assert.equal(r.ready,false);assert.equal(r.blockerCount,1);assert.ok(r.issues.some((item)=>item.code==="cover_alt_missing"));});
test("suggests tags when none are present",()=>{const d=doc();delete d.tags;const r=evaluateCmsContentQuality(d);assert.equal(r.ready,true);assert.ok(r.issues.some(x=>x.code==="tags_missing"&&x.severity==="warning"));});
test("does not mutate source document or translations",()=>{const d=doc(),before=structuredClone(d);evaluateCmsContentQuality(d);assert.deepEqual(d,before);});
test("rejects malformed input",()=>assert.throws(()=>evaluateCmsContentQuality(null),/CMS document/));
test("returns stable independent reports for each locale",()=>{const d=doc();d.translations.ar.title="";d.translations.en.summary="";const r=evaluateCmsContentQuality(d);assert.deepEqual(r.locales.map(x=>x.ready),[false,false,true]);assert.equal(r.blockerCount,2);});

test("triage queue prioritizes blockers, excludes archived and then ranks warnings",()=>{
 const ready=doc();ready.id="ready";ready.type="page";ready.status="draft";
 const seo=doc();seo.id="seo";seo.type="article";seo.status="draft";delete seo.translations.en.seoTitle;delete seo.translations.en.seoDescription;
 const blocked=doc();blocked.id="blocked";blocked.type="project";blocked.status="review";blocked.translations.ru={title:"",summary:"",body:""};
 const archived=doc();archived.id="archived";archived.type="page";archived.status="archived";archived.translations.ru={title:"",summary:"",body:""};
 const queue=buildCmsContentQualityQueue([ready,seo,blocked,archived],"en");
 assert.deepEqual(queue.map(item=>item.documentId),["blocked","seo"]);
 assert.equal(queue[0].blockerCount,3);assert.equal(queue[1].warningCount,2);
});
test("triage queue includes normalized duplicate-title warnings and scopes them by type",()=>{
 const a=doc();a.id="duplicate-a";a.type="article";a.status="draft";
 const b=doc();b.id="duplicate-b";b.type="article";b.status="draft";b.translations.en.title="  A   WELL\tFORMED TITLE  ";
 const otherType=doc();otherType.id="duplicate-other-type";otherType.type="project";otherType.status="draft";
 const archived=doc();archived.id="duplicate-archived";archived.type="article";archived.status="archived";
 const before=structuredClone([a,b,otherType,archived]);
 const queue=buildCmsContentQualityQueue([a,b,otherType,archived],"en");
 const byId=new Map(queue.map(item=>[item.documentId,item]));
 assert.ok(byId.get("duplicate-a").issueCodes.includes("duplicate_title"));
 assert.ok(byId.get("duplicate-b").issueCodes.includes("duplicate_title"));
 assert.equal(byId.get("duplicate-a").warningCount,3);
 assert.equal(byId.has("duplicate-other-type"),false);
 assert.equal(byId.has("duplicate-archived"),false);
 assert.deepEqual([a,b,otherType,archived],before);
});
test("triage queue is locale-aware, immutable and deterministic",()=>{
 const d=doc();d.id="locale";d.translations.ru.title="Русский заголовок";delete d.translations.ru.seoTitle;const before=structuredClone(d);
 assert.deepEqual(buildCmsContentQualityQueue([d],"ru"),buildCmsContentQualityQueue([d],"ru"));
 assert.equal(buildCmsContentQualityQueue([d],"ru")[0].title,"Русский заголовок");assert.deepEqual(d,before);
});
test("triage queue rejects invalid inputs and locales",()=>{
 assert.throws(()=>buildCmsContentQualityQueue(null),/array/);assert.throws(()=>buildCmsContentQualityQueue([],"fr"),/locale/);
});

test("queue filters support blocker, warning-only and localized text search",()=>{
 const items=[
  {documentId:"a",title:"الصفحة الرئيسية",slug:"home",blockerCount:2,warningCount:1,averageScore:60,missingLocales:["ar","ru"],issueCodes:[]},
  {documentId:"b",title:"About Qamariya",slug:"about",blockerCount:0,warningCount:2,averageScore:90,missingLocales:["en"],issueCodes:["duplicate_title"]},
  {documentId:"c",title:"Проекты",slug:"projects",blockerCount:1,warningCount:0,averageScore:80,missingLocales:["ru"],issueCodes:[]}
 ];
 assert.deepEqual(filterCmsContentQualityQueue(items,{filter:"blocked"}).map(x=>x.documentId),["a","c"]);
 assert.deepEqual(filterCmsContentQualityQueue(items,{filter:"warnings"}).map(x=>x.documentId),["b"]);
 assert.deepEqual(filterCmsContentQualityQueue(items,{filter:"duplicates"}).map(x=>x.documentId),["b"]);
 assert.deepEqual(filterCmsContentQualityQueue(items,{query:"Qamariya"}).map(x=>x.documentId),["b"]);
 assert.deepEqual(filterCmsContentQualityQueue(items,{query:"الصفحة"}).map(x=>x.documentId),["a"]);
 assert.equal(items.length,3);
});
test("queue summary aggregates blocker, warning-only, score and locale gaps",()=>{
 const summary=summarizeCmsContentQualityQueue([
  {blockerCount:2,warningCount:1,averageScore:50,missingLocales:["ar","ru"]},
  {blockerCount:0,warningCount:3,averageScore:90,missingLocales:["en"]},
  {blockerCount:1,warningCount:0,averageScore:70,missingLocales:["ru"]}
 ]);
 assert.deepEqual(summary,{total:3,blocked:2,warningsOnly:1,averageScore:70,missingByLocale:{ar:1,en:1,ru:2}});
 assert.throws(()=>summarizeCmsContentQualityQueue(null),/array/);
 assert.throws(()=>filterCmsContentQualityQueue([],{filter:"published"}),/filter/);
});

test("CSV export quotes fields, escapes quotes and neutralizes spreadsheet formulas",()=>{
 const csv=serializeCmsContentQualityQueueCsv([{documentId:"1",slug:"=HYPERLINK(1)",title:'Title, "quoted"',status:"draft",blockerCount:2,warningCount:1,averageScore:70,missingLocales:["ar","ru"],issueCodes:["missing_title"],updatedAt:"2026-12-23"}]);
 assert.equal(csv.charCodeAt(0),0xfeff);
 assert.match(csv,/'=HYPERLINK\(1\)/);
 assert.match(csv,/"Title, ""quoted"""/);
 assert.match(csv,/"ar; ru"/);
 assert.match(csv,/"2"/);
 const hostile=serializeCmsContentQualityQueueCsv([{documentId:"2",slug:"  =1+1",title:"@SUM(A1)",status:"draft",blockerCount:0,warningCount:1,averageScore:90,missingLocales:[],issueCodes:[],updatedAt:""}]);
 assert.ok(hostile.includes("'  =1+1"));
 assert.ok(hostile.includes("'@SUM(A1)"));
});
test("CSV export handles an empty queue and rejects invalid input",()=>{
 assert.match(serializeCmsContentQualityQueueCsv([]),/documentId/);
 assert.throws(()=>serializeCmsContentQualityQueueCsv(null),/array/);
});


test("builds a complete multilingual audit with duplicate-title, workflow and issue analytics",()=>{
 const a=doc();a.id="audit-a";a.type="article";a.status="published";a.slug="audit-a";
 const b=doc();b.id="audit-b";b.type="article";b.status="draft";b.slug="audit-b";b.translations.en.title="  A   WELL\tFORMED TITLE  ";
 const c=doc();c.id="audit-c";c.type="project";c.status="review";c.translations.ru={title:"",summary:"",body:""};
 const archived=doc();archived.id="audit-archived";archived.status="archived";
 const before=structuredClone([a,b,c,archived]);
 const report=buildCmsContentQualityReport([a,b,c,archived],"en");
 assert.deepEqual([report.summary.total,report.summary.ready,report.summary.blocked,report.summary.warningsOnly],[3,2,1,2]);
 assert.equal(report.summary.readinessRate,67);
 assert.deepEqual(report.summary.byStatus,{published:1,draft:1,review:1});
 assert.deepEqual(report.summary.byType,{article:2,project:1});
 assert.equal(report.summary.duplicateTitleGroups,3);
 assert.equal(report.duplicateTitleGroups[0].documentIds.length,2);
 assert.equal(report.items.filter(item=>item.issues.some(issue=>issue.code==="duplicate_title")).length,2);
 assert.ok(report.duplicateTitleGroups[0].documentIds.includes("audit-a"));
 assert.ok(report.items.find(item=>item.documentId==="audit-b").issues.some(item=>item.code==="duplicate_title"&&item.locale==="en"));
 assert.ok(report.topIssues.some(item=>item.code==="duplicate_title"&&item.count===6));
 assert.deepEqual([a,b,c,archived],before);
 assert.equal(JSON.parse(serializeCmsContentQualityReport(report)).schemaVersion,1);
});
test("quality analysis rejects duplicate document IDs and malformed localized translation shapes",()=>{
 const a=doc();a.id="same-id";const b=doc();b.id="same-id";
 assert.throws(()=>buildCmsContentQualityQueue([a,b]),/unique document IDs/);
 const malformed=doc();malformed.translations.en=[];
 assert.throws(()=>evaluateCmsContentQuality(malformed),/plain objects/);
 assert.throws(()=>buildCmsContentQualityReport([malformed]),/plain objects/);
});
test("quality analysis bounds workspace size before performing duplicate scans",()=>{
 assert.throws(()=>buildCmsContentQualityQueue(Array.from({length:10001},(_,index)=>({id:"doc-"+index,translations:{}}))),/10,000 documents/);
});
test("validates malformed and normalized duplicate tags without mutating source",()=>{
 const d=doc();d.tags=["Engineering","Ｅｎｇｉｎｅｅｒｉｎｇ"];const before=structuredClone(d);
 const report=evaluateCmsContentQuality(d);
 assert.ok(report.issues.some(item=>item.code==="duplicate_tags"&&item.severity==="warning"));
 assert.deepEqual(d,before);
 d.tags=["valid",42];
 assert.ok(evaluateCmsContentQuality(d).issues.some(item=>item.code==="invalid_tags"&&item.severity==="blocker"));
});
test("editorial duplicate matching normalizes composed Unicode and whitespace consistently",()=>{
 const a=doc();a.id="unicode-a";a.type="article";a.slug="café guide";
 const b=doc();b.id="unicode-b";b.type="article";b.slug="cafe\u0301   guide";
 b.translations.en.title="Cafe\u0301 guide";
 a.translations.en.title="Café guide";
 const report=buildCmsContentQualityReport([a,b],"en");
 assert.equal(report.duplicateSlugGroups.length,1);
 assert.ok(report.duplicateTitleGroups.some(group=>group.locale==="en"&&group.documentIds.length===2));
});
test("exports full CMS quality audits as formula-safe CSV",()=>{
 const d=doc();d.id="csv-audit";d.translations.en.title='=HYPERLINK("https://example.com")';
 const report=buildCmsContentQualityReport([d],"en");
 const csv=serializeCmsContentQualityReportCsv(report);
 assert.equal(csv.charCodeAt(0),0xfeff);
 assert.match(csv,/'=HYPERLINK\(""https:\/\/example.com""\)/);
 assert.match(csv,/documentId.*issueCodes/s);
 assert.throws(()=>serializeCmsContentQualityReportCsv({}),/valid CMS content quality report/);
});
test("quality audit is stable for empty workspaces and rejects malformed inputs",()=>{
 const report=buildCmsContentQualityReport([],"ar");
 assert.equal(report.summary.total,0);assert.equal(report.summary.readinessRate,0);assert.equal(report.summary.averageScore,0);
 assert.deepEqual(report.topIssues,[]);
 assert.throws(()=>buildCmsContentQualityReport(null),/array/);
 assert.throws(()=>buildCmsContentQualityReport([],"fr"),/locale/);
 assert.throws(()=>serializeCmsContentQualityReport({}),/valid CMS content quality report/);
});

test("flags overlong SEO metadata without blocking otherwise complete translations",()=>{const d=doc();d.translations.en.seoTitle="S".repeat(61);d.translations.ru.seoDescription="D".repeat(161);const r=evaluateCmsContentQuality(d);assert.equal(r.ready,true);assert.ok(r.issues.some(x=>x.code==="seo_title_too_long"&&x.locale==="en"));assert.ok(r.issues.some(x=>x.code==="seo_description_too_long"&&x.locale==="ru"));});
test("detects normalized duplicate slugs within the same content type and excludes archived documents",()=>{const a=doc();a.id="slug-a";a.type="article";a.slug="Hello-World";const b=doc();b.id="slug-b";b.type="article";b.slug=" HELLO \t WORLD ";const c=doc();c.id="slug-c";c.type="project";c.slug="hello-world";const old=doc();old.id="slug-old";old.type="article";old.slug="hello-world";old.status="archived";const queue=buildCmsContentQualityQueue([a,b,c,old],"en");for(const id of ["slug-a","slug-b"])assert.ok(queue.find(x=>x.documentId===id).issueCodes.includes("duplicate_slug"));assert.equal(queue.some(x=>x.documentId==="slug-c"),false);assert.deepEqual(filterCmsContentQualityQueue(queue,{filter:"duplicates"}).map(x=>x.documentId),["slug-a","slug-b"]);const report=buildCmsContentQualityReport([a,b,c,old],"en");assert.equal(report.summary.duplicateSlugGroups,1);assert.deepEqual(report.duplicateSlugGroups[0].documentIds,["slug-a","slug-b"]);assert.equal(JSON.parse(serializeCmsContentQualityReport(report)).duplicateSlugGroups.length,1);});
test("slug collision analysis is deterministic and does not mutate input",()=>{const docs=[doc(),doc()];docs[0].id="one";docs[1].id="two";docs[0].type=docs[1].type="page";docs[0].slug="About";docs[1].slug=" about ";const before=structuredClone(docs);assert.deepEqual(buildCmsContentQualityReport(docs).duplicateSlugGroups,buildCmsContentQualityReport(docs).duplicateSlugGroups);assert.deepEqual(docs,before);});

test("quality report aggregation safely preserves prototype-named status and type keys",()=>{const d=doc();d.id="prototype-safe";d.status="__proto__";d.type="constructor";const report=buildCmsContentQualityReport([d],"en");assert.equal(Object.hasOwn(report.summary.byStatus,"__proto__"),true);assert.equal(report.summary.byStatus["__proto__"],1);assert.equal(report.summary.byType.constructor,1);const restored=JSON.parse(serializeCmsContentQualityReport(report));assert.equal(restored.summary.byStatus["__proto__"],1);assert.equal(restored.summary.byType.constructor,1);});

test("quality queue search normalizes Unicode compatibility forms",()=>{const item={documentId:"unicode",title:"Ｆｕｌｌｗｉｄｔｈ Ｔｉｔｌｅ",slug:"unicode",blockerCount:0,warningCount:1,issueCodes:[]};assert.deepEqual(filterCmsContentQualityQueue([item],{query:"fullwidth title"}),[item]);});
