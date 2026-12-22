import type { CmsContentService } from "./content-service";
export interface CmsHttpRequestAdapters {
  service: Pick<CmsContentService, "list" | "listVersions" | "getAuditTrail" | "createDraft" | "importDrafts" | "saveDraft">;
  /** Establishes a request-scoped principal before the handler invokes verification and service methods. */
  withPrincipal?(request: Request, callback: () => Promise<Response>): Promise<Response>;
  /** Must return true only inside the verified request scope. */
  verifyRequest(request: Request): boolean | Promise<boolean>;
  /** Must apply a bounded per-principal request limit. Return true only when allowed. */
  rateLimit(request: Request): boolean | Promise<boolean>;
}
export function createCmsHttpHandler(adapters: CmsHttpRequestAdapters): (request: Request) => Promise<Response>;
