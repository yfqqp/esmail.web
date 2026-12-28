import assert from "node:assert/strict";
import test from "node:test";
import { interceptEditorSelection } from "../lib/editor/renderer-interactions.mjs";
import { applyEditorOperation, applyEditorOperations, commitEditorHistory, commitEditorOperationsHistory, createEditorHistory, parsePageDocument, redoEditorHistory, serializePageDocument, undoEditorHistory, validatePageDocument } from "../lib/editor/page-document.mjs";

const page = {
  id: "home-page", slug: "home", status: "draft", version: 3,
  nodes: [
    { id: "hero-section", type: "section", props: { tone: "light" }, children: [
      { id: "hero-title", type: "heading", props: { level: 1 }, content: { ar: "أهلاً", en: "Welcome", ru: "Добро пожаловать" } },
      { id: "hero-copy", type: "paragraph", props: { align: "start" }, content: { ar: "نبني تجارب رقمية.", en: "Building digital experiences.", ru: "Создаём цифровые продукты." } }
    ]}
  ]
};

test("round-trips valid page documents through bounded JSON export and import", () => {
  const serialized = serializePageDocument(page);
  const restored = parsePageDocument(serialized);
  assert.deepEqual(restored, page);
  assert.notEqual(restored, page);
  assert.notEqual(restored.nodes, page.nodes);
});
test("rejects malformed, oversized and structurally invalid page imports", () => {
  assert.throws(() => parsePageDocument("{"), /valid JSON/);
  assert.throws(() => parsePageDocument(""), /non-empty JSON/);
  assert.throws(() => parsePageDocument(" ".repeat(1_000_001)), /no larger than 1 MB/);
  assert.throws(() => parsePageDocument(JSON.stringify({ ...page, nodes: [] })), (error) => error.code === "EDITOR_IMPORT_INVALID");
  assert.throws(() => serializePageDocument({ ...page, status: "published", nodes: [] }), /invalid page document/);
});

