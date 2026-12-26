import { pageDraftStorageKey, pageWorkspaceConstants } from "./page-workspace.mjs";
import { pageRevisionHistoryConstants } from "./page-revision-history.mjs";
const activeTransactions = new WeakSet();
/** Run synchronous local workspace writes as one rollback-protected transaction. */
export function createPageWorkspaceTransaction(storage, slugs, operation) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function" || typeof storage.removeItem !== "function") throw new TypeError("A browser-compatible storage adapter is required.");
  if (!Array.isArray(slugs) || slugs.length < 1 || slugs.length > pageWorkspaceConstants.MAX_PAGES || new Set(slugs).size !== slugs.length) throw new TypeError("A transaction requires 1 to 50 unique page slugs.");
  if (typeof operation !== "function") throw new TypeError("A synchronous transaction operation is required.");
  // Reject async callbacks before invoking them: their continuation could otherwise write after rollback.
  if (operation.constructor?.name === "AsyncFunction") throw new TypeError("Workspace transactions must be synchronous.");
  if (activeTransactions.has(storage)) throw new Error("Nested transactions on the same workspace storage are not supported.");
  const keys = [...new Set([pageWorkspaceConstants.STORAGE_KEY, ...slugs.flatMap((slug) => [pageDraftStorageKey(slug), pageRevisionHistoryConstants.KEY_PREFIX + slug])])];
  const snapshot = new Map(keys.map((key) => [key, storage.getItem(key)]));
  activeTransactions.add(storage);
  try {
    const result = operation();
    if (result && (typeof result === "object" || typeof result === "function") && typeof result.then === "function") throw new TypeError("Workspace transactions must be synchronous.");
    return result;
  } catch (error) {
    for (const [key, value] of snapshot) {
      try { if (value === null) storage.removeItem(key); else storage.setItem(key, value); }
      catch { /* Preserve the original operation error if storage is unavailable during rollback. */ }
    }
    throw error;
  } finally { activeTransactions.delete(storage); }
}
