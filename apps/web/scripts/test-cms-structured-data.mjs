import assert from "node:assert/strict";
import test from "node:test";
import {
  createCmsStructuredData,
  createCmsStructuredDataScript,
  createCmsPublicStructuredData,
  createCmsPublicStructuredDataScript,
  serializeCmsStructuredData,
} from "../lib/cms/cms-structured-data.mjs";

const doc = {
  id: "article-1", type: "article", slug: "robotics", status: "published", version: 3,
  translations: {
    ar: { title: "الروبوتات", summary: "ملخص عربي", body: "نص عربي" },
    en: { title: "Robotics", summary: "A robotics summary", body: "English text" },
    ru: { title: "Робототехника", summary: "Описание", body: "Текст" },
  },
  coverImage: { url: "/media/robotics.webp", alt: "Robotics project", mimeType: "image/webp" },
  publishedAt: "2026-12-20T10:00:00.000Z", publishedBy: "editor",
  updatedAt: "2026-12-22T10:00:00.000Z", updatedBy: "editor",
};

test("creates localized Article JSON-LD with canonical route, publisher and image", () => {
  const data = createCmsStructuredData(doc, "ar", "https://qamariya.example/");
  assert.equal(data["@context"], "https://schema.org");
  assert.equal(data["@type"], "Article");
  assert.equal(data.url, "https://qamariya.example/ar/articles/robotics");
  assert.equal(data.inLanguage, "ar");
  assert.equal(data.name, "الروبوتات");
  assert.equal(data.image, "https://qamariya.example/media/robotics.webp");
  assert.equal(data.datePublished, doc.publishedAt);
  assert.equal(data.author.name, "QAMARIYA");
  assert.equal(data.publisher.url, "https://qamariya.example/");
});

test("maps page and non-article content to the correct schema types and routes", () => {
  assert.equal(createCmsStructuredData({ ...doc, type: "page" }, "en", "https://qamariya.example").url, "https://qamariya.example/en/pages/robotics");
  assert.equal(createCmsStructuredData({ ...doc, type: "page" }, "en", "https://qamariya.example")["@type"], "WebPage");
  for (const [type, route] of [["project", "projects"], ["experience", "experience"], ["achievement", "achievements"]]) {
    const data = createCmsStructuredData({ ...doc, type }, "ru", "https://qamariya.example");
    assert.equal(data["@type"], "CreativeWork");
    assert.equal(data.url, `https://qamariya.example/ru/${route}/robotics`);
    assert.equal(data.author, undefined);
  }
});

test("uses localized SEO fields and falls back to title and summary", () => {
  const localized = { ...doc, translations: { ...doc.translations, en: { ...doc.translations.en, seoTitle: "Robotics SEO", seoDescription: "Search summary" } } };
  const data = createCmsStructuredData(localized, "en", "https://qamariya.example");
  assert.equal(data.name, "Robotics SEO");
  assert.equal(data.description, "Search summary");
  assert.equal(createCmsStructuredData(doc, "ru", "https://qamariya.example").name, "Робототехника");
});

test("encodes slugs as a single safe path segment", () => {
  const value = createCmsStructuredData({ ...doc, slug: "robotics-and-ai" }, "en", "https://qamariya.example");
  assert.equal(value.url, "https://qamariya.example/en/articles/robotics-and-ai");
});

test("rejects unpublished, invalid and unsupported-locale documents", () => {
  for (const status of ["draft", "review", "archived"]) {
    assert.throws(() => createCmsStructuredData({ ...doc, status }, "en", "https://qamariya.example"), /Only published/);
  }
  assert.throws(() => createCmsStructuredData({ ...doc, translations: {} }, "en", "https://qamariya.example"), error => error.code === "CMS_STRUCTURED_DATA_DOCUMENT_INVALID");
  assert.throws(() => createCmsStructuredData(doc, "fr", "https://qamariya.example"), /Unsupported/);
});

