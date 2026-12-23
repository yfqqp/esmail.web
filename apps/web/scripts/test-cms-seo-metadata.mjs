import assert from "node:assert/strict";
import test from "node:test";
import {createCmsSeoMetadata} from "../lib/cms/cms-seo-metadata.mjs";
const doc={id:"article-1",type:"article",slug:"robotics",status:"published",version:2,translations:{ar:{title:"الروبوتات",summary:"ملخص عربي",body:"نص",seoTitle:"عنوان محسن",seoDescription:"وصف محسن"},en:{title:"Robotics",summary:"A robotics summary",body:"Text"},ru:{title:"Робототехника",summary:"Краткое описание",body:"Текст"}},coverImage:{url:"/media/robotics.webp",alt:"Robotics project",mimeType:"image/webp"},publishedAt:"2026-12-20T10:00:00.000Z",publishedBy:"editor",updatedAt:"2026-12-20T10:00:00.000Z",updatedBy:"editor"};
test("builds localized canonical, alternates, social cards and robots metadata",()=>{const m=createCmsSeoMetadata(doc,"ar","/ar/articles/robotics","https://qamariya.example/");assert.equal(m.title,"عنوان محسن");assert.equal(m.description,"وصف محسن");assert.equal(m.alternates.canonical,"https://qamariya.example/ar/articles/robotics");assert.equal(m.alternates.languages.en,"https://qamariya.example/en/articles/robotics");assert.equal(m.alternates.languages.ru,"https://qamariya.example/ru/articles/robotics");assert.equal(m.alternates.languages["x-default"],m.alternates.languages.en);assert.equal(m.openGraph.locale,"ar_SA");assert.equal(m.openGraph.images[0].url,"https://qamariya.example/media/robotics.webp");assert.equal(m.twitter.card,"summary_large_image");assert.equal(m.robots.index,true);});
test("falls back to localized title and summary and supports all locale labels",()=>{assert.equal(createCmsSeoMetadata(doc,"en","/en/a","https://qamariya.example").title,"Robotics");assert.equal(createCmsSeoMetadata(doc,"ru","/ru/a","https://qamariya.example").openGraph.locale,"ru_RU");});
test("keeps all required published locale alternates and omits image metadata when no cover exists",()=>{const d={...doc,coverImage:undefined};const m=createCmsSeoMetadata(d,"en","/en/a","https://qamariya.example");assert.equal(m.alternates.languages.ar,"https://qamariya.example/ar/a");assert.equal(m.alternates.languages.ru,"https://qamariya.example/ru/a");assert.equal(m.twitter.card,"summary");assert.equal(m.openGraph.images,undefined);});
test("uses website Open Graph type for non-article content",()=>assert.equal(createCmsSeoMetadata({...doc,type:"project"},"en","/en/projects/a","https://qamariya.example").openGraph.type,"website"));
test("refuses unpublished and invalid CMS documents",()=>{for(const status of ["draft","review","archived"])assert.throws(()=>createCmsSeoMetadata({...doc,status},"en","/en/a","https://qamariya.example"),/Only published/);assert.throws(()=>createCmsSeoMetadata({...doc,translations:{}},"en","/en/a","https://qamariya.example"),e=>e.code==="CMS_SEO_DOCUMENT_INVALID");});
test("rejects unsupported and missing locales",()=>{assert.throws(()=>createCmsSeoMetadata(doc,"fr","/fr/a","https://qamariya.example"),/Unsupported/);const d={...doc,translations:{ar:doc.translations.ar}};assert.throws(()=>createCmsSeoMetadata(d,"en","/en/a","https://qamariya.example"),e=>e.code==="CMS_SEO_DOCUMENT_INVALID");});
test("rejects hostile paths, traversal, query and locale escape",()=>{for(const p of ["https://evil.example/en/a","//evil.example/en/a","/ru/a","/en/../admin","/en/%2e%2e/admin","/en/%2fadmin","/en/a?x=1","/en/a#x","/en/\\\\evil"])assert.throws(()=>createCmsSeoMetadata(doc,"en",p,"https://qamariya.example"),/canonical path/i);});
test("requires secure origins but permits local development HTTP",()=>{for(const u of ["http://qamariya.example","https://user:pass@qamariya.example","https://qamariya.example?x=1","bad-url"])assert.throws(()=>createCmsSeoMetadata(doc,"en","/en/a",u),/canonical site URL|HTTPS|absolute/);assert.doesNotThrow(()=>createCmsSeoMetadata(doc,"en","/en/a","http://localhost:3000"));});
test("rejects unsafe social images through CMS validation",()=>assert.throws(()=>createCmsSeoMetadata({...doc,coverImage:{url:"javascript:alert(1)",alt:"x",mimeType:"image/webp"}},"en","/en/a","https://qamariya.example"),e=>e.code==="CMS_SEO_DOCUMENT_INVALID"));
test("does not mutate source content",()=>{const before=structuredClone(doc);createCmsSeoMetadata(doc,"ar","/ar/a","https://qamariya.example");assert.deepEqual(doc,before);});


import { createCmsPublicSeoMetadata } from "../lib/cms/cms-seo-metadata.mjs";
const publicItem = { type: "article", slug: "robotics", title: "Robotics", summary: "A robotics summary", seoTitle: "Robotics SEO", seoDescription: "Search description", coverImage: "/media/robotics.webp", publishedAt: "2026-12-20T10:00:00.000Z", tags: [] };
test("creates canonical, localized and social metadata from a published public DTO", () => {
  const metadata = createCmsPublicSeoMetadata(publicItem, "en", "https://qamariya.example");
  assert.equal(metadata.title, "Robotics SEO");
  assert.equal(metadata.description, "Search description");
  assert.equal(metadata.alternates.canonical, "https://qamariya.example/en/articles/robotics");
  assert.equal(metadata.alternates.languages.ar, "https://qamariya.example/ar/articles/robotics");
  assert.equal(metadata.alternates.languages["x-default"], metadata.alternates.languages.en);
  assert.equal(metadata.openGraph.type, "article");
  assert.equal(metadata.openGraph.publishedTime, publicItem.publishedAt);
  assert.equal(metadata.openGraph.images[0].url, "https://qamariya.example/media/robotics.webp");
  assert.equal(metadata.robots.index, true);
});
test("falls back to public title and summary and omits image fields", () => {
  const metadata = createCmsPublicSeoMetadata({ ...publicItem, seoTitle: "", seoDescription: "", coverImage: null }, "ar", "https://qamariya.example");
  assert.equal(metadata.title, "Robotics");
  assert.equal(metadata.description, "A robotics summary");
  assert.equal(metadata.twitter.card, "summary");
  assert.equal(metadata.openGraph.images, undefined);
});
test("rejects malformed, unsupported and unsafe public metadata DTOs", () => {
  assert.throws(() => createCmsPublicSeoMetadata(publicItem, "fr", "https://qamariya.example"), /Unsupported/);
  assert.throws(() => createCmsPublicSeoMetadata({ ...publicItem, slug: "../admin" }, "en", "https://qamariya.example"), /type and slug/);
  assert.throws(() => createCmsPublicSeoMetadata({ ...publicItem, coverImage: "javascript:alert(1)" }, "en", "https://qamariya.example"), /unsafe/);
  assert.throws(() => createCmsPublicSeoMetadata({ ...publicItem, status: "draft" }, "en", "https://qamariya.example"), /published/);
});
