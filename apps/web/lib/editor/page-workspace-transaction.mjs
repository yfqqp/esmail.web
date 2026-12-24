import { pageDraftStorageKey, pageWorkspaceConstants } from "./page-workspace.mjs";
import { pageRevisionHistoryConstants } from "./page-revision-history.mjs";

/** Run synchronous local workspace writes as one rollback-protected transaction. */
export function createPageWorkspaceTransaction(storage, slugs, operation) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function" || typeof storage.removeItem !== "function") {
    throw new TypeError("A browser-compatible storage adapter is required.");
  }
  if (!Array.isArray(slugs) || slugs.length < 1 || slugs.length > 50 || new Set(slugs).size !== slugs.length) {
    throw new TypeError("A transaction requires 1 to 50 unique page slugs.");
  }
  if (typeof operation !== "function") throw new TypeError("A synchronous transaction operation is required.");
  const keys = [pageWorkspaceConstants.STORAGE_KEY];
  for (const slug of slugs) keys.push(pageDraftStorageKey(slug), pageRevisionHistoryConstants.KEY_PREFIX + slug);
  const snapshot = new Map(keys.map((key) => [key, storage.getItem(key)]));
  try {
    const result = operation();
    if (result && typeof result.then === "function") throw new TypeError("Workspace transactions must be synchronous.");
    return result;
  } catch (error) {
    for (const [key, value] of snapshot) {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch {
        // Preserve the original operation error; rollback is best-effort if storage is unavailable.
      }
    }
    throw error;
  }
}
