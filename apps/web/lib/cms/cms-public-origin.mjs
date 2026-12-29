const LOCAL_ORIGIN = "http://127.0.0.1:3000/";
function parseConfiguredOrigin(value) {
  if (typeof value !== "string" || !value.trim() || value !== value.trim()) throw new TypeError("CMS public origin must be a non-empty URL.");
  let url; try { url = new URL(value); } catch { throw new TypeError("CMS public origin must be an absolute URL."); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
      (url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname))) throw new TypeError("CMS public origin must be a secure origin without credentials or a path.");
  return url.origin + "/";
}
/** Resolve the same deployment origin for server-side public CMS reads. */
export function resolveCmsPublicOrigin({ configuredOrigin, vercelHost, nodeEnv } = {}) {
  if (configuredOrigin !== undefined && configuredOrigin !== "") return parseConfiguredOrigin(configuredOrigin);
  if (vercelHost !== undefined && vercelHost !== "") {
    if (typeof vercelHost !== "string" || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?$/i.test(vercelHost)) throw new TypeError("Vercel deployment hostname is invalid.");
    const url = new URL("https://" + vercelHost);
    if (url.hostname !== vercelHost.split(":")[0] || url.pathname !== "/" || url.search || url.hash) throw new TypeError("Vercel deployment hostname is invalid.");
    return url.origin + "/";
  }
  if (nodeEnv !== "production") return LOCAL_ORIGIN;
  throw new Error("CMS public origin is not configured for production.");
}
