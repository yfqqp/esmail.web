import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("CMS admin content types stay localized in every list and filter", async () => {
  const source = await read("lib/cms/cms-remote-admin-workbench.tsx");
  assert.ok(source.includes("const newContentTypeLabels"), "content type labels are centralized");
  assert.ok(source.includes("function contentTypeLabel(value: CmsContentType, locale: CmsLocale)"), "type labels are selected by active locale");
  assert.ok(source.includes("{contentTypeLabel(item.type, locale)} · {item.slug}"), "quality queue uses localized type names");
  assert.ok(source.includes("contentTypeLabel(value, locale)}</option>"), "type filter uses localized labels");
  assert.ok(source.includes("v{item.version} · {contentTypeLabel(item.type, locale)}"), "content list uses localized type names");
  for (const locale of ["ar", "en", "ru"]) {
    assert.ok(source.includes(locale + ": { page:"), "type labels exist for " + locale);
  }
});
