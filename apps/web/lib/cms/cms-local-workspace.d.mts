import type { CmsContentDocument } from "./content-schema";

export interface CmsLocalWorkspace {
  documents: CmsContentDocument[];
  selectedId: string | null;
  events: string[];
  versionHistory: Record<string, CmsContentDocument[]>;
}
export interface CmsLocalWorkspaceReadResult {
  savedAt: string;
  workspace: CmsLocalWorkspace;
}
export interface CmsLocalWorkspaceWriteResult {
  savedAt: string;
  bytes: number;
}
export interface CmsLocalWorkspaceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export const CMS_LOCAL_WORKSPACE_KEY: string;
export const CMS_LOCAL_WORKSPACE_SCHEMA: number;
export const CMS_LOCAL_WORKSPACE_LIMITS: Readonly<{
  maxBytes: number;
  maxDocuments: number;
  maxEvents: number;
  maxVersionsPerDocument: number;
}>;
export function serializeCmsWorkspaceBackup(workspace: CmsLocalWorkspace, savedAt?: string): string;
export function parseCmsWorkspaceBackup(serialized: string): CmsLocalWorkspaceReadResult;
export function readCmsLocalWorkspace(storage: CmsLocalWorkspaceStorage, key?: string): CmsLocalWorkspaceReadResult | null;
export function writeCmsLocalWorkspace(storage: CmsLocalWorkspaceStorage, workspace: CmsLocalWorkspace, key?: string, savedAt?: string): CmsLocalWorkspaceWriteResult;

export interface CmsWorkspaceMergeResult {
  workspace: CmsLocalWorkspace;
  importedCount: number;
  skippedDuplicates: number;
  bytes: number;
  savedAt: string;
}
export function mergeCmsWorkspaceBackup(currentWorkspace: CmsLocalWorkspace, backupText: string, savedAt?: string): CmsWorkspaceMergeResult;
