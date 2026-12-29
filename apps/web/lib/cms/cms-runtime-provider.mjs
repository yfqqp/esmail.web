import { createCmsNextRouteAdapter } from "./cms-next-route-adapter.mjs";

const RUNTIME_KEY = Symbol.for("qamariya.cms.runtime.resolvers");

function runtimeStore() {
  if (!Object.hasOwn(globalThis, RUNTIME_KEY)) {
    Object.defineProperty(globalThis, RUNTIME_KEY, {
      configurable: false,
      enumerable: false,
      writable: false,
      value: { resolvers: null }
    });
  }
  return globalThis[RUNTIME_KEY];
}

/**
 * Install trusted server-side runtime resolvers once during server bootstrap.
 * Resolvers receive each incoming Request and must return request-scoped handlers.
 * No database, credentials, or in-memory fallback is created by this module.
 */
export function configureCmsRuntimeResolvers(resolvers) {
  if (!resolvers || typeof resolvers.getAdminHandler !== "function" ||
      typeof resolvers.getPublicHandler !== "function") {
    throw new TypeError("Both request-scoped CMS runtime resolvers are required.");
  }
  const store = runtimeStore();
  if (store.resolvers && store.resolvers !== resolvers) {
    throw new Error("CMS runtime resolvers have already been configured.");
  }
  store.resolvers = Object.freeze({
    getAdminHandler: resolvers.getAdminHandler,
    getPublicHandler: resolvers.getPublicHandler
  });
}

export function getCmsRuntimeResolvers() {
  return runtimeStore().resolvers;
}

/** Routes remain mounted but return a generic 503 until trusted adapters are installed. */
export function createConfiguredCmsRouteAdapter() {
  return createCmsNextRouteAdapter({
    getAdminHandler: request => {
      const resolvers = getCmsRuntimeResolvers();
      return resolvers ? resolvers.getAdminHandler(request) : null;
    },
    getPublicHandler: request => {
      const resolvers = getCmsRuntimeResolvers();
      return resolvers ? resolvers.getPublicHandler(request) : null;
    }
  });
}
