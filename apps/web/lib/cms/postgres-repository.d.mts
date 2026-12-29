import type { CmsRepository } from "./repository";
export declare class PostgresCmsRepository implements CmsRepository {
  constructor(pool: { connect(): Promise<{ query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>; release(): void }> ; query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }> }, options?: { idFactory?: () => string; now?: () => Date });
  list(query: Parameters<CmsRepository["list"]>[0]): ReturnType<CmsRepository["list"]>;
  getById(id: string): ReturnType<CmsRepository["getById"]>;
  reorder(...args: Parameters<CmsRepository["reorder"]>): ReturnType<CmsRepository["reorder"]>;
  getPublishedBySlug(type: Parameters<CmsRepository["getPublishedBySlug"]>[0], slug: string, locale: Parameters<CmsRepository["getPublishedBySlug"]>[2]): ReturnType<CmsRepository["getPublishedBySlug"]>;
  create(...args: Parameters<CmsRepository["create"]>): ReturnType<CmsRepository["create"]>;
  createWithAudit(...args: Parameters<CmsRepository["createWithAudit"]>): ReturnType<CmsRepository["createWithAudit"]>;
  createManyWithAudit(...args: Parameters<CmsRepository["createManyWithAudit"]>): ReturnType<CmsRepository["createManyWithAudit"]>;
  update(...args: Parameters<CmsRepository["update"]>): ReturnType<CmsRepository["update"]>;
  updateWithAudit(...args: Parameters<CmsRepository["updateWithAudit"]>): ReturnType<CmsRepository["updateWithAudit"]>;
  getAuditTrail(...args: Parameters<CmsRepository["getAuditTrail"]>): ReturnType<CmsRepository["getAuditTrail"]>;
  listVersions(...args: Parameters<CmsRepository["listVersions"]>): ReturnType<CmsRepository["listVersions"]>;
  getVersion(...args: Parameters<CmsRepository["getVersion"]>): ReturnType<CmsRepository["getVersion"]>;
}
