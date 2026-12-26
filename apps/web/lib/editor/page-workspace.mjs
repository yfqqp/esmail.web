const STORAGE_KEY = "qamariya:visual-editor:workspace:v1";
const SCHEMA_VERSION = 1;
const MAX_PAGES = 50;
const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function assertStorage(storage) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function" || typeof storage.removeItem !== "function") throw new TypeError("A browser-compatible storage adapter is required.");
}
function normalizeSlugs(slugs) {
  if (!Array.isArray(slugs) || slugs.length < 1 || slugs.length > MAX_PAGES) throw new RangeError("A workspace must contain between 1 and 50 pages.");
  const normalized = [], seen = new Set();
  for (const slug of slugs) {
    if (typeof slug !== "string" || slug.length > 60 || !SAFE_SLUG.test(slug)) throw new TypeError("Page slugs must be lowercase URL-safe identifiers.");
    if (seen.has(slug)) throw new TypeError("A workspace cannot contain duplicate page slugs.");
    seen.add(slug); normalized.push(slug);
  }
  return normalized;
}
function normalizeWorkspace(workspace) {
  if (!workspace || typeof workspace !== "object" || Array.isArray(workspace)) throw new TypeError("A valid page workspace is required.");
  const slugs = normalizeSlugs(workspace.slugs);
  if (typeof workspace.activeSlug !== "string" || !slugs.includes(workspace.activeSlug)) throw new TypeError("The active page must belong to the workspace.");
  return { schemaVersion: SCHEMA_VERSION, slugs, activeSlug: workspace.activeSlug };
}
export function pageDraftStorageKey(slug) {
  if (typeof slug !== "string" || slug.length > 60 || !SAFE_SLUG.test(slug)) throw new TypeError("A valid page slug is required.");
  return `qamariya:visual-editor:${slug}:v1`;
}
export function readPageWorkspace(storage) {
  assertStorage(storage);
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  if (typeof raw !== "string" || raw.length > 16_384) throw new RangeError("The page workspace index is invalid or too large.");
  let value;
  try { value = JSON.parse(raw); } catch { throw new SyntaxError("The page workspace index is not valid JSON."); }
  if (!value || typeof value !== "object" || Array.isArray(value) || value.schemaVersion !== SCHEMA_VERSION) throw new TypeError("The page workspace index uses an unsupported format.");
  return normalizeWorkspace(value);
}
export function writePageWorkspace(storage, workspace) {
  assertStorage(storage);
  const value = normalizeWorkspace(workspace);
  storage.setItem(STORAGE_KEY, JSON.stringify(value));
  return value;
}
export function addPageToWorkspace(workspace, slug) {
  const current = normalizeWorkspace(workspace);
  if (typeof slug !== "string" || slug.length > 60 || !SAFE_SLUG.test(slug)) throw new TypeError("Page slugs must be lowercase URL-safe identifiers.");
  if (current.slugs.includes(slug)) throw new Error("A page with this slug already exists.");
  return { schemaVersion: SCHEMA_VERSION, slugs: normalizeSlugs([...current.slugs, slug]), activeSlug: slug };
}
export function renamePageInWorkspace(workspace, fromSlug, toSlug) {
  const current = normalizeWorkspace(workspace);
  if (!current.slugs.includes(fromSlug)) throw new Error("The selected page does not exist in this workspace.");
  if (typeof toSlug !== "string" || toSlug.length > 60 || !SAFE_SLUG.test(toSlug)) throw new TypeError("Page slugs must be lowercase URL-safe identifiers.");
  if (fromSlug !== toSlug && current.slugs.includes(toSlug)) throw new Error("A page with this slug already exists.");
  if (fromSlug === toSlug) return current;
  const slugs = current.slugs.map((slug) => slug === fromSlug ? toSlug : slug);
  return { schemaVersion: SCHEMA_VERSION, slugs, activeSlug: current.activeSlug === fromSlug ? toSlug : current.activeSlug };
}
export function removePageFromWorkspace(workspace, slug) {
  const current = normalizeWorkspace(workspace);
  if (!current.slugs.includes(slug)) throw new Error("The selected page does not exist in this workspace.");
  if (current.slugs.length === 1) throw new Error("A workspace must retain at least one page.");
  const slugs = current.slugs.filter((entry) => entry !== slug);
  return { schemaVersion: SCHEMA_VERSION, slugs, activeSlug: current.activeSlug === slug ? slugs[0] : current.activeSlug };
}
export const pageWorkspaceConstants = Object.freeze({ STORAGE_KEY, SCHEMA_VERSION, MAX_PAGES });
