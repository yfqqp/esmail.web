import assert from "node:assert/strict";
import test from "node:test";
import { buildCmsMediaUsage } from "../lib/cms/cms-media-usage.mjs";

const records = [
  { id: "p1", type: "page", slug: "home", status: "published", translations: { en: { title: "Home" }, ar: { title: "الرئيسية" } }, coverImage: { url: "https://cdn.example.com/hero.webp", alt: "Hero", width: 1200, height: 800, mimeType: "image/webp" } },
  { id: "p2", type: "project", slug: "robot", status: "draft", translations: { en: { title: "Robot project" } }, coverImage: { url: "https://cdn.example.com/hero.webp#preview", alt: "Hero" } },
  { id: "p3", type: "article", slug: "notes", status: "review", translations: { en: { title: "Notes" } }, coverImage: { url: "https://cdn.example.com/notes.png", alt: "Notes" } },
  { id: "p4", type: "page", slug: "no-cover", status: "draft" },
  { id: "bad", type: "unknown", slug: "bad", status: "published", coverImage: { url: "https://cdn.example.com/hero.webp" } },
  { id: "unsafe", type: "page", slug: "unsafe", status: "published", coverImage: { url: "javascript:alert(1)" } }
];

test("groups actual exact cover URL references and lists every referencing document", () => {
  const usage = buildCmsMediaUsage(records, "en");
  assert.equal(usage.length, 2);
  assert.equal(usage[0].documents.length, 2);
  assert.deepEqual(usage[0].documents.map((item) => item.id), ["p1", "p2"]);
  assert.equal(usage[0].alt, "Hero");
  assert.equal(usage[0].width, 1200);
  assert.equal(usage[1].documents[0].id, "p3");
});

test("uses requested locale title and falls back to the slug", () => {
  const usage = buildCmsMediaUsage(records, "ar");
  assert.equal(usage[0].documents[0].title, "الرئيسية");
  assert.equal(usage[0].documents[1].title, "robot");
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
