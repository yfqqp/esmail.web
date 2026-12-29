const NODE_TYPES = Object.freeze(["section", "container", "grid", "stack", "heading", "paragraph", "image", "button", "spacer", "divider"]);
const BREAKPOINTS = Object.freeze(["base", "tablet", "mobile"]);
const MAX_NODES = 250;
const MAX_DEPTH = 12;
const MAX_TEXT = 5000;
const utf8ByteLength = (value) => new TextEncoder().encode(value).byteLength;
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value, max = MAX_TEXT) => typeof value === "string" && value.length <= max;
const hasUnsafeUrlCharacters = (value) => /[\\\u0000-\u0020\u007f]/.test(value) || value.trim() !== value;
const isSafeLocalPath = (value) => {
  if (value.length > 2048 || !value.startsWith("/") || value.startsWith("//") || hasUnsafeUrlCharacters(value) || /%(?:2f|5c)/i.test(value)) return false;
  try {
    const decoded = decodeURIComponent(value);
    return !decoded.includes("%") && !decoded.includes("\\") &&
      !decoded.split("/").some((segment) => segment === "." || segment === "..");
  } catch {
    return false;
  }
};
const isSafeWebUrl = (value) => {
  if (value.length > 2048 || hasUnsafeUrlCharacters(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
};
const isSafeHref = (value) => typeof value === "string" && (
  isSafeLocalPath(value) ||
  isSafeWebUrl(value) ||
  (!hasUnsafeUrlCharacters(value) && /^mailto:[^\s]+$/i.test(value))
);
const isSafeImageSrc = (value) => {
  if (typeof value !== "string") return false;
  if (isSafeLocalPath(value)) return true;
  if (!isSafeWebUrl(value)) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.port || url.search || url.hash) return false;
    const segments = url.pathname.split("/").filter(Boolean);
    return segments.length >= 5 &&
      /^[a-z0-9][a-z0-9_-]{1,63}$/i.test(segments[0]) &&
      segments[1] === "image" &&
      segments[2] === "upload" &&
      segments.slice(3).every((segment) => segment !== "." && segment !== ".." && !/%(?:2e|2f|5c|25)/i.test(segment));
  } catch {
    return false;
  }
};
const isId = (value) => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,63}$/.test(value);

const PROP_RULES = {
  section: ["tone", "width", "padding"],
  container: ["width", "align", "gap"],
  grid: ["columns", "gap"],
  stack: ["align", "gap"],
  heading: ["level", "align", "tone"],
  paragraph: ["align", "tone"],
  image: ["src", "alt", "fit", "ratio"],
  button: ["href", "label", "variant"],
  spacer: ["size"],
  divider: ["tone"]
};

const ENUM_PROP_RULES = Object.freeze({
  section: { tone: ["light", "dark", "accent"], width: ["wide", "full", "narrow"], padding: ["small", "medium", "large"] },
  container: { width: ["wide", "full", "narrow"], align: ["start", "center", "end"], gap: ["small", "medium", "large"] },
  grid: { gap: ["small", "medium", "large"] },
  stack: { align: ["start", "center", "end"], gap: ["small", "medium", "large"] },
  heading: { align: ["start", "center", "end"], tone: ["light", "dark", "accent"] },
  paragraph: { align: ["start", "center", "end"], tone: ["light", "dark", "accent"] },
  image: { fit: ["cover", "contain"], ratio: ["auto", "16/9", "4/3", "1/1"] },
  button: { variant: ["primary", "secondary", "outline"] },
  spacer: { size: ["small", "medium", "large"] },
  divider: { tone: ["subtle"] }
});

const STYLE_KEYS = new Set(["color", "backgroundColor", "fontSize", "fontWeight", "lineHeight", "textAlign", "padding", "margin", "gap", "width", "maxWidth", "borderRadius", "aspectRatio"]);
const STYLE_VALUE = /^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,24}|-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|%|vw|vh|fr)?|(?:left|right|center|start|end|justify)|(?:auto|none|cover|contain))$/;

