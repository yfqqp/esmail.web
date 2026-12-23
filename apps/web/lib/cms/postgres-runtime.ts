import { CmsContentService } from "./content-service";
import { createCmsHttpHandler } from "./cms-http-handler.mjs";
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
