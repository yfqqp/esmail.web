import { AsyncLocalStorage } from "node:async_hooks";

const PRINCIPAL_ROLES = new Set(["owner", "admin", "editor", "translator", "viewer"]);
function validPrincipal(principal) {
  return Boolean(principal && principal.authenticated === true &&
    typeof principal.id === "string" && principal.id.trim().length > 0 &&
    Array.isArray(principal.roles) && principal.roles.length > 0 &&
    principal.roles.every(role => PRINCIPAL_ROLES.has(role)) &&
    (principal.assuranceLevel === "aal1" || principal.assuranceLevel === "aal2"));
}

function normalizeOrigins(origins) {
  if (!Array.isArray(origins) || origins.length === 0) throw new TypeError("At least one trusted CMS origin is required.");
  return new Set(origins.map(value => {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) throw new TypeError("CMS origins must be bare HTTP(S) origins.");
    if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
      throw new TypeError("Non-local CMS origins must use HTTPS.");
    }
    return url.origin;
  }));
}

/**
 * Request-scoped security adapter for CmsContentService.
 * Session resolution, CSRF verification and rate limiting remain host-owned.
 */
export function createCmsRequestSecurity({ resolveSession, verifyCsrf, consumeRateLimit, allowedOrigins }) {
  if (typeof resolveSession !== "function" || typeof verifyCsrf !== "function" ||
      typeof consumeRateLimit !== "function") {
    throw new TypeError("Session, CSRF and rate-limit adapters are required.");
  }
  const origins = normalizeOrigins(allowedOrigins);
  const requestContext = new AsyncLocalStorage();

  async function withPrincipal(request, callback) {
    if (!(request instanceof Request) || typeof callback !== "function") {
      throw new TypeError("A Request and callback are required.");
    }
    let principal = null;
    try {
      const url = new URL(request.url);
      const origin = request.headers.get("origin");
      const fetchSite = request.headers.get("sec-fetch-site");
      const safeMethod = ["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
      const originValid = origin === null
        ? safeMethod && fetchSite !== "cross-site"
        : origins.has(origin) && origin === url.origin && fetchSite !== "cross-site";
      if (originValid) {
        const session = await resolveSession(request);
        const candidate = session?.principal ?? session;
        if (validPrincipal(candidate)) {
          const contentType = (request.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
          const csrfValid = safeMethod ||
            (contentType === "application/json" && await verifyCsrf(request, candidate) === true);
          if (csrfValid) principal = Object.freeze({
            id: candidate.id,
            roles: Object.freeze([...candidate.roles]),
            authenticated: true,
            assuranceLevel: candidate.assuranceLevel
          });
        }
      }
    } catch {
      principal = null;
    }
    return requestContext.run(principal, callback);
  }

  return Object.freeze({
    withPrincipal,
    async verifyRequest() {
      const principal = requestContext.getStore();
      return validPrincipal(principal);
    },
    async rateLimit(request) {
      const principal = requestContext.getStore();
      if (!validPrincipal(principal)) return false;
      try {
        return await consumeRateLimit({ request, principal }) === true;
      } catch {
        return false;
      }
    },
    authorizer: Object.freeze({
      async resolvePrincipal() {
        const principal = requestContext.getStore();
        return validPrincipal(principal) ? principal : null;
      }
    })
  });
}
