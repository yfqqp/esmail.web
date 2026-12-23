export type PageWorkspace = { schemaVersion: 1; slugs: string[]; activeSlug: string };
export function pageDraftStorageKey(slug: string): string;
export function readPageWorkspace(storage: Storage): PageWorkspace | null;
export function writePageWorkspace(storage: Storage, workspace: { slugs: string[]; activeSlug: string }): PageWorkspace;
export function addPageToWorkspace(workspace: PageWorkspace, slug: string): PageWorkspace;
export function removePageFromWorkspace(workspace: PageWorkspace, slug: string): PageWorkspace;
export const pageWorkspaceConstants: Readonly<{ STORAGE_KEY: string; SCHEMA_VERSION: number; MAX_PAGES: number }>;

export interface PageWorkspaceBackup {
  kind: "qamariya-editor-workspace";
  schemaVersion: 1;
  savedAt: string;
  workspace: PageWorkspace;
  pages: Array<{ slug: string; savedAt: string; document: import("./page-document.mjs").VisualPageDocument }>;
}
export function createPageWorkspaceBackup(storage: Storage, workspace: PageWorkspace, activeDocument: import("./page-document.mjs").VisualPageDocument, savedAt?: string): string;
export function parsePageWorkspaceBackup(serialized: string): PageWorkspaceBackup;
export function restorePageWorkspaceBackup(storage: Storage, input: string | PageWorkspaceBackup): { workspace: PageWorkspace; restoredPages: number };
export const pageWorkspaceBackupConstants: Readonly<{ BACKUP_KIND: string; BACKUP_VERSION: number; MAX_BACKUP_BYTES: number }>;