export function getLocalizedNodeText(node, locale) {
  if (!isRecord(node) || !["ar", "en", "ru"].includes(locale)) throw new TypeError("A valid editor node and locale are required.");
  if (node.content !== undefined && !isRecord(node.content)) throw new TypeError("Localized editor content must be an object.");
  const values = node.content ?? {};
  const localized = values[locale] ?? values.en ?? values.ar ?? values.ru;
  if (localized !== undefined && typeof localized !== "string") throw new TypeError("Localized editor text must be a string.");
  return localized ?? (node.type === "button" ? String(node.props?.label ?? "") : "");
}

function issue(errors, path, code, message) { errors.push({ path, code, message }); }
function validateNode(node, path, errors, ids, depth) {
  if (!isRecord(node)) { issue(errors, path, "invalid_node", "Node must be an object."); return 0; }
  if (!isId(node.id)) issue(errors, path + ".id", "invalid_id", "Node IDs must be stable, unique identifiers.");
  else if (ids.has(node.id)) issue(errors, path + ".id", "duplicate_id", "Node IDs must be unique.");
  else ids.add(node.id);
  if (!NODE_TYPES.includes(node.type)) issue(errors, path + ".type", "unsupported_node", "Unsupported editor component.");
  if (depth > MAX_DEPTH) issue(errors, path, "max_depth", "The page exceeds the maximum nesting depth.");
  const allowed = Object.hasOwn(PROP_RULES, node.type) ? PROP_RULES[node.type] : [];
  if (!isRecord(node.props)) issue(errors, path + ".props", "invalid_props", "Node props must be an object.");
  else {
    for (const key of Object.keys(node.props)) if (!allowed.includes(key)) issue(errors, path + ".props." + key, "unknown_prop", "This property is not supported for the component.");
    const enumRules = Object.hasOwn(ENUM_PROP_RULES, node.type) ? ENUM_PROP_RULES[node.type] : {};
    for (const [key, values] of Object.entries(enumRules)) {
      if (node.props[key] !== undefined && !values.includes(node.props[key])) {
        issue(errors, path + ".props." + key, "invalid_prop_value", "This component property has an unsupported value.");
      }
    }
    if (node.type === "grid" && node.props.columns !== undefined && (!Number.isInteger(node.props.columns) || node.props.columns < 1 || node.props.columns > 4)) {
      issue(errors, path + ".props.columns", "invalid_columns", "Grid columns must be an integer between 1 and 4.");
    }
    if (node.type === "heading" && ![1,2,3,4].includes(node.props.level)) issue(errors, path + ".props.level", "invalid_heading_level", "Heading level must be between 1 and 4.");
    if (node.type === "image" && (!isSafeImageSrc(node.props.src) || !isText(node.props.alt, 240) || !node.props.alt.trim())) issue(errors, path + ".props", "invalid_image", "Images need a safe source and meaningful alternative text.");
    if (node.type === "button" && (!isSafeHref(node.props.href) || !isText(node.props.label, 120) || !node.props.label.trim())) issue(errors, path + ".props", "invalid_button", "Buttons need a safe destination and accessible label.");
    if (node.type === "paragraph" && node.props.text !== undefined) issue(errors, path + ".props.text", "use_content", "Paragraph copy belongs in localized content, not component props.");
  }
  if (node.content !== undefined) {
    if (!isRecord(node.content)) issue(errors, path + ".content", "invalid_content", "Localized node content must be an object.");
    else for (const [locale, text] of Object.entries(node.content)) {
      if (!["ar","en","ru"].includes(locale)) issue(errors, path + ".content." + locale, "unsupported_locale", "Only ar, en and ru are supported.");
      if (!isText(text)) issue(errors, path + ".content." + locale, "invalid_text", "Content must be plain text within the allowed length.");
    }
  }
  if (node.styles !== undefined) {
    if (!isRecord(node.styles)) issue(errors, path + ".styles", "invalid_styles", "Styles must be responsive style objects.");
    else for (const [breakpoint, styles] of Object.entries(node.styles)) {
      if (!BREAKPOINTS.includes(breakpoint) || !isRecord(styles)) { issue(errors, path + ".styles." + breakpoint, "invalid_breakpoint", "Unsupported responsive breakpoint."); continue; }
      for (const [key, value] of Object.entries(styles)) {
        if (!STYLE_KEYS.has(key) || typeof value !== "string" || !STYLE_VALUE.test(value)) issue(errors, path + ".styles." + breakpoint + "." + key, "unsafe_style", "Style property or value is not allowed.");
      }
    }
  }
  const canContainChildren = ["section", "container", "grid", "stack"].includes(node.type);
  if (node.children !== undefined && !Array.isArray(node.children)) issue(errors, path + ".children", "invalid_children", "Children must be an array.");
  if (!canContainChildren && Array.isArray(node.children) && node.children.length > 0) {
    issue(errors, path + ".children", "leaf_children", "Only layout components can contain child components.");
  }
  let count = 1;
  if (depth >= MAX_DEPTH && Array.isArray(node.children) && node.children.length > 0) {
    issue(errors, path + ".children", "max_depth", "The page exceeds the maximum nesting depth.");
    return count;
  }
  if (Array.isArray(node.children)) {
    if (node.children.length > MAX_NODES) issue(errors, path + ".children", "max_nodes", "A page cannot contain more than 250 components.");
    for (let index = 0; index < Math.min(node.children.length, MAX_NODES + 1); index += 1) {
      count += validateNode(node.children[index], path + ".children[" + index + "]", errors, ids, depth + 1);
      if (count > MAX_NODES) break;
    }
  }
  return count;
}

