import type { CmsPrincipal } from "./permissions.mjs";

export interface CmsRequestSecurityOptions {
  resolveSession(request: Request): Promise<CmsPrincipal | { principal: CmsPrincipal } | null>;
  verifyCsrf(request: Request, principal: CmsPrincipal): Promise<boolean> | boolean;
  consumeRateLimit(input: { request: Request; principal: CmsPrincipal }): Promise<boolean> | boolean;
  allowedOrigins: string[];
}
export interface CmsRequestSecurity {
  withPrincipal<T>(request: Request, callback: () => Promise<T>): Promise<T>;
  verifyRequest(): Promise<boolean>;
  rateLimit(request: Request): Promise<boolean>;
  authorizer: { resolvePrincipal(): Promise<CmsPrincipal | null> };
}
export function createCmsRequestSecurity(options: CmsRequestSecurityOptions): CmsRequestSecurity;