test("rejects missing locale translations", () => {
  const partial = { ...doc, translations: { ar: doc.translations.ar } };
  assert.throws(() => createCmsStructuredData(partial, "en", "https://qamariya.example"), error => error.code === "CMS_STRUCTURED_DATA_DOCUMENT_INVALID");
});

test("requires a secure canonical site origin", () => {
  for (const origin of ["http://qamariya.example", "https://user:pass@qamariya.example", "https://qamariya.example?x=1", "not-a-url"]) {
    assert.throws(() => createCmsStructuredData(doc, "en", origin), /canonical site URL|HTTPS|absolute/);
  }
  assert.doesNotThrow(() => createCmsStructuredData(doc, "en", "http://localhost:3000"));
});

test("includes publication timestamps and omits optional image metadata when absent", () => {
  const value = { ...doc, coverImage: undefined };
  const data = createCmsStructuredData(value, "en", "https://qamariya.example");
  assert.equal(data.dateModified, doc.updatedAt);
  assert.equal(data.datePublished, doc.publishedAt);
  assert.equal(data.image, undefined);
});

test("escapes HTML-significant characters and script-breaking separators", () => {
  const serialized = serializeCmsStructuredData({
    "@context": "https://schema.org", "@type": "Article",
    description: "</script><script>alert(1)</script> & \u2028 \u2029",
  });
  assert.equal(serialized.includes("</script>"), false);
  assert.equal(serialized.includes("<script>"), false);
  assert.match(serialized, /\\u003c/);
  assert.match(serialized, /\\u0026/);
  assert.match(serialized, /\\u2028/);
  assert.match(serialized, /\\u2029/);
  assert.deepEqual(JSON.parse(serialized).description, "</script><script>alert(1)</script> & \u2028 \u2029");
});

test("rejects arbitrary objects at the serialization boundary", () => {
  assert.throws(() => serializeCmsStructuredData({ arbitrary: true }), /Schema.org/);
});

test("does not mutate the source CMS document", () => {
  const before = structuredClone(doc);
  createCmsStructuredData(doc, "ar", "https://qamariya.example");
  assert.deepEqual(doc, before);
});

test("creates a safe serialized script payload from validated content", () => {
  const serialized = createCmsStructuredDataScript(doc, "en", "https://qamariya.example");
  assert.equal(JSON.parse(serialized)["@type"], "Article");
  assert.equal(JSON.parse(serialized).url, "https://qamariya.example/en/articles/robotics");
});

const publicDto = {
  type: "article", slug: "robotics", locale: "en", title: "Robotics",
  summary: "A robotics summary", seoTitle: "Robotics SEO", seoDescription: "Search description",
  coverImage: "/media/robotics.webp", tags: ["AI"], publishedAt: "2026-12-20T10:00:00.000Z",
  body: "Published body"
};
test("creates JSON-LD from the sanitized published public API DTO", () => {
  const data = createCmsPublicStructuredData(publicDto, "en", "https://qamariya.example");
  assert.equal(data["@type"], "Article");
  assert.equal(data.url, "https://qamariya.example/en/articles/robotics");
  assert.equal(data.name, "Robotics SEO");
  assert.equal(data.description, "Search description");
  assert.equal(data.image, "https://qamariya.example/media/robotics.webp");
  assert.equal(data.author.name, "QAMARIYA");
  assert.equal(data.datePublished, publicDto.publishedAt);
  assert.equal(JSON.parse(createCmsPublicStructuredDataScript(publicDto, "en", "https://qamariya.example"))["@type"], "Article");
});
test("rejects unsafe and mismatched public CMS DTOs", () => {
  assert.throws(() => createCmsPublicStructuredData({ ...publicDto, coverImage: "javascript:alert(1)" }, "en", "https://qamariya.example"), /Invalid published/);
  assert.throws(() => createCmsPublicStructuredData({ ...publicDto, locale: "ar" }, "en", "https://qamariya.example"), /Invalid published/);
  assert.throws(() => createCmsPublicStructuredData({ ...publicDto, slug: "../x" }, "en", "https://qamariya.example"), /Invalid published/);
});