export function serializePageDocument(document) {
  const issues = validatePageDocument(document);
  if (issues.length) throw new TypeError("Cannot export an invalid page document.");
  const serialized = JSON.stringify(document, null, 2);
  if (utf8ByteLength(serialized) > 1_000_000) throw new RangeError("Page export exceeds the 1 MB limit.");
  return serialized;
}

export function parsePageDocument(serialized) {
  if (typeof serialized !== "string" || serialized.length === 0 || utf8ByteLength(serialized) > 1_000_000) {
    throw new TypeError("Page import must be a non-empty JSON string no larger than 1 MB.");
  }
  let document;
  try {
    document = JSON.parse(serialized);
  } catch {
    throw new SyntaxError("Page import is not valid JSON.");
  }
  const issues = validatePageDocument(document);
  if (issues.length) {
    const error = new TypeError("Imported page document failed validation.");
    error.code = "EDITOR_IMPORT_INVALID";
    error.issues = issues;
    throw error;
  }
  return clone(document);
}

export function applyEditorOperations(document, operations, actor) {
  if (!Array.isArray(operations) || operations.length < 1 || operations.length > 50) {
    throw new RangeError("An editor batch must contain between 1 and 50 operations.");
  }
  const initialIssues = validatePageDocument(document);
  if (initialIssues.length) throw new TypeError("Cannot edit an invalid page document.");
  let working = clone(document);
  for (let index = 0; index < operations.length; index += 1) {
    try {
      working = applyEditorOperation(working, operations[index], actor);
    } catch (cause) {
      const error = new Error("Editor batch failed at operation " + (index + 1) + "; no changes were committed.", { cause });
      error.code = "EDITOR_BATCH_ABORTED";
      error.operationIndex = index;
      throw error;
    }
  }
  return {
    ...working,
    version: document.version + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actor
  };
}

export function commitEditorOperationsHistory(history, operations, actor) {
  if (!history || !history.present) throw new TypeError("A valid editor history is required.");
  const nextDocument = applyEditorOperations(history.present, operations, actor);
  return {
    past: [...history.past, history.present].slice(-history.limit),
    present: nextDocument,
    future: [],
    limit: history.limit
  };
}

