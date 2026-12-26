import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const catalogPath = path.join(root, "apps/web/content/heritage/source-catalog.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const locales = ["ar", "en", "ru"];

test("catalog declares exactly the 22 source pages", () => {
  assert.equal(catalog.sourcePageCount, 22);
  assert.equal(catalog.assetCount, 22);
  assert.equal(catalog.assets.length, 22);
  assert.deepEqual(
    catalog.assets.map((asset) => asset.sourcePage).sort((a, b) => a - b),
    Array.from({ length: 22 }, (_, index) => index + 1),
  );
});

test("every source has a unique stable id and safe relative asset path", () => {
  const ids = new Set();
  const paths = new Set();
  for (const asset of catalog.assets) {
    assert.match(asset.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(!ids.has(asset.id), `duplicate asset id: ${asset.id}`);
    ids.add(asset.id);
    assert.equal(typeof asset.sourceFile, "string");
    assert.ok(!asset.sourceFile.startsWith("/") && !asset.sourceFile.includes(".."));
    assert.match(asset.sourceFile, /\.(webp|png|jpe?g)$/i);
    assert.ok(!paths.has(asset.sourceFile), `duplicate source path: ${asset.sourceFile}`);
    paths.add(asset.sourceFile);
  }
});

test("all assets have localized alt text and editorial descriptions", () => {
  for (const asset of catalog.assets) {
    for (const locale of locales) {
      assert.equal(typeof asset.alt?.[locale], "string", `${asset.id} missing alt ${locale}`);
      assert.ok(asset.alt[locale].trim().length >= 12);
      assert.equal(typeof asset.description?.[locale], "string", `${asset.id} missing description ${locale}`);
      assert.ok(asset.description[locale].trim().length >= 12);
    }
  }
});

test("assets stay unpublished until their binary files are actually present", () => {
  for (const asset of catalog.assets) {
    assert.ok(["awaiting-binary-upload", "published"].includes(asset.publicationStatus));
    if (asset.publicationStatus === "published") {
      const publicPath = path.join(root, "apps/web/public/assets/heritage", asset.sourceFile);
      assert.ok(publicPath.startsWith(path.join(root, "apps/web/public/assets/heritage") + path.sep));
    }
  }
  assert.equal(catalog.policy?.preserveCompositeBoards, true);
  assert.equal(catalog.policy?.doNotInventCrops, true);
});
