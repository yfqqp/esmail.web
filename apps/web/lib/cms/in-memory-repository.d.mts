import type { CmsContentDocument, CmsLocale } from "./content-schema";
import type { CmsRepository } from "./repository";
/** Process-local adapter for previews/tests only. Not suitable for production persistence. */
export declare class InMemoryCmsRepository implements CmsRepository {
 constructor(options?: { documents?: CmsContentDocument[]; now?: () => string; idFactory?: () => string; beforeCommit?: (context: Readonly<Record<string, unknown>>) => void });
 list(query: Parameters<CmsRepository["list"]>[0]): ReturnType<CmsRepository["list"]>;
 getById(id:string): ReturnType<CmsRepository["getById"]>;
 reorder(...args: Parameters<CmsRepository["reorder"]>): ReturnType<CmsRepository["reorder"]>;
 getPublishedBySlug(type:CmsContentDocument["type"],slug:string,locale:CmsLocale): ReturnType<CmsRepository["getPublishedBySlug"]>;
 create(document:Omit<CmsContentDocument,"version"|"updatedAt"|"updatedBy">,context:Parameters<CmsRepository["create"]>[1]): ReturnType<CmsRepository["create"]>;
 createWithAudit(document:Omit<CmsContentDocument,"version"|"updatedAt"|"updatedBy">,context:Parameters<CmsRepository["create"]>[1],audit:Parameters<CmsRepository["createWithAudit"]>[2]): ReturnType<CmsRepository["createWithAudit"]>;
 createManyWithAudit(documents:Array<Omit<CmsContentDocument,"version"|"updatedAt"|"updatedBy">>,context:Parameters<CmsRepository["create"]>[1],audits:Parameters<CmsRepository["createManyWithAudit"]>[2]): ReturnType<CmsRepository["createManyWithAudit"]>;
 update(id:string,patch:Parameters<CmsRepository["update"]>[1],context:Parameters<CmsRepository["update"]>[2]): ReturnType<CmsRepository["update"]>;
 updateWithAudit(id:string,patch:Parameters<CmsRepository["update"]>[1],context:Parameters<CmsRepository["update"]>[2],audit:Parameters<CmsRepository["updateWithAudit"]>[3]): ReturnType<CmsRepository["updateWithAudit"]>;
 getAuditTrail(resourceId:string,limit?:number):ReturnType<CmsRepository["getAuditTrail"]>;
 listVersions(resourceId:string,limit?:number):ReturnType<CmsRepository["listVersions"]>;
 getVersion(resourceId:string,version:number):ReturnType<CmsRepository["getVersion"]>;
}