export function validatePageDocument(document) {
  const errors = [];
  if (!isRecord(document)) return [{ path: "", code: "invalid_document", message: "Page document must be an object." }];
  if (!isId(document.id)) issue(errors, "id", "invalid_id", "Page needs a stable identifier.");
  if (typeof document.slug !== "string" || document.slug.length > 60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(document.slug)) issue(errors, "slug", "invalid_slug", "Page slug must be lowercase, hyphen-separated and no longer than 60 characters.");
  if (!["draft","review","published"].includes(document.status)) issue(errors, "status", "invalid_status", "Unsupported page status.");
  if (!Number.isInteger(document.version) || document.version < 1) issue(errors, "version", "invalid_version", "Version must be positive.");
  if (!Array.isArray(document.nodes) || document.nodes.length === 0) issue(errors, "nodes", "empty_page", "A page must contain at least one root component.");
  const ids = new Set();
  let count = 0;
  if (Array.isArray(document.nodes)) {
    if (document.nodes.length > MAX_NODES) issue(errors, "nodes", "max_nodes", "A page cannot contain more than 250 components.");
    const boundedRootCount = Math.min(document.nodes.length, MAX_NODES + 1);
    for (let index = 0; index < boundedRootCount; index += 1) {
      count += validateNode(document.nodes[index], "nodes[" + index + "]", errors, ids, 1);
      if (count > MAX_NODES) break;
    }
  }
  if (count > MAX_NODES) issue(errors, "nodes", "max_nodes", "A page cannot contain more than 250 components.");
  return errors;
}

function clone(value) { return structuredClone(value); }
function findNode(nodes, id, parent = null) {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node.id === id) return { node, siblings: nodes, index, parent };
    const nested = findNode(node.children ?? [], id, node);
    if (nested) return nested;
  }
  return null;
}
function hasDescendant(node, id) { return (node.children ?? []).some((child) => child.id === id || hasDescendant(child, id)); }

export function applyEditorOperation(document, operation, actor) {
  if (!isRecord(document) || !isRecord(operation) || !isText(actor, 120) || !actor.trim()) throw new TypeError("A document, operation and authenticated actor are required.");
  const initialIssues = validatePageDocument(document);
  if (initialIssues.length) {
    const error = new TypeError("Cannot edit an invalid page document.");
    error.code = "EDITOR_DOCUMENT_INVALID";
    error.issues = initialIssues;
    throw error;
  }
  const next = clone(document);
  if (operation.type === "add") {
    if (!isRecord(operation.node)) throw new TypeError("A component object is required.");
    const node = clone(operation.node);
    if (operation.index !== undefined && (!Number.isInteger(operation.index) || operation.index < 0)) throw new RangeError("Component insertion index must be a non-negative integer.");
    if (operation.parentId) {
      const parent = findNode(next.nodes, operation.parentId);
      if (!parent || !["section","container","grid","stack"].includes(parent.node.type)) throw new Error("Target parent cannot contain components.");
      parent.node.children ??= [];
      const insertionIndex = operation.index ?? parent.node.children.length;
      if (insertionIndex > parent.node.children.length) throw new RangeError("Component insertion index cannot exceed the target list length.");
      parent.node.children.splice(insertionIndex, 0, node);
    } else {
      const insertionIndex = operation.index ?? next.nodes.length;
      if (insertionIndex > next.nodes.length) throw new RangeError("Component insertion index cannot exceed the page root length.");
      next.nodes.splice(insertionIndex, 0, node);
    }
  } else if (operation.type === "remove") {
    const found = findNode(next.nodes, operation.nodeId);
    if (!found) throw new Error("Component not found.");
    found.siblings.splice(found.index, 1);
    if (next.nodes.length === 0) throw new Error("A page must retain at least one root component.");
  } else if (operation.type === "move") {
    if (operation.index !== undefined && (!Number.isInteger(operation.index) || operation.index < 0)) throw new RangeError("Component move index must be a non-negative integer.");
    const source = findNode(next.nodes, operation.nodeId);
    if (!source) throw new Error("Component not found.");
    const target = operation.parentId ? findNode(next.nodes, operation.parentId) : null;
    if (operation.parentId && (!target || !["section","container","grid","stack"].includes(target.node.type))) throw new Error("Target parent cannot contain components.");
    if (target && (target.node.id === source.node.id || hasDescendant(source.node, target.node.id))) throw new Error("A component cannot be moved inside itself or its descendants.");
    source.siblings.splice(source.index, 1);
    const destination = target ? (target.node.children ??= []) : next.nodes;
    const index = operation.index ?? destination.length;
    if (index > destination.length) throw new RangeError("Component move index cannot exceed the target list length.");
    destination.splice(index, 0, source.node);
  } else if (operation.type === "set-props") {
    const found = findNode(next.nodes, operation.nodeId);
    if (!found || !isRecord(operation.props)) throw new Error("Component or properties not found.");
    found.node.props = { ...found.node.props, ...clone(operation.props) };
  } else if (operation.type === "set-content") {
    const found = findNode(next.nodes, operation.nodeId);
    if (!found || !["ar","en","ru"].includes(operation.locale) || !isText(operation.value)) throw new Error("Invalid localized content update.");
    found.node.content ??= {};
    found.node.content[operation.locale] = operation.value;
  } else if (operation.type === "set-styles") {
    const found = findNode(next.nodes, operation.nodeId);
    if (!found || !BREAKPOINTS.includes(operation.breakpoint) || !isRecord(operation.styles)) throw new Error("Invalid responsive style update.");
    found.node.styles ??= {};
    found.node.styles[operation.breakpoint] = { ...found.node.styles[operation.breakpoint], ...clone(operation.styles) };
  } else throw new Error("Unsupported editor operation.");

  const errors = validatePageDocument(next);
  if (errors.length) {
    const error = new Error("Editor operation would create an invalid page document.");
    error.code = "EDITOR_VALIDATION_FAILED";
    error.issues = errors;
    throw error;
  }
  return { ...next, version: document.version + 1, updatedAt: new Date().toISOString(), updatedBy: actor };
}


