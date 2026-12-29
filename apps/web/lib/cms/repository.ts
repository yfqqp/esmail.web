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

export interface CmsContentVersion {
  id: string;
  resourceId: string;
  version: number;
  snapshot: CmsContentDocument;
  createdAt: string;
  createdBy: string;
}

export interface CmsWriteContext {
  actorId: string;
  requestId: string;
  expectedVersion: number | null;
}

export interface CmsRepository {
  list(query: CmsListQuery): Promise<CmsPage<CmsContentDocument>>;
  getById(id: string): Promise<CmsContentDocument | null>;
  /** Persist a complete editorial order for one collection without changing document versions. */
  reorder(type: "project" | "article", ids: string[], context: CmsWriteContext): Promise<{ type: "project" | "article"; ids: string[] }>;
  getPublishedBySlug(type: CmsContentDocument["type"], slug: string, locale: CmsLocale): Promise<CmsContentDocument | null>;
  create(document: Omit<CmsContentDocument, "version" | "updatedAt" | "updatedBy">, context: CmsWriteContext): Promise<CmsContentDocument>;
  createWithAudit(
    document: Omit<CmsContentDocument, "version" | "updatedAt" | "updatedBy">,
    context: CmsWriteContext,
    audit: CmsAuditDraft
  ): Promise<CmsContentDocument>;
  /** Implement in one transaction; enforce unique IDs/slugs and idempotent request IDs. */
  createManyWithAudit(
    documents: Array<Omit<CmsContentDocument, "version" | "updatedAt" | "updatedBy">>,
    context: CmsWriteContext,
    audits: CmsAuditDraft[]
  ): Promise<CmsContentDocument[]>;
  update(id: string, patch: Partial<Pick<CmsContentDocument, "slug" | "translations" | "coverImage" | "tags" | "status" | "publishedAt" | "publishedBy">>, context: CmsWriteContext): Promise<CmsContentDocument>;
  updateWithAudit(
    id: string,
    patch: Partial<Pick<CmsContentDocument, "slug" | "translations" | "coverImage" | "tags" | "status" | "publishedAt" | "publishedBy">>,
    context: CmsWriteContext,
    audit: CmsAuditDraft
  ): Promise<CmsContentDocument>;
  getAuditTrail(resourceId: string, limit?: number): Promise<CmsAuditEvent[]>;
  listVersions(resourceId: string, limit?: number): Promise<CmsContentVersion[]>;
  getVersion(resourceId: string, version: number): Promise<CmsContentVersion | null>;
}

export { CmsConflictError, CmsPermissionError } from "./repository-errors.mjs";
