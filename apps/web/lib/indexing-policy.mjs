/**
 * Keep preview and development environments out of search indexes while
 * allowing the production GitHub Pages build, where VERCEL_ENV is absent.
 */
export function isIndexingAllowed({
  nodeEnv = process.env.NODE_ENV,
  vercelEnv = process.env.VERCEL_ENV,
  override = process.env.QAMARIYA_INDEXING_ENABLED
} = {}) {
  if (vercelEnv && vercelEnv !== "production") return false;
  if (override === "false") return false;
  if (override === "true") return true;
  return nodeEnv === "production";
}
