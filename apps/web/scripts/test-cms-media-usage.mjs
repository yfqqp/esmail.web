import assert from "node:assert/strict";
import test from "node:test";
import { buildCmsMediaUsage, parseCmsBodyImages, replaceCmsBodyImageToken } from "../lib/cms/cms-media-usage.mjs";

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

test("parses inline Markdown image references with explicit verified IDs only", () => {
  const body = `Intro\
\
![Circuit board](https://res.cloudinary.com/demo/image/upload/board.webp "asset-12345678-1234-1234-1234-123456789abc")\
\
![Legacy](https://cdn.example.com/old.webp)`;
  const images = parseCmsBodyImages(body);
  assert.equal(images.length, 2);
  assert.equal(images[0].assetId, "asset-12345678-1234-1234-1234-123456789abc");
  assert.equal(images[0].source, "verified-linked");
  assert.equal(images[1].assetId, undefined);
  assert.equal(images[1].source, "url-only");
});

test("includes body image references and records their placement", () => {
  const docs = [{ id: "body-1", type: "article", slug: "body-images", status: "draft", translations: { en: { title: "Body images", body: "![Board](https://cdn.example.com/board.webp)" } } }];
  const usage = buildCmsMediaUsage(docs);
  assert.equal(usage.length, 1);
  assert.equal(usage[0].documents[0].usages[0].position, "body");
  assert.equal(usage[0].documents[0].usages[0].fieldPath, "translations.en.body#image-1");
});

test("groups cover and inline uses for one document without duplicating the document", () => {
  const docs = [{ id: "same", type: "page", slug: "same", status: "draft", translations: { en: { title: "Same", body: "![Inline](https://cdn.example.com/shared.webp)" } }, coverImage: { url: "https://cdn.example.com/shared.webp", alt: "Cover" } }];
  const usage = buildCmsMediaUsage(docs);
  assert.equal(usage.length, 1);
  assert.equal(usage[0].documents.length, 1);
  assert.deepEqual(usage[0].documents[0].usages.map(item => item.position), ["cover", "body"]);
});

test("groups actual exact cover URL references and lists every referencing document", () => {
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


test("splits text and inline images in their original order", async () => {
  const { splitCmsBodyImages } = await import("../lib/cms/cms-media-usage.mjs");
  const body = [
    "Opening paragraph",
    "",
    "![First](https://cdn.example.com/first.webp)",
    "",
    "Middle section",
    "",
    "![Second](https://cdn.example.com/second.webp)",
    "",
    "Closing paragraph"
  ].join("\n");
  const blocks = splitCmsBodyImages(body);
  assert.deepEqual(blocks.map(block => block.type), ["text", "image", "text", "image", "text"]);
  assert.equal(blocks[0].value, "Opening paragraph");
  assert.equal(blocks[1].alt, "First");
  assert.equal(blocks[2].value, "Middle section");
  assert.equal(blocks[3].alt, "Second");
  assert.equal(blocks[4].value, "Closing paragraph");
});

test("keeps repeated identical image tokens as separate ordered placements", async () => {
  const { splitCmsBodyImages } = await import("../lib/cms/cms-media-usage.mjs");
  const token = "![Same](https://cdn.example.com/same.webp)";
  const blocks = splitCmsBodyImages("Before\n" + token + "\nBetween\n" + token + "\nAfter");
  assert.deepEqual(blocks.map(block => block.type), ["text", "image", "text", "image", "text"]);
  assert.equal(blocks.filter(block => block.type === "image").length, 2);
});

test("normalizes line endings and handles empty or image-only bodies", async () => {
  const { splitCmsBodyImages } = await import("../lib/cms/cms-media-usage.mjs");
  assert.deepEqual(splitCmsBodyImages("  \r\n  "), []);
  assert.equal(splitCmsBodyImages("Intro\r\n\r\nEnd").length, 1);
  const imageOnly = splitCmsBodyImages("![Only](https://cdn.example.com/only.webp)");
  assert.equal(imageOnly.length, 1);
  assert.equal(imageOnly[0].type, "image");
});


test("updates and removes the selected occurrence when identical image tokens repeat", () => {
  const token = "![Same](https://cdn.example.com/same.webp)";
  const body = "Before\n" + token + "\nBetween\n" + token + "\nAfter";
  const updated = replaceCmsBodyImageToken(body, 1, "![Second image](https://cdn.example.com/same.webp)");
  assert.equal(updated, "Before\n" + token + "\nBetween\n![Second image](https://cdn.example.com/same.webp)\nAfter");
  const removed = replaceCmsBodyImageToken(body, 1, "");
  assert.equal(removed, "Before\n" + token + "\nBetween\n\nAfter");
  assert.equal(replaceCmsBodyImageToken(body, 8, ""), body);
});
