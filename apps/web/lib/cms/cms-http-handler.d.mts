import type { CmsContentService } from "./content-service";
export interface CmsHttpRequestAdapters {
  service: CmsContentService;
  /** Establishes a request-scoped principal before verification and service calls. */
  withPrincipal(request: Request, callback: () => Promise<Response>): Promise<Response>;
  /** Must return true only inside the verified request scope. */
  verifyRequest(request: Request): boolean | Promise<boolean>;
  /** Must apply a bounded per-principal request limit. */
  rateLimit(request: Request): boolean | Promise<boolean>;
}
export function createCmsHttpHandler(adapters: CmsHttpRequestAdapters): (request: Request) => Promise<Response>;
