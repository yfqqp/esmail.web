import type { CmsContentDocument, CmsLocale, CmsStatus } from "./content-schema";

export interface CmsListQuery {
  type?: CmsContentDocument["type"];
  status?: CmsStatus;
  locale?: CmsLocale;
  search?: string;
  limit?: number;
  cursor?: string;
}

export interface CmsPage<T> {
  items: T[];
  nextCursor: string | null;
  total: number;
}

export interface CmsAuditEvent {
  id: string;
  actorId: string;
  action: "created" | "updated" | "submitted_for_review" | "published" | "archived" | "restored";
  resourceType: "content";
  resourceId: string;
  previousVersion: number | null;
  nextVersion: number;
  occurredAt: string;
  requestId: string;
  metadata?: Readonly<Record<string, string | number | boolean>>;
}

export type CmsAuditDraft = Omit<CmsAuditEvent, "id" | "occurredAt">;

export interface CmsWriteContext {
  actorId: string;
  requestId: string;
  expectedVersion: number | null;
}

export interface CmsRepository {
  list(query: CmsListQuery): Promise<CmsPage<CmsContentDocument>>;
  getById(id: string): Promise<CmsContentDocument | null>;
  getPublishedBySlug(type: CmsContentDocument["type"], slug: string, locale: CmsLocale): Promise<CmsContentDocument | null>;
  create(document: Omit<CmsContentDocument, "version" | "updatedAt" | "updatedBy">, context: CmsWriteContext): Promise<CmsContentDocument>;
  update(id: string, patch: Partial<Pick<CmsContentDocument, "slug" | "translations" | "coverImage" | "tags" | "status" | "publishedAt" | "publishedBy">>, context: CmsWriteContext): Promise<CmsContentDocument>;
  updateWithAudit(
    id: string,
    patch: Partial<Pick<CmsContentDocument, "slug" | "translations" | "coverImage" | "tags" | "status" | "publishedAt" | "publishedBy">>,
    context: CmsWriteContext,
    audit: CmsAuditDraft
  ): Promise<CmsContentDocument>;
  getAuditTrail(resourceId: string, limit?: number): Promise<CmsAuditEvent[]>;
}

export class CmsConflictError extends Error {
  readonly code = "CMS_VERSION_CONFLICT";
  constructor(readonly expectedVersion: number, readonly actualVersion: number) {
    super(`Content changed since it was opened (expected v${expectedVersion}, found v${actualVersion}).`);
    this.name = "CmsConflictError";
  }
}

export class CmsPermissionError extends Error {
  readonly code = "CMS_PERMISSION_DENIED";
  constructor(message = "You do not have permission to perform this content action.") {
    super(message);
    this.name = "CmsPermissionError";
  }
}
