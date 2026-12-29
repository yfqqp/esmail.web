import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../lib/media/media-library-workbench.tsx", import.meta.url), "utf8");

test("local media removal requires explicit confirmation for one, selected and all assets", () => {
  assert.match(source, /if \(!window\.confirm\(t\.confirmRemoveOne\)\) return;/);
  assert.match(source, /if \(!window\.confirm\(t\.confirmRemoveSelected\.replace\("\{count\}", String\(selected\.size\)\)\)\) return;/);
  assert.match(source, /if \(!window\.confirm\(t\.confirmClearAll\)\) return;/);
});

test("the media library clearly distinguishes local removal from Cloudinary deletion", () => {
  assert.match(source, /لا تحذف ملف Cloudinary/);
  assert.match(source, /does not delete the Cloudinary asset/);
  assert.match(source, /файл Cloudinary и ссылки опубликованного контента не меняются/);
  assert.match(source, /className="qam-media-removal-scope"/);
});

test("confirmation prompts are localized in Arabic, English and Russian", () => {
  for (const phrase of ["confirmRemoveOne:", "confirmRemoveSelected:", "confirmClearAll:"]) {
    assert.equal(source.split(phrase).length - 1, 3, phrase);
  }
});
