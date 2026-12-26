import assert from "node:assert/strict";
import test from "node:test";
import { createStaticPageMetadata } from "../lib/static-page-metadata.mjs";

const base = "https://yfqqp.github.io/esmail.web";
test("builds absolute localized canonical and hreflang URLs while preserving a GitHub Pages base path", () => {
  const metadata = createStaticPageMetadata({ locale: "ar", path: "/ar/projects", title: "المشاريع", description: "وصف المشاريع", siteUrl: base });
  assert.equal(metadata.alternates.canonical, base + "/ar/projects");
  assert.equal(metadata.alternates.languages.ar, base + "/ar/projects");
  assert.equal(metadata.alternates.languages.en, base + "/en/projects");
  assert.equal(metadata.alternates.languages.ru, base + "/ru/projects");
  assert.equal(metadata.alternates.languages["x-default"], base + "/en/projects");
  assert.equal(metadata.openGraph.url, base + "/ar/projects");
});
test("emits complete social cards and localized Open Graph locale for each language", () => {
  for (const [locale, ogLocale] of [["ar", "ar_SA"], ["en", "en_US"], ["ru", "ru_RU"]]) {
    const metadata = createStaticPageMetadata({ locale, path: "/" + locale + "/about", title: "About", description: "Description", siteUrl: base, type: "profile" });
    assert.equal(metadata.openGraph.type, "profile");
    assert.equal(metadata.openGraph.locale, ogLocale);
    assert.equal(metadata.openGraph.images[0].url, base + "/assets/brand/og-image.png");
    assert.equal(metadata.openGraph.images[0].width, 1200);
    assert.equal(metadata.twitter.card, "summary_large_image");
    assert.deepEqual(metadata.twitter.images, [base + "/assets/brand/og-image.png"]);
  }
});
test("respects a fail-closed indexing decision without disabling link following", () => {
  const metadata = createStaticPageMetadata({ locale: "en", path: "/en/legal/privacy", title: "Privacy", description: "Policy", siteUrl: base, indexingAllowed: false });
  assert.deepEqual(metadata.robots, { index: false, follow: false, googleBot: { index: false, follow: false, "max-image-preview": "large" } });
});
test("supports a text-only social card when image metadata is explicitly omitted", () => {
  const metadata = createStaticPageMetadata({ locale: "ru", path: "/ru/articles", title: "Статьи", description: "Описание", siteUrl: base, image: null });
  assert.equal(metadata.twitter.card, "summary");
  assert.equal(metadata.openGraph.images, undefined);
  assert.equal(metadata.twitter.images, undefined);
});
test("rejects cross-locale paths, query strings, traversal and malformed paths", () => {
  for (const path of ["/en/projects", "/ar/../admin", "/ar/%2e%2e/admin", "/ar/projects?x=1", "/ar/projects#top", "//evil.example", "/ar//projects", "/ar/Bad-Path"]) {
    assert.throws(() => createStaticPageMetadata({ locale: "ar", path, title: "Title", description: "Description", siteUrl: base }), /path/i);
  }
});
test("rejects unsafe origins, image URLs and invalid metadata values", () => {
  const valid = { locale: "en", path: "/en/contact", title: "Contact", description: "Description", siteUrl: base };
  for (const siteUrl of ["http://qamariya.example", "https://user:pass@example.com", "https://example.com?x=1", "not-a-url"]) {
    assert.throws(() => createStaticPageMetadata({ ...valid, siteUrl }), /URL/i);
  }
  for (const image of ["javascript:alert(1)", "//evil.example/image.png", "../secret.png", "https://user:pass@example.com/a.png"]) {
    assert.throws(() => createStaticPageMetadata({ ...valid, image }), /image/i);
  }
  assert.throws(() => createStaticPageMetadata({ ...valid, title: " " }), /title/i);
  assert.throws(() => createStaticPageMetadata({ ...valid, indexingAllowed: "yes" }), /explicit/i);
});
test("allows local HTTP origins for development", () => {
  const metadata = createStaticPageMetadata({ locale: "en", path: "/en", title: "Home", description: "Home page", siteUrl: "http://localhost:3000" });
  assert.equal(metadata.alternates.canonical, "http://localhost:3000/en");
});
