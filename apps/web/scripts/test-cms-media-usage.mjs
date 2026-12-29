import assert from "node:assert/strict";
import test from "node:test";
import { buildCmsMediaUsage, parseCmsBodyImages } from "../lib/cms/cms-media-usage.mjs";

const records = [
  { id: "p1", type: "page", slug: "home", status: "published", translations: { en: { title: "Home" }, ar: { title: "الرئيسية" } }, coverImage: { url: "https://cdn.example.com/hero.webp", alt: "Hero", width: 1200, height: 800, mimeType: "image/webp" } },
  { id: "p2", type: "project", slug: "robot", status: "draft", translations: { en: { title: "Robot project" } }, coverImage: { url: "https://cdn.example.com/hero.webp#preview", alt: "Hero" } },
  { id: "p5", type: "project", slug: "verified-robot", status: "draft", translations: { en: { title: "Verified robot" } }, coverImage: { assetId: "asset-12345678-1234-1234-1234-123456789abc", url: "https://cdn.example.com/other.webp", alt: "Robot" } },
  { id: "p6", type: "article", slug: "verified-robot-notes", status: "draft", translations: { en: { title: "Verified robot notes" } }, coverImage: { assetId: "asset-12345678-1234-1234-1234-123456789abc", url: "https://cdn.example.com/transformed.webp", alt: "Robot" } },
  { id: "p3", type: "article", slug: "notes", status: "review", translations: { en: { title: "Notes" } }, coverImage: { url: "https://cdn.example.com/notes.png", alt: "Notes" } },
  { id: "p4", type: "page", slug: "no-cover", status: "draft" },
  { id: "bad", type: "unknown", slug: "bad", status: "published", coverImage: { url: "https://cdn.example.com/hero.webp" } },
  { id: "unsafe", type: "page", slug: "unsafe", status: "published", coverImage: { url: "javascript:alert(1)" } }
];

test("parses inline Markdown image references with explicit verified IDs only", () => {\n  const body = `Intro\\n\\n![Circuit board](https://res.cloudinary.com/demo/image/upload/board.webp "asset-12345678-1234-1234-1234-123456789abc")\\n\\n![Legacy](https://cdn.example.com/old.webp)`;\n  const images = parseCmsBodyImages(body);\n  assert.equal(images.length, 2);\n  assert.equal(images[0].assetId, "asset-12345678-1234-1234-1234-123456789abc");\n  assert.equal(images[0].source, "verified-linked");\n  assert.equal(images[1].assetId, undefined);\n  assert.equal(images[1].source, "url-only");\n});\n\ntest("includes body image references and records their placement", () => {\n  const docs = [{ id: "body-1", type: "article", slug: "body-images", status: "draft", translations: { en: { title: "Body images", body: "![Board](https://cdn.example.com/board.webp)" } } }];\n  const usage = buildCmsMediaUsage(docs);\n  assert.equal(usage.length, 1);\n  assert.equal(usage[0].documents[0].usages[0].position, "body");\n  assert.equal(usage[0].documents[0].usages[0].fieldPath, "translations.en.body#image-1");\n});\n\ntest("groups cover and inline uses for one document without duplicating the document", () => {\n  const docs = [{ id: "same", type: "page", slug: "same", status: "draft", translations: { en: { title: "Same", body: "![Inline](https://cdn.example.com/shared.webp)" } }, coverImage: { url: "https://cdn.example.com/shared.webp", alt: "Cover" } }];\n  const usage = buildCmsMediaUsage(docs);\n  assert.equal(usage.length, 1);\n  assert.equal(usage[0].documents.length, 1);\n  assert.deepEqual(usage[0].documents[0].usages.map(item => item.position), ["cover", "body"]);\n});\n\ntest("groups actual exact cover URL references and lists every referencing document", () => {
  const usage = buildCmsMediaUsage(records, "en");
  assert.equal(usage.length, 3);
  const legacy = usage.find((item) => item.url?.includes("hero.webp"));
  assert.equal(legacy.documents.length, 2);
  assert.deepEqual(legacy.documents.map((item) => item.id), ["p1", "p2"]);
  assert.equal(legacy.alt, "Hero");
  assert.equal(legacy.width, 1200);
  assert.equal(usage.find((item) => item.url?.includes("notes.png")).documents[0].id, "p3");
});

test("uses requested locale title and falls back to the slug", () => {
  const usage = buildCmsMediaUsage(records, "ar");
  const legacy = usage.find((item) => item.url?.includes("hero.webp"));
  assert.equal(legacy.documents[0].title, "الرئيسية");
  assert.equal(legacy.documents[1].title, "robot");
});

test("does not mutate source records and rejects malformed input", () => {
  const before = JSON.stringify(records);
  buildCmsMediaUsage(records);
  assert.equal(JSON.stringify(records), before);
  assert.throws(() => buildCmsMediaUsage(null), /CMS documents/);
  assert.throws(() => buildCmsMediaUsage(records, "fr"), /supported locale/);
});

test("returns no invented unused assets when no loaded document references an image", () => {
  assert.deepEqual(buildCmsMediaUsage([{ id: "p", type: "page", slug: "empty", status: "draft" }]), []);
});

test("groups verified assets by stable public ID even when delivery URLs differ", () => {
  const usage = buildCmsMediaUsage(records, "en");
  const linked = usage.find((item) => item.assetId === "asset-12345678-1234-1234-1234-123456789abc");
  assert.equal(linked.source, "verified-linked");
  assert.equal(linked.documents.length, 2);
  assert.deepEqual(linked.documents.map((item) => item.id), ["p5", "p6"]);
});

test("marks legacy URL references separately from verified asset links", () => {
  const usage = buildCmsMediaUsage(records, "en");
  const legacy = usage.find((item) => item.url?.includes("hero.webp"));
  assert.equal(legacy.source, "url-only");
  assert.equal(legacy.documents.length, 2);
});
