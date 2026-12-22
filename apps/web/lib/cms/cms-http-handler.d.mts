import type { CmsContentService } from "./content-service";
export interface CmsHttpRequestAdapters {
  service: Pick<CmsContentService, "list" | "listVersions" | "getAuditTrail" | "createDraft" | "importDrafts" | "saveDraft">;
  /** Must verify an authenticated session plus same-origin/CSRF policy. Return true only when verified. */
  verifyRequest(request: Request): boolean | Promise<boolean>;
  /** Must apply a bounded per-principal request limit. Return true only when allowed. */
  rateLimit(request: Request): boolean | Promise<boolean>;
}
export function createCmsHttpHandler(adapters: CmsHttpRequestAdapters): (request: Request) => Promise<Response>;
