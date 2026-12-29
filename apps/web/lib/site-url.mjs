const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function normalizeSiteUrl(value) {
  if (typeof value !== "string" || value.trim() !== value || value.length === 0) {
    throw new TypeError("Site URL must be a non-empty, trimmed string.");
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new TypeError("Site URL must be an absolute URL.");
  }

  if (parsed.username || parsed.password) {
    throw new TypeError("Site URL must not contain credentials.");
  }
  if (parsed.search || parsed.hash) {
    throw new TypeError("Site URL must not contain a query string or fragment.");
  }
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && LOCAL_HOSTS.has(parsed.hostname))) {
    throw new TypeError("Site URL must use HTTPS outside localhost.");
  }

  const pathname = parsed.pathname.replace(/\/+$/, "");
  return parsed.origin + pathname;
}
