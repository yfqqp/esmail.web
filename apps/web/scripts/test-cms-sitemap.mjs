import assert from "node:assert/strict";
import test from "node:test";
import { createCmsSitemapEntries } from "../lib/cms/cms-sitemap.mjs";

const makeDocument = (overrides = {}) => ({
  id: "article-robotics",
  type: "article",
  slug: "robotics-in-yemen",
  status: "published",
  version: 3,
  translations: {
    ar: { title: "الروبوتات في اليمن", summary: "ملخص عربي", body: "محتوى عربي." },
    en: { title: "Robotics in Yemen", summary: "English summary", body: "English content." },
    ru: { title: "Робототехника в Йемене", summary: "Краткое описание", body: "Русский текст." }
  },
  publishedAt: "2026-12-20T10:00:00.000Z",
  publishedBy: "editor-1",
  updatedAt: "2026-12-21T10:00:00.000Z",
  updatedBy: "editor-1",
  ...overrides
});

test("emits all locale URLs with reciprocal alternates and publication metadata", () => {
  const entries = createCmsSitemapEntries([makeDocument()], "https://qamariya.example/");
  assert.equal(entries.length, 3);
  assert.deepEqual(entries.map((entry) => entry.url), [
    "https://qamariya.example/ar/articles/robotics-in-yemen",
    "https://qamariya.example/en/articles/robotics-in-yemen",
    "https://qamariya.example/ru/articles/robotics-in-yemen"
  ]);
  assert.equal(entries[0].alternates.languages.en, entries[1].url);
  assert.equal(entries[2].alternates.languages["x-default"], entries[1].url);
  assert.equal(entries[0].changeFrequency, "monthly");
  assert.equal(entries[0].priority, 0.7);
  assert.equal(entries[0].lastModified.toISOString(), "2026-12-21T10:00:00.000Z");
});

test("maps each supported CMS type into a controlled route namespace", () => {
  const types = [
    ["page", "/pages/about-qamariya", 0.7, "monthly"],
    ["project", "/projects/smart-tank", 0.8, "yearly"],
    ["experience", "/experience/robotics-lab", 0.6, "yearly"],
    ["achievement", "/achievements/national-award", 0.6, "yearly"],
    ["article", "/articles/robotics", 0.7, "monthly"]
  ];
  for (const [type, path, priority, frequency] of types) {
    const entries = createCmsSitemapEntries([makeDocument({ type, slug: path.split("/").at(-1) })], "https://qamariya.example");
    assert.equal(entries[0].url, "https://qamariya.example/ar" + path);
    assert.equal(entries[0].priority, priority);
    assert.equal(entries[0].changeFrequency, frequency);
  }
});

test("excludes drafts, review and archived content without leaking their URLs", () => {
  const documents = ["draft", "review", "archived"].map((status, index) => makeDocument({ id: "hidden-" + index, slug: "hidden-" + index, status }));
  assert.deepEqual(createCmsSitemapEntries(documents, "https://qamariya.example"), []);
});

test("aborts sitemap generation when a published record is malformed", () => {
  assert.throws(
    () => createCmsSitemapEntries([makeDocument({ translations: {} })], "https://qamariya.example"),
    (error) => error.code === "CMS_SITEMAP_DOCUMENT_INVALID" && error.issues.length > 0
  );
});

test("rejects duplicate canonical URLs rather than emitting ambiguous sitemap entries", () => {
  assert.throws(
    () => createCmsSitemapEntries([
      makeDocument({ id: "first" }),
      makeDocument({ id: "second" })
    ], "https://qamariya.example"),
    (error) => error.code === "CMS_SITEMAP_DUPLICATE_URL"
  );
});

test("rejects malformed or insecure site origins", () => {
  for (const url of ["http://qamariya.example", "https://user:pass@qamariya.example", "https://qamariya.example?q=1", "not-a-url"]) {
    assert.throws(() => createCmsSitemapEntries([], url), /sitemap site URL|HTTPS|absolute/i);
  }
  assert.doesNotThrow(() => createCmsSitemapEntries([], "http://localhost:3000"));
});

test("bounds input size and rejects non-array input", () => {
  assert.throws(() => createCmsSitemapEntries({}, "https://qamariya.example"), /array/);
  assert.throws(() => createCmsSitemapEntries(new Array(10001), "https://qamariya.example"), /10,000/);
});

test("does not mutate source records", () => {
  const document = makeDocument();
  const before = structuredClone(document);
  createCmsSitemapEntries([document], "https://qamariya.example");
  assert.deepEqual(document, before);
});
