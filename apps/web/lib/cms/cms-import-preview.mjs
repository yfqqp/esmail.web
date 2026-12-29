import { validateContentDocument } from "./content-schema.mjs";
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_RECORDS = 50;
const trustedPreviews = new WeakSet();
function freezeTree(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freezeTree(child);
  return Object.freeze(value);
}
const clean = (value) => typeof value === "string" ? value.normalize("NFC").trim() : "";
const isSlug = (value) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 120;
const key = (doc) => doc.type + ":" + clean(doc.slug).toLocaleLowerCase("en");
const hasCompleteLocale = (translations) => ["ar", "en", "ru"].some(locale => {
  const entry = translations?.[locale];
  return entry && ["title", "summary", "body"].every(field => typeof entry[field] === "string" && entry[field].trim().length > 0);
});
const incompleteLocaleIssues = (translations) => ["ar", "en", "ru"].flatMap(locale => {
  const entry = translations?.[locale];
  if (!entry) return [];
  return ["title", "summary", "body"].filter(field => typeof entry[field] !== "string" || !entry[field].trim()).map(field => ({ path: locale + "." + field, code: "required", message: field + " is required." }));
});
const hasValidPresentLocales = (translations) => incompleteLocaleIssues(translations).length === 0;
function safeDraft(raw) {
  const { version: _version, updatedAt: _updatedAt, updatedBy: _updatedBy, publishedAt: _publishedAt, publishedBy: _publishedBy, ...document } = raw;
  return { ...document, status: "draft", publishedAt: undefined, publishedBy: undefined };
}
function assertExistingDocuments(documents) {
  if (!Array.isArray(documents)) throw new TypeError("Existing CMS documents must be an array.");
  const ids = new Set(), slugs = new Set();
  for (const document of documents) {
    if (!document || typeof document !== "object" || Array.isArray(document) ||
        typeof document.id !== "string" || !document.id.trim() ||
        !isSlug(document.slug) || typeof document.type !== "string" ||
        !["page", "project", "experience", "achievement", "article"].includes(document.type)) {
      throw new TypeError("Existing CMS content contains a malformed document identity.");
    }
    const identity = key(document);
    if (ids.has(document.id) || slugs.has(identity)) {
      throw new Error("Existing CMS content contains duplicate IDs or type/slug identities; resolve the data conflict before importing.");
    }
    ids.add(document.id);
    slugs.add(identity);
  }
  return documents;
}
function identityIssue(document, existing, accepted) {
  if (existing.some(item => item.id === document.id) || accepted.some(item => item.id === document.id)) return "duplicate_id";
  if (existing.some(item => key(item) === key(document)) || accepted.some(item => key(item) === key(document))) return "duplicate_slug";
  return null;
}
function serializeBoundedJson(value, label) {
  let serialized;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new TypeError(label + " must be valid JSON data.");
  }
  if (typeof serialized !== "string") throw new TypeError(label + " must be valid JSON data.");
  if (new TextEncoder().encode(serialized).byteLength > MAX_BYTES) {
    throw new RangeError(label + " cannot exceed 2 MB.");
  }
  return serialized;
}