test("accepts a localized responsive page tree", () => assert.deepEqual(validatePageDocument(page), []));
test("edits localized content immutably and increments version", () => {
  const next = applyEditorOperation(page, { type: "set-content", nodeId: "hero-title", locale: "en", value: "Ideas into products" }, "editor-1");
  assert.equal(next.version, 4);
  assert.equal(next.nodes[0].children[0].content.en, "Ideas into products");
  assert.equal(page.nodes[0].children[0].content.en, "Welcome");
});
test("rejects scriptable and non-image URL schemes and duplicate node IDs", () => {
  assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "image-node", type: "image", props: { src: "javascript:alert(1)", alt: "x" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "mail-image", type: "image", props: { src: "mailto:test@example.com", alt: "x" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "data-image", type: "image", props: { src: "data:image/svg+xml,<svg/>", alt: "x" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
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

test("rejects tampered snapshots before undo or redo can restore them", () => {
  const valid = createEditorHistory(page, 3);
  const changed = commitEditorHistory(valid, { type: "set-content", nodeId: "hero-title", locale: "en", value: "Changed" }, "editor-1");
  const corruptedPast = { ...changed, past: [{ ...changed.past[0], nodes: [] }] };
  assert.throws(() => undoEditorHistory(corruptedPast, "editor-1"), /invalid or mismatched page snapshot/);

  const undone = undoEditorHistory(changed, "editor-1");
  const corruptedFuture = { ...undone, future: [{ ...undone.future[0], id: "another-page" }] };
  assert.throws(() => redoEditorHistory(corruptedFuture, "editor-1"), /invalid or mismatched page snapshot/);
});
test("rejects malformed history bounds and unauthenticated undo or redo", () => {
  const history = createEditorHistory(page, 2);
  assert.throws(() => undoEditorHistory({ ...history, limit: 500 }, "editor-1"), /bounded editor history/);
  assert.throws(() => redoEditorHistory(history, ""), /authenticated editor actor/);
});
test("supports undo and redo without reusing stale document versions", () => {
  const initial = createEditorHistory(page, 2);
  const changed = commitEditorHistory(initial, { type: "set-content", nodeId: "hero-title", locale: "en", value: "New title" }, "editor-1");
  const undone = undoEditorHistory(changed, "editor-1");
  assert.equal(undone.present.nodes[0].children[0].content.en, "Welcome");
  assert.equal(undone.present.version, changed.present.version + 1);
  const redone = redoEditorHistory(undone, "editor-1");
  assert.equal(redone.present.nodes[0].children[0].content.en, "New title");
  assert.equal(redone.present.version, undone.present.version + 1);
});
test("clears redo history after a new edit and enforces a bounded history", () => {
  let history = createEditorHistory(page, 2);
  history = commitEditorHistory(history, { type: "set-content", nodeId: "hero-title", locale: "en", value: "One" }, "editor-1");
  history = undoEditorHistory(history, "editor-1");
  history = commitEditorHistory(history, { type: "set-content", nodeId: "hero-title", locale: "en", value: "Two" }, "editor-1");
  assert.equal(history.future.length, 0);
  assert.throws(() => createEditorHistory(page, 500), /between 1 and 200/);
});

test("rejects unsafe links, missing image alternatives and excessive document size", () => {
  assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "bad-link", type: "button", props: { href: "javascript:alert(1)", label: "Open", variant: "primary" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "no-alt", type: "image", props: { src: "/assets/profile.webp", alt: "" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  const oversized = { ...page, nodes: Array.from({ length: 251 }, (_, index) => ({ id: "block-" + index, type: "divider", props: {} })) };
  assert.ok(validatePageDocument(oversized).some((issue) => issue.code === "max_nodes"));
});
test("rejects moving a container into itself or a descendant", () => {
  assert.throws(() => applyEditorOperation(page, { type: "move", nodeId: "hero-section", parentId: "hero-section" }, "editor-1"), /inside itself or its descendants/);
});

test("rejects backslash-normalized external paths and credential-bearing image URLs", () => {
  for (const src of ["/\\evil.example/image.webp", "https://user:pass@example.com/image.webp", "https:\\evil.example/image.webp"]) {
    assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "unsafe-image", type: "image", props: { src, alt: "Unsafe URL" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  }
  assert.throws(() => applyEditorOperation(page, { type: "add", node: { id: "unsafe-link", type: "button", props: { href: "/\\evil.example", label: "Open", variant: "primary" } } }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
});

test("limits remote image sources to canonical HTTPS Cloudinary delivery URLs", () => {
  const valid = "https://res.cloudinary.com/qamariya/image/upload/f_auto,q_auto,w_640/portfolio/profile.webp";
  const accepted = applyEditorOperation(page, {
    type: "add",
    node: { id: "cloud-image", type: "image", props: { src: valid, alt: "Profile" } }
  }, "editor-1");
  assert.equal(accepted.nodes[1].props.src, valid);

  for (const src of [
    "http://res.cloudinary.com/qamariya/image/upload/v1/profile.webp",
    "https://res.cloudinary.com.evil.example/qamariya/image/upload/v1/profile.webp",
    "https://example.com/image.webp",
    "https://res.cloudinary.com/qamariya/video/upload/v1/profile.webp",
    "https://res.cloudinary.com/qamariya/image/upload/v1/profile.webp?token=secret"
  ]) {
    assert.throws(() => applyEditorOperation(page, {
      type: "add",
      node: { id: "remote-image", type: "image", props: { src, alt: "Profile" } }
    }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  }
});

test("rejects encoded traversal, double-encoded traversal and encoded path separators in local image paths", () => {
  for (const src of ["/assets/%2e%2e/private.webp", "/assets%252e%252e/private.webp", "/assets%2fprivate.webp", "/assets%252fprivate.webp", "/assets%5cprivate.webp", "/assets%2525/private.webp"]) {
    assert.throws(() => applyEditorOperation(page, {
      type: "add",
      node: { id: "encoded-path", type: "image", props: { src, alt: "Image" } }
    }, "editor-1"), (error) => error.code === "EDITOR_VALIDATION_FAILED");
  }
});

test("applies a batch of editor operations as one atomic version", () => {
  const next = applyEditorOperations(page, [
    { type: "set-content", nodeId: "hero-title", locale: "en", value: "Batch title" },
    { type: "set-content", nodeId: "hero-copy", locale: "en", value: "Batch description" }
  ], "editor-1");
  assert.equal(next.version, page.version + 1);
  assert.equal(next.nodes[0].children[0].content.en, "Batch title");
  assert.equal(next.nodes[0].children[1].content.en, "Batch description");
  assert.equal(page.nodes[0].children[0].content.en, "Welcome");
});
test("aborts an invalid batch without mutating its source or exposing partial state", () => {
  assert.throws(() => applyEditorOperations(page, [
    { type: "set-content", nodeId: "hero-title", locale: "en", value: "Should not commit" },
    { type: "set-props", nodeId: "hero-title", props: { onClick: "alert(1)" } }
  ], "editor-1"), (error) => error.code === "EDITOR_BATCH_ABORTED" && error.operationIndex === 1 && /no changes were committed/.test(error.message));
  assert.equal(page.nodes[0].children[0].content.en, "Welcome");
  assert.equal(page.version, 3);
});
test("bounds editor batches and records one history frame for the complete batch", () => {
  assert.throws(() => applyEditorOperations(page, [], "editor-1"), /between 1 and 50/);
  assert.throws(() => applyEditorOperations(page, Array.from({ length: 51 }, () => ({ type: "set-content", nodeId: "hero-title", locale: "en", value: "x" })), "editor-1"), /between 1 and 50/);
  const initial = createEditorHistory(page, 5);
  const committed = commitEditorOperationsHistory(initial, [
    { type: "set-content", nodeId: "hero-title", locale: "en", value: "Batch" },
    { type: "set-content", nodeId: "hero-copy", locale: "en", value: "Batch copy" }
  ], "editor-1");
  assert.equal(committed.past.length, 1);
  assert.equal(committed.present.version, page.version + 1);
  const undone = undoEditorHistory(committed, "editor-1");
  assert.deepEqual(undone.present, { ...page, version: page.version + 2, updatedBy: "editor-1", updatedAt: undone.present.updatedAt });
});


test("resolves localized button labels and falls back safely for legacy documents", async () => {
  const { getLocalizedNodeText } = await import("../lib/editor/page-document.mjs");
  const button = {
    id: "hero-cta", type: "button",
    props: { href: "/en/projects", label: "Explore projects" },
    content: { ar: "استكشف المشاريع", en: "Explore projects", ru: "Посмотреть проекты" }
  };
  assert.equal(getLocalizedNodeText(button, "ar"), "استكشف المشاريع");
  assert.equal(getLocalizedNodeText(button, "en"), "Explore projects");
  assert.equal(getLocalizedNodeText(button, "ru"), "Посмотреть проекты");
  assert.equal(getLocalizedNodeText({ ...button, content: undefined }, "ru"), "Explore projects");
  assert.throws(() => getLocalizedNodeText(button, "fr"), /valid editor node and locale/);
});

test("stores localized CTA edits as content without mutating the legacy label", () => {
  const withButton = {
    ...page,
    nodes: [...page.nodes, {
      id: "hero-cta", type: "button",
      props: { href: "/en/projects", label: "Explore projects", variant: "primary" }
    }]
  };
  const next = applyEditorOperation(withButton, {
    type: "set-content", nodeId: "hero-cta", locale: "ar", value: "شاهد المشاريع"
  }, "editor-1");
  assert.equal(next.nodes[1].content.ar, "شاهد المشاريع");
  assert.equal(next.nodes[1].props.label, "Explore projects");
});


test("intercepts page navigation only while the visual editor is selecting nodes", () => {
  let prevented = 0;
  let stopped = 0;
  const event = {
    preventDefault() { prevented += 1; },
    stopPropagation() { stopped += 1; }
  };
  let selected = "";
  assert.equal(interceptEditorSelection(event, "hero-cta", undefined), false);
  assert.equal(prevented, 0);
  assert.equal(stopped, 0);
  assert.equal(interceptEditorSelection(event, "hero-cta", (id) => { selected = id; }), true);
  assert.equal(prevented, 1);
  assert.equal(stopped, 1);
  assert.equal(selected, "hero-cta");
});


test("rejects malformed or excessively nested documents before recursive editor operations", () => {
  let node = { id: "deep-leaf", type: "divider", props: {} };
  for (let index = 0; index < 40; index += 1) node = { id: "deep-section-" + index, type: "section", props: {}, children: [node] };
  const malformed = { ...page, nodes: [node] };
  assert.throws(
    () => applyEditorOperation(malformed, { type: "set-content", nodeId: "deep-leaf", locale: "en", value: "Unsafe traversal" }, "editor-1"),
    (error) => error.code === "EDITOR_DOCUMENT_INVALID" && error.issues.some(issue => issue.code === "max_depth")
  );
});
test("rejects malformed localized editor content instead of returning non-text values", async () => {
  const { getLocalizedNodeText } = await import("../lib/editor/page-document.mjs");
  assert.throws(() => getLocalizedNodeText({ type: "heading", content: [] }, "en"), /content must be an object/);
  assert.throws(() => getLocalizedNodeText({ type: "heading", content: { en: { text: "bad" } } }, "en"), /text must be a string/);
});
test("rejects child components on leaf nodes instead of silently hiding imported content", () => {
  const hidden = {
    ...page,
    nodes: [{
      id: "leaf-heading", type: "heading", props: { level: 1 }, content: { en: "Visible" },
      children: [{ id: "hidden-button", type: "button", props: { href: "/en/projects", label: "Hidden", variant: "primary" } }]
    }]
  };
  const issues = validatePageDocument(hidden);
  assert.ok(issues.some((issue) => issue.code === "leaf_children"));
  assert.throws(() => parsePageDocument(JSON.stringify(hidden)), (error) =>
    error.code === "EDITOR_IMPORT_INVALID" && error.issues.some((issue) => issue.code === "leaf_children")
  );
});

test("rejects invalid insertion and move indices without changing the source document", () => {
  const invalidAdd = [
    { type: "add", node: { id: "new-button", type: "button", props: { href: "/projects", label: "Projects", variant: "primary" } }, index: -1 },
    { type: "add", node: { id: "new-button", type: "button", props: { href: "/projects", label: "Projects", variant: "primary" } }, index: 1.5 },
    { type: "add", node: null }
  ];
  for (const operation of invalidAdd) assert.throws(() => applyEditorOperation(page, operation, "editor-1"));
  for (const index of [-1, 0.5, Number.NaN]) {
    assert.throws(() => applyEditorOperation(page, { type: "move", nodeId: "hero-title", index }, "editor-1"));
  }
  assert.equal(page.nodes[0].children[0].id, "hero-title");
  assert.equal(page.version, 3);
});

test("bounds deeply nested imported trees without unbounded recursive traversal", () => {
  let node = { id: "leaf-final", type: "divider", props: {} };
  for (let index = 0; index < 30; index += 1) {
    node = { id: "section-" + index, type: "section", props: {}, children: [node] };
  }
  const issues = validatePageDocument({ ...page, nodes: [node] });
  assert.ok(issues.some((issue) => issue.code === "max_depth"));
});


test("validates component property enums and numeric bounds before rendering", () => {
  const cases = [
    { type: "section", props: { tone: "neon", width: "viewport", padding: "huge" } },
    { type: "container", props: { width: "screen", align: "middle", gap: "giant" } },
    { type: "grid", props: { columns: 99, gap: "giant" } },
    { type: "stack", props: { align: "middle", gap: "giant" } },
    { type: "heading", props: { level: 1, align: "middle", tone: "neon" } },
    { type: "paragraph", props: { align: "middle", tone: "neon" } },
    { type: "image", props: { src: "/assets/profile.webp", alt: "Profile", fit: "stretch", ratio: "7/3" } },
    { type: "button", props: { href: "/projects", label: "Projects", variant: "danger" } },
    { type: "spacer", props: { size: "huge" } },
    { type: "divider", props: { tone: "neon" } }
  ];
  for (const [index, item] of cases.entries()) {
    const invalid = { ...page, nodes: [{ id: "invalid-" + index, ...item }] };
    assert.ok(validatePageDocument(invalid).some((issue) => issue.code === "invalid_prop_value" || issue.code === "invalid_columns"));
  }
  for (const columns of [0, -1, 1.5, 5, "2"]) {
    const invalid = { ...page, nodes: [{ id: "grid-invalid", type: "grid", props: { columns } }] };
    assert.ok(validatePageDocument(invalid).some((issue) => issue.code === "invalid_columns"));
  }
});

test("accepts every supported component property value at its documented boundary", () => {
  const nodes = [
    { id: "section-valid", type: "section", props: { tone: "accent", width: "full", padding: "large" }, children: [] },
    { id: "container-valid", type: "container", props: { width: "narrow", align: "center", gap: "small" }, children: [] },
    { id: "grid-valid", type: "grid", props: { columns: 4, gap: "large" }, children: [] },
    { id: "stack-valid", type: "stack", props: { align: "end", gap: "medium" }, children: [] },
    { id: "heading-valid", type: "heading", props: { level: 4, align: "end", tone: "dark" } },
    { id: "paragraph-valid", type: "paragraph", props: { align: "center", tone: "light" } },
    { id: "image-valid", type: "image", props: { src: "/assets/profile.webp", alt: "Profile", fit: "contain", ratio: "1/1" } },
    { id: "button-valid", type: "button", props: { href: "/projects", label: "Projects", variant: "outline" } },
    { id: "spacer-valid", type: "spacer", props: { size: "large" } },
    { id: "divider-valid", type: "divider", props: { tone: "subtle" } }
  ];
  assert.deepEqual(validatePageDocument({ ...page, nodes }), []);
});


test("rejects insertion indices beyond the destination without silently appending", () => {
  const component = { id: "new-cta", type: "button", props: { href: "/projects", label: "Projects", variant: "primary" } };
  assert.throws(() => applyEditorOperation(page, { type: "add", node: component, index: page.nodes.length + 1 }, "editor-1"), /cannot exceed the page root length/);
  assert.throws(() => applyEditorOperation(page, { type: "add", parentId: "hero-section", node: component, index: 3 }, "editor-1"), /cannot exceed the target list length/);
  const appended = applyEditorOperation(page, { type: "add", node: component, index: page.nodes.length }, "editor-1");
  assert.equal(appended.nodes.at(-1).id, "new-cta");
  assert.equal(page.nodes.length, 1);
});

test("rejects out-of-range move indices while preserving valid reorder semantics", () => {
  assert.throws(() => applyEditorOperation(page, { type: "move", nodeId: "hero-title", parentId: "hero-section", index: 4 }, "editor-1"), /cannot exceed the target list length/);
  const moved = applyEditorOperation(page, { type: "move", nodeId: "hero-title", parentId: "hero-section", index: 1 }, "editor-1");
  assert.equal(moved.nodes[0].children[1].id, "hero-title");
  assert.equal(page.nodes[0].children[0].id, "hero-title");
});

test("aborts an invalid multi-operation batch atomically without mutating its input", () => {
  const operations = [
    { type: "set-content", nodeId: "hero-title", locale: "en", value: "A valid first edit" },
    { type: "add", node: { id: "batch-button", type: "button", props: { href: "/projects", label: "Projects", variant: "primary" } }, index: 99 }
  ];
  assert.throws(() => applyEditorOperations(page, operations, "editor-1"), (error) =>
    error.code === "EDITOR_BATCH_ABORTED" && error.operationIndex === 1
  );
  assert.equal(page.nodes[0].children[0].content.en, "Welcome");
  assert.equal(page.version, 3);
});


test("returns structured validation issues for prototype-named unsupported component types", () => {
  for (const type of ["toString", "constructor", "__proto__"]) {
    const invalid = { ...page, nodes: [{ id: "prototype-node", type, props: {} }] };
    assert.doesNotThrow(() => validatePageDocument(invalid));
    assert.ok(validatePageDocument(invalid).some((issue) => issue.code === "unsupported_node"));
  }
});

test("bounds root-level validation work even when imported nodes are malformed", () => {
  const invalid = { ...page, nodes: Array.from({ length: 100_000 }, () => null) };
  const issues = validatePageDocument(invalid);
  assert.ok(issues.some((issue) => issue.code === "max_nodes"));
  assert.ok(issues.length <= 253);
});
