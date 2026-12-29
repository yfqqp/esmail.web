const RUNTIME_KEY = Symbol.for("qamariya.ai.runtime.resolver");

function store() {
  if (!Object.hasOwn(globalThis, RUNTIME_KEY)) {
    Object.defineProperty(globalThis, RUNTIME_KEY, {
      configurable: false, enumerable: false, writable: false, value: { resolver: null }
    });
  }
  return globalThis[RUNTIME_KEY];
}

/** Register a trusted request-scoped resolver during server bootstrap. */
export function configureAiRuntimeResolver(resolver) {
  if (typeof resolver !== "function") throw new TypeError("A trusted AI runtime resolver is required.");
  const state = store();
  if (state.resolver && state.resolver !== resolver) throw new Error("AI runtime resolver has already been configured.");
  state.resolver = resolver;
}
export function getAiRuntimeResolver() { return store().resolver; }

function unavailable() {
  return new Response(JSON.stringify({ error: { code: "AI_RUNTIME_UNAVAILABLE", message: "AI generation is not configured on this server." } }), {
    status: 503,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, max-age=0", "retry-after": "30", "x-content-type-options": "nosniff" }
  });
}

/** Fail-closed Next.js adapter; resolves a trusted handler for every request. */
export function createConfiguredAiRouteAdapter() {
  return Object.freeze({
    async POST(request) {
      if (!(request instanceof Request)) throw new TypeError("A Web Request is required.");
      if (request.method.toUpperCase() !== "POST") {
        return new Response(JSON.stringify({ error: { code: "AI_METHOD_NOT_ALLOWED", message: "Only POST is supported." } }), {
          status: 405,
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, max-age=0", allow: "POST", "x-content-type-options": "nosniff" }
        });
      }
      try {
        const resolver = getAiRuntimeResolver();
        const handler = resolver ? await resolver(request) : null;
        if (!handler || typeof handler.POST !== "function") return unavailable();
        const response = await handler.POST(request);
        return response instanceof Response ? response : unavailable();
      } catch {
        return unavailable();
      }
    }
  });
}
