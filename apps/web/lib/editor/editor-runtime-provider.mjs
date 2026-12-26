import { createEditorHttpHandler } from "./editor-http-handler.mjs";
import { EditorPostgresRepository } from "./editor-postgres-repository.mjs";

const KEY = Symbol.for("qamariya.editor.runtime");

function state() {
  if (!Object.hasOwn(globalThis, KEY)) {
    Object.defineProperty(globalThis, KEY, {
      configurable: false,
      enumerable: false,
      writable: false,
      value: { resolver: null }
    });
  }
  return globalThis[KEY];
}

export function configureEditorRuntimeResolver(resolver) {
  if (typeof resolver !== "function") {
    throw new TypeError("A trusted editor runtime resolver is required.");
  }
  const current = state();
  if (current.resolver && current.resolver !== resolver) {
    throw new Error("Editor runtime resolver has already been configured.");
  }
  current.resolver = resolver;
}

export function getEditorRuntimeResolver() {
  return state().resolver;
}

function unavailable() {
  return new Response(JSON.stringify({
    error: {
      code: "EDITOR_RUNTIME_UNAVAILABLE",
      message: "Editor service is not configured on this server."
    }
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

function methodNotAllowed() {
  return new Response(JSON.stringify({
    error: {
      code: "EDITOR_METHOD_NOT_ALLOWED",
      message: "Only GET, POST and PUT are supported."
    }
  }), {
    status: 405,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      allow: "GET, POST, PUT",
      "x-content-type-options": "nosniff"
    }
  });
}

/** Mounted Next.js route adapter. It never creates a pool or a fallback repository. */
export function createConfiguredEditorRouteAdapter() {
  async function dispatch(request, expectedMethod) {
    if (!(request instanceof Request)) {
      return unavailable();
    }
    if (request.method.toUpperCase() !== expectedMethod) {
      return methodNotAllowed();
    }
    try {
      const resolver = getEditorRuntimeResolver();
      const handler = resolver ? await resolver(request) : null;
      if (typeof handler !== "function") return unavailable();
      const response = await handler(request);
      return response instanceof Response ? response : unavailable();
    } catch {
      return unavailable();
    }
  }

  return Object.freeze({
    GET: request => dispatch(request, "GET"),
    POST: request => dispatch(request, "POST"),
    PUT: request => dispatch(request, "PUT")
  });
}

export async function createEditorRuntimeHandler({ pool, security }) {
  if (!pool || !security) {
    throw new TypeError("Pool and security adapters are required.");
  }
  return createEditorHttpHandler({
    repository: new EditorPostgresRepository(pool),
    security
  });
}
