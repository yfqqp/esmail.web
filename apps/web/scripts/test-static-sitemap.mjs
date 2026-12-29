import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { achievementSlugs } from "../lib/achievements.mjs";
import { createStaticSitemapEntries, serializeStaticSitemapXml } from "../lib/static-sitemap.mjs";

const base = "https://yfqqp.github.io/esmail.web";

test("includes every static route in all supported locales and preserves GitHub Pages subpath", () => {
  const entries = createStaticSitemapEntries(base, achievementSlugs);
  assert.equal(entries.length, (15 + achievementSlugs.length) * 3);
  assert.ok(entries.some((entry) => entry.url === base + "/ar"));
  assert.ok(entries.some((entry) => entry.url === base + "/en/projects/smart-tank"));
  assert.ok(entries.some((entry) => entry.url === base + "/ru/achievements/" + achievementSlugs[0]));
});

test("every localized route advertises reciprocal alternates and x-default English", () => {
  const entries = createStaticSitemapEntries(base, achievementSlugs);
  const byUrl = new Map(entries.map((entry) => [entry.url, entry]));
  assert.equal(byUrl.size, entries.length);
  for (const entry of entries) {
    const languages = entry.alternates.languages;
    assert.deepEqual(Object.keys(languages).sort(), ["ar", "en", "ru", "x-default"]);
    assert.equal(languages["x-default"], languages.en);
    for (const locale of ["ar", "en", "ru"]) assert.ok(byUrl.has(languages[locale]));
  }
});

test("emits valid XML with hreflang links for each localized URL", () => {
  const xml = serializeStaticSitemapXml(base, achievementSlugs);
  assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
  assert.match(xml, /hreflang="x-default"/);
  assert.match(xml, /https:\/\/yfqqp\.github\.io\/esmail\.web\/ar\/achievements\//);
  assert.equal((xml.match(/<url>/g) ?? []).length, (15 + achievementSlugs.length) * 3);
  assert.equal(xml.includes("2025-01-15"), false);
});

test("rejects unsafe and duplicate achievement slugs", () => {
  for (const slugs of [["../admin"], ["valid", "valid"], [""], ["/outside"]]) {
    assert.throws(() => createStaticSitemapEntries(base, slugs), /unique safe slugs/);
  }
});

test("rejects insecure or ambiguous sitemap origins", () => {
  for (const url of ["http://example.com", "https://user:pass@example.com", "https://example.com?q=1", "not-a-url"]) {
    assert.throws(() => createStaticSitemapEntries(url, achievementSlugs));
  }
  assert.doesNotThrow(() => createStaticSitemapEntries("http://localhost:3000", []));
});

test("checked-in root sitemap is reproducible from the canonical route catalogue", async () => {
  const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
  const repositoryRoot = path.resolve(scriptDirectory, "../../..");
  const checkedIn = await readFile(path.join(repositoryRoot, "sitemap.xml"), "utf8");
  assert.equal(checkedIn, serializeStaticSitemapXml(base, achievementSlugs));
});
