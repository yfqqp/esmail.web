import { CmsContentService } from "./content-service.ts";
import { createCmsHttpHandler } from "./cms-http-handler.mjs";
import { createCmsPublicHttpHandler } from "./cms-public-http-handler.mjs";
import { createCmsRequestSecurity, type CmsRequestSecurityOptions } from "./cms-request-security.mjs";
import { PostgresCmsRepository } from "./postgres-repository.mjs";

type PostgresPool = ConstructorParameters<typeof PostgresCmsRepository>[0];

export interface PostgresCmsRuntimeOptions {
  pool: PostgresPool;
  security: CmsRequestSecurityOptions;
}

/**
 * Compose the production CMS domain service, transactional PostgreSQL adapter,
 * and request-scoped session/CSRF/rate-limit boundary.
 *
 * The caller must supply a real PostgreSQL pool and trusted authentication
 * adapters. This factory intentionally does not read secrets, create a pool,
 * run migrations, or silently fall back to in-memory storage.
 */
export function createPostgresCmsHandler(options: PostgresCmsRuntimeOptions) {
  if (!options || !options.pool || !options.security) {
    throw new TypeError("A PostgreSQL pool and explicit CMS security adapters are required.");
  }
  const security = createCmsRequestSecurity(options.security);
  const repository = new PostgresCmsRepository(options.pool);
  const service = new CmsContentService(repository, security.authorizer);
  return createCmsHttpHandler({
    service,
    withPrincipal: security.withPrincipal,
    verifyRequest: () => security.verifyRequest(),
    rateLimit: security.rateLimit
  });
}

export interface PostgresCmsPublicRuntimeOptions {
  pool: PostgresPool;
  publicRateLimit: (request: Request) => Promise<boolean> | boolean;
}

/** Compose published-only reads over PostgreSQL with a separate anonymous-safe rate limiter. */
export function createPostgresCmsPublicHandler(options: PostgresCmsPublicRuntimeOptions) {
  if (!options || !options.pool || typeof options.publicRateLimit !== "function") {
    throw new TypeError("A PostgreSQL pool and explicit public rate-limit adapter are required.");
  }
  const repository = new PostgresCmsRepository(options.pool);
  const service = new CmsContentService(repository, { resolvePrincipal: async () => null });
  return createCmsPublicHttpHandler({ service, rateLimit: options.publicRateLimit });
}
