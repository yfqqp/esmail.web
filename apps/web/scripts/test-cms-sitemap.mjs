import assert from "node:assert/strict";
import test from "node:test";
import {
  createCmsSitemapEntries,
  createPublishedCmsSitemapEntries
} from "../lib/cms/cms-sitemap.mjs";

const item = (locale, slug = "robotics-in-yemen", type = "article") => ({
  type,
  slug,
  locale,
  publishedAt: "2026-12-20T10:00:00.000Z"
});
const empty = {
  listPublished: async () => ({ items: [], total: 0, nextCursor: null })
};

test("preserves deployed path prefixes", async () => {
  const client = {
    listPublished: async ({ locale, type }) => ({
      items: type === "article" && locale === "ar" ? [item("ar")] : [],
      total: 0,
      nextCursor: null
    })
  };
  const entries = await createPublishedCmsSitemapEntries(client, "https://example.test/esmail.web");
  assert.equal(entries.length, 1);
  assert.equal(entries[0].url, "https://example.test/esmail.web/ar/articles/robotics-in-yemen");
});

test("only advertises translations that are actually published", async () => {
  const client = {
    listPublished: async ({ locale, type }) => ({
      items: type === "article" && (locale === "ar" || locale === "ru") ? [item(locale)] : [],
      total: 0,
      nextCursor: null
    })
  };
  const entries = await createPublishedCmsSitemapEntries(client, "https://example.test");
  assert.equal(entries.length, 2);
  assert.deepEqual(Object.keys(entries[0].alternates.languages).sort(), ["ar", "ru"]);
});

test("paginates bounded public content for all locales and types", async () => {
  let calls = 0;
  const client = {
    listPublished: async ({ locale, type, cursor }) => {
      calls++;
      return cursor
        ? { items: [item(locale, "second-" + type, type)], total: 2, nextCursor: null }
        : { items: [item(locale, "first-" + type, type)], total: 2, nextCursor: "50" };
    }
  };
  const entries = await createPublishedCmsSitemapEntries(client, "https://example.test", { maxPages: 2 });
  assert.equal(calls, 30);
  assert.equal(entries.length, 30);
});

test("rejects repeated pagination cursors", async () => {
  const client = { listPublished: async () => ({ items: [], total: 0, nextCursor: "50" }) };
  await assert.rejects(
    createPublishedCmsSitemapEntries(client, "https://example.test", { maxPages: 3 }),
    /cursor repeated/
  );
});

test("rejects unsafe slugs and duplicate locale records", async () => {
  const unsafe = {
    listPublished: async ({ locale, type }) => ({
      items: type === "article" && locale === "en" ? [{ ...item("en"), slug: "../x" }] : [],
      total: 0,
      nextCursor: null
    })
  };
  await assert.rejects(createPublishedCmsSitemapEntries(unsafe, "https://example.test"), /Invalid published sitemap item/);

  const duplicate = {
    listPublished: async ({ locale, type }) => ({
      items: type === "article" && locale === "en" ? [item("en"), item("en")] : [],
      total: 0,
      nextCursor: null
    })
  };
  await assert.rejects(createPublishedCmsSitemapEntries(duplicate, "https://example.test"), /Duplicate published CMS locale/);
});

test("static document helper preserves base path and rejects duplicates", () => {
  const document = {
    type: "article",
    slug: "hello",
    status: "published",
    translations: { ar: {}, en: {} }
  };
  const entries = createCmsSitemapEntries([document], "https://example.test/base");
  assert.equal(entries[0].url, "https://example.test/base/ar/articles/hello");
  assert.throws(() => createCmsSitemapEntries([document, document], "https://example.test"), /Duplicate/);
});

test("fails closed on unavailable API and invalid limits", async () => {
  assert.deepEqual(await createPublishedCmsSitemapEntries(empty, "https://example.test"), []);
  await assert.rejects(
    createPublishedCmsSitemapEntries({
      listPublished: async () => { throw new Error("503"); }
    }, "https://example.test")
  );
  await assert.rejects(
    createPublishedCmsSitemapEntries(empty, "https://example.test", { maxPages: 11 }),
    /outside safe bounds/
  );
});
