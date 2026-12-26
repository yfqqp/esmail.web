/**
 * Prevent remote CMS navigation from silently discarding an in-progress draft.
 * The confirmation callback is injected so the policy can be tested without a browser.
 */
export function canNavigateAwayFromCmsDraft({ dirty, confirmDiscard } = {}) {
  if (typeof dirty !== "boolean") throw new TypeError("Draft dirty state must be explicit.");
  if (!dirty) return true;
  return typeof confirmDiscard === "function" && confirmDiscard() === true;
}
