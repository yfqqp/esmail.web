import assert from "node:assert/strict";
import test from "node:test";
import { applyEditorOperation, validatePageDocument } from "../lib/editor/page-document.mjs";

const page = {
  id: "home-page", slug: "home", status: "draft", version: 3,
  nodes: [
    { id: "hero-section", type: "section", props: { tone: "light" }, children: [
      { id: "hero-title", type: "heading", props: { level: 1 }, content: { ar: "أهلاً", en: "Welcome", ru: "Добро пожаловать" } },
      { id: "hero-copy", type: "paragraph", props: { align: "start" }, content: { ar: "نبني تجارب رقمية.", en: "Building digital experiences.", ru: "Создаём цифровые продукты." } }
    ]}
  ]
};

test("accepts a localized responsive page tree", () => assert.deepEqual(validatePageDocument(page), []));
test("edits localized content immutably and increments version", () => {
  const next = applyEditorOperation(page, { type: "set-content", nodeId: "hero-title", locale: "en", value: "Ideas into products" }, "editor-1");
  assert.equal(next.version, 4);
  assert.equal(next.nodes[0].children[0].content.en, "Ideas into products");
  assert.equal(page.nodes[0].children[0].content.en, "Welcome");
});
test("rejects scriptable image URLs and duplicate node IDs", () => {
  assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "image-node", type: "image", props: { src: "javascript:alert(1)", alt: "x" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  assert.ok(validatePageDocument({ ...page, nodes: [...page.nodes, { ...page.nodes[0] }] }).some((issue) => issue.code === "duplicate_id"));
});
test("prevents moving a parent into its descendant", () => {
  assert.throws(() => applyEditorOperation(page, { type: "move", nodeId: "hero-section", parentId: "hero-title" }, "editor-1"), /Target parent/);
});
test("prevents arbitrary style injection and unknown component props", () => {
  const invalid = { ...page, nodes: [{ id: "heading-x", type: "heading", props: { level: 1, onClick: "alert(1)" }, styles: { base: { backgroundColor: "url(javascript:alert(1))" } } }] };
  const issues = validatePageDocument(invalid);
  assert.ok(issues.some((issue) => issue.code === "unknown_prop"));
  assert.ok(issues.some((issue) => issue.code === "unsafe_style"));
});
test("rejects removing the last root component", () => {
  const only = { ...page, nodes: [{ id: "only-node", type: "section", props: {} }] };
  assert.throws(() => applyEditorOperation(only, { type: "remove", nodeId: "only-node" }, "editor-1"), /retain at least one/);
});
test("supports responsive style edits on allowed properties", () => {
  const next = applyEditorOperation(page, { type: "set-styles", nodeId: "hero-title", breakpoint: "mobile", styles: { fontSize: "2rem", textAlign: "center" } }, "editor-1");
  assert.equal(next.nodes[0].children[0].styles.mobile.fontSize, "2rem");
});
test("supports adding, reordering and removing nested blocks", () => {
  const added = applyEditorOperation(page, { type: "add", parentId: "hero-section", index: 1, node: { id: "hero-cta", type: "button", props: { href: "/en/projects", label: "Projects", variant: "primary" } } }, "editor-1");
  assert.equal(added.nodes[0].children[1].id, "hero-cta");
  const moved = applyEditorOperation(added, { type: "move", nodeId: "hero-cta", index: 0, parentId: "hero-section" }, "editor-1");
  assert.equal(moved.nodes[0].children[0].id, "hero-cta");
  const removed = applyEditorOperation(moved, { type: "remove", nodeId: "hero-cta" }, "editor-1");
  assert.equal(removed.nodes[0].children.some((node) => node.id === "hero-cta"), false);
});