export function prepareCmsContentImport(input, existingDocuments = []) {
  assertExistingDocuments(existingDocuments);
  let parsed;
  if (typeof input === "string") {
    if (new TextEncoder().encode(input).byteLength > MAX_BYTES) throw new RangeError("CMS content import cannot exceed 2 MB.");
    try { parsed = JSON.parse(input); } catch { throw new TypeError("CMS content import must contain valid JSON."); }
  } else if (input === null || typeof input !== "object") {
    throw new TypeError("CMS content import must be a JSON array or versioned object.");
  } else {
    // Normalize object input through JSON so direct callers cannot bypass the
    // same byte ceiling or smuggle cyclic, BigInt, or prototype-bearing values.
    parsed = JSON.parse(serializeBoundedJson(input, "CMS content import"));
  }
  const records = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && parsed.schemaVersion === 1 && Array.isArray(parsed.documents) ? parsed.documents : null;
  if (!records) throw new TypeError("Expected an array or an object with schemaVersion 1 and a documents array.");
  if (!records.length || records.length > MAX_RECORDS) throw new RangeError("CMS content import must contain between 1 and 50 records.");
  const rows = [], accepted = [];
  records.forEach((raw, index) => {
    const issues = [];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      rows.push({ index, document: null, issues: [{ path: "", code: "invalid_record", message: "Record must be an object." }], conflict: null, ready: false });
      return;
    }
    const candidate = safeDraft(raw);
    const validation = validateContentDocument({ ...candidate, version: 1, updatedAt: "2026-01-01T00:00:00.000Z", updatedBy: "import-preview" }, { requireAllLocales: false });
    issues.push(...validation);
    if (!hasCompleteLocale(candidate.translations)) issues.push({ path: "translations", code: "missing_translation", message: "At least one complete supported-language translation is required." });
    issues.push(...incompleteLocaleIssues(candidate.translations));
    const conflict = identityIssue(candidate, existingDocuments, accepted);
    if (conflict) issues.push({ path: conflict === "duplicate_id" ? "id" : "slug", code: conflict, message: conflict === "duplicate_id" ? "An item with this ID already exists." : "An item with this content type and slug already exists." });
    const ready = issues.length === 0;
    if (ready) accepted.push(candidate);
    rows.push({ index, document: candidate, issues, conflict, ready });
  });
  const preview = { schemaVersion: 1, rows, counts: { total: rows.length, ready: rows.filter(row => row.ready).length, invalid: rows.filter(row => !row.ready && !row.conflict).length, conflicts: rows.filter(row => Boolean(row.conflict)).length } };
  freezeTree(preview);
  trustedPreviews.add(preview);
  return preview;
}
export function applyCmsContentImport(preview, existingDocuments, selectedIndexes = null) {
  if (!preview || typeof preview !== "object" || !trustedPreviews.has(preview) || preview.schemaVersion !== 1 || !Array.isArray(preview.rows)) throw new TypeError("A valid, unmodified CMS import preview is required.");
  assertExistingDocuments(existingDocuments);
  if (selectedIndexes !== null && !Array.isArray(selectedIndexes)) throw new TypeError("Selected import indexes must be an array.");
  if (selectedIndexes !== null && new Set(selectedIndexes).size !== selectedIndexes.length) throw new TypeError("Selected import indexes must not contain duplicates.");
  const rowIndexes = preview.rows.map(row => row.index);
  if (rowIndexes.some((index, position) => !Number.isSafeInteger(index) || index !== position) || new Set(rowIndexes).size !== rowIndexes.length) {
    throw new TypeError("The CMS import preview contains invalid or duplicate row indexes.");
  }
  const selected = selectedIndexes === null ? new Set(preview.rows.filter(row => row.ready).map(row => row.index)) : new Set(selectedIndexes);
  const availableIndexes = new Set(rowIndexes);
  for (const index of selected) {
    if (!Number.isInteger(index) || !availableIndexes.has(index)) throw new TypeError("Only valid, conflict-free records can be imported.");
  }
  const additions = [], seenIds = new Set(existingDocuments.map(item => item.id)), seenSlugs = new Set(existingDocuments.map(key));
  for (const row of preview.rows) {
    if (!selected.has(row.index)) continue;
    if (!row.ready || !row.document) throw new TypeError("Only valid, conflict-free records can be imported.");
    const doc = safeDraft(row.document), slug = key(doc);
    if (seenIds.has(doc.id) || seenSlugs.has(slug)) throw new Error("The import preview is stale; an ID or slug now exists. Review the file again.");
    const issues = validateContentDocument({ ...doc, version: 1, updatedAt: "2026-01-01T00:00:00.000Z", updatedBy: "import-preview" }, { requireAllLocales: false });
    if (issues.length || !hasCompleteLocale(doc.translations) || !hasValidPresentLocales(doc.translations)) throw new TypeError("A selected import record is no longer valid.");
    seenIds.add(doc.id); seenSlugs.add(slug); additions.push(doc);
  }
  if (!additions.length) throw new RangeError("Select at least one valid record to import.");
  return additions;
}

export function serializeCmsContentExport(documents) {
  if (!Array.isArray(documents) || !documents.length || documents.length > MAX_RECORDS) throw new RangeError("CMS content export must contain between 1 and 50 records.");
  const ids = new Set(), slugs = new Set();
  for (const document of documents) {
    if (!document || typeof document !== "object" || Array.isArray(document) || typeof document.id !== "string" || !document.id.trim() || !isSlug(document.slug) || typeof document.type !== "string") throw new TypeError("Cannot export a document with an invalid identity.");
    const identity = key(document);
    if (ids.has(document.id) || slugs.has(identity)) throw new TypeError("Cannot export duplicate content IDs or type/slug identities.");
    ids.add(document.id); slugs.add(identity);
  }
  const exported = documents.map(document => {
    const { version: _version, updatedAt: _updatedAt, updatedBy: _updatedBy, publishedAt: _publishedAt, publishedBy: _publishedBy, ...content } = document;
    const issues = validateContentDocument({ ...content, status: "draft", version: 1, updatedAt: "2026-01-01T00:00:00.000Z", updatedBy: "export-validation" }, { requireAllLocales: false });
    if (issues.length || !hasCompleteLocale(content.translations) || !hasValidPresentLocales(content.translations)) throw new TypeError("Cannot export invalid CMS content: " + (issues[0]?.path ?? "translations"));
    return content;
  });
  const serialized = JSON.stringify({ schemaVersion: 1, documents: exported }, null, 2);
  if (new TextEncoder().encode(serialized).byteLength > MAX_BYTES) {
    throw new RangeError("CMS content export cannot exceed 2 MB; export fewer or smaller records.");
  }
  return serialized;
}
