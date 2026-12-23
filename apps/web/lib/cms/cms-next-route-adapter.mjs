const ADMIN_METHODS = new Set(["GET", "POST", "PATCH"]);
const PUBLIC_METHODS = new Set(["GET"]);

function unavailable() {
  return new Response(JSON.stringify({
    error: { code: "CMS_RUNTIME_UNAVAILABLE", message: "CMS services are not configured on this server." }
  }), {
    status: 503,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "retry-after": "30",
      "x-content-type-options": "nosniff"
    }
  });
}

/**
 * Adapt request-scoped CMS handlers to the Next.js Route Handler contract.
 *
 * Runtime factories are resolved for each request so deployments can provide
 * request-safe adapters without module-global user/session state. Missing or
 * failing runtime composition returns a generic 503; it never falls back to
 * local storage, preview fixtures, or an in-memory repository.
 */
export function createCmsNextRouteAdapter({ getAdminHandler, getPublicHandler }) {
  if (typeof getAdminHandler !== "function" || typeof getPublicHandler !== "function") {
    throw new TypeError("Admin and public CMS runtime resolvers are required.");
  }

  async function dispatch(kind, allowedMethods, request) {
    if (!(request instanceof Request)) throw new TypeError("A Web Request is required.");
    const method = request.method.toUpperCase();
    if (!allowedMethods.has(method)) {
      return new Response(JSON.stringify({
        error: { code: "CMS_METHOD_NOT_ALLOWED", message: "This CMS method is not supported." }
      }), {
        status: 405,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store, max-age=0",
          allow: [...allowedMethods].join(", "),
          "x-content-type-options": "nosniff"
        }
      });
    }

    try {
      const resolve = kind === "admin" ? getAdminHandler : getPublicHandler;
      const handler = await resolve(request);
      if (typeof handler !== "function") return unavailable();
      const response = await handler(request);
      if (!(response instanceof Response)) return unavailable();
      return response;
    } catch {
      return unavailable();
    }
  }

  return Object.freeze({
    admin: Object.freeze({
      GET: request => dispatch("admin", ADMIN_METHODS, request),
      POST: request => dispatch("admin", ADMIN_METHODS, request),
      PATCH: request => dispatch("admin", ADMIN_METHODS, request)
    }),
    public: Object.freeze({
      GET: request => dispatch("public", PUBLIC_METHODS, request)
    })
  });
}
