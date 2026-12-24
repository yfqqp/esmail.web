import { configureCmsRuntimeResolvers } from "./cms-runtime-provider.mjs";
import { createPostgresCmsHandler, createPostgresCmsPublicHandler } from "./postgres-runtime.ts";
export interface PostgresCmsBootstrapOptions {
  pool: Parameters<typeof createPostgresCmsHandler>[0]["pool"];
  security: Parameters<typeof createPostgresCmsHandler>[0]["security"];
  publicRateLimit: Parameters<typeof createPostgresCmsPublicHandler>[0]["publicRateLimit"];
}
/** Compose and register durable CMS handlers once during server bootstrap. */
export function configurePostgresCmsRuntime(options: PostgresCmsBootstrapOptions): void {
  if (!options || typeof options.publicRateLimit !== "function") {
    throw new TypeError("A separate public CMS rate-limit adapter is required.");
  }
  const adminHandler = createPostgresCmsHandler({ pool: options.pool, security: options.security });
  const publicHandler = createPostgresCmsPublicHandler({ pool: options.pool, publicRateLimit: options.publicRateLimit });
  configureCmsRuntimeResolvers({
    getAdminHandler: () => adminHandler,
    getPublicHandler: () => publicHandler
  });
}
