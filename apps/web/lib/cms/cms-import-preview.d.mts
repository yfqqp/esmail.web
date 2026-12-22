import type { CmsContentDocument } from "./content-schema";
export interface CmsImportIssue { path: string; code: string; message: string }
export interface CmsImportRow { index: number; document: Omit<CmsContentDocument,"version"|"updatedAt"|"updatedBy"> | null; issues: CmsImportIssue[]; conflict: string | null; ready: boolean }
export interface CmsImportPreview { schemaVersion: 1; rows: CmsImportRow[]; counts: { total:number; ready:number; invalid:number; conflicts:number } }
export declare function prepareCmsContentImport(input:string|unknown,existingDocuments?:CmsContentDocument[]):CmsImportPreview;
export declare function applyCmsContentImport(preview:CmsImportPreview,existingDocuments:CmsContentDocument[],selectedIndexes?:number[]|null):Array<Omit<CmsContentDocument,"version"|"updatedAt"|"updatedBy">>;
export declare function serializeCmsContentExport(documents:CmsContentDocument[]):string;