export function createEditorHistory(document, limit = 50) {
  const issues = validatePageDocument(document);
  if (issues.length) throw new TypeError("Cannot create editor history from an invalid page document.");
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new RangeError("History limit must be between 1 and 200.");
  return { past: [], present: clone(document), future: [], limit };
}

export function commitEditorHistory(history, operation, actor) {
  if (!history || !history.present) throw new TypeError("A valid editor history is required.");
  const nextDocument = applyEditorOperation(history.present, operation, actor);
  return {
    past: [...history.past, history.present].slice(-history.limit),
    present: nextDocument,
    future: [],
    limit: history.limit
  };
}

function assertEditorHistory(history, actor) {
  if (!history || typeof history !== "object" || !Array.isArray(history.past) ||
      !Array.isArray(history.future) || !Number.isInteger(history.limit) ||
      history.limit < 1 || history.limit > 200 ||
      history.past.length > history.limit || history.future.length > history.limit) {
    throw new TypeError("A valid bounded editor history is required.");
  }
  if (!isText(actor, 120) || !actor.trim()) throw new TypeError("An authenticated editor actor is required.");
  const snapshots = [...history.past, history.present, ...history.future];
  if (!history.present || snapshots.some((snapshot) =>
    !snapshot || validatePageDocument(snapshot).length > 0 || snapshot.id !== history.present.id
  )) {
    throw new TypeError("Editor history contains an invalid or mismatched page snapshot.");
  }
  return history;
}

export function undoEditorHistory(history, actor) {
  assertEditorHistory(history, actor);
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  const restored = { ...clone(previous), version: history.present.version + 1, updatedAt: new Date().toISOString(), updatedBy: actor };
  return {
    past: history.past.slice(0, -1),
    present: restored,
    future: [history.present, ...history.future].slice(0, history.limit),
    limit: history.limit
  };
}

export function redoEditorHistory(history, actor) {
  assertEditorHistory(history, actor);
  if (history.future.length === 0) return history;
  const [next, ...remaining] = history.future;
  const restored = { ...clone(next), version: history.present.version + 1, updatedAt: new Date().toISOString(), updatedBy: actor };
  return {
    past: [...history.past, history.present].slice(-history.limit),
    present: restored,
    future: remaining,
    limit: history.limit
  };
}

export const visualEditorConstants = Object.freeze({ NODE_TYPES, BREAKPOINTS, MAX_NODES, MAX_DEPTH });
