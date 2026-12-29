import type { PageWorkspace } from "./page-workspace.mjs";
import type { VisualPageDocument } from "./page-document.mjs";
import type { PageRevision } from "./page-revision-history.mjs";
export interface PageWorkspaceBackup {
  kind:"qamariya-editor-workspace";schemaVersion:1;savedAt:string;workspace:PageWorkspace;
  pages:Array<{slug:string;savedAt:string;document:VisualPageDocument;revisions:PageRevision[]}>;
}
export function createPageWorkspaceBackup(storage:Storage,workspace:{slugs:string[];activeSlug:string},activeDocument:VisualPageDocument,savedAt?:string):string;
export function parsePageWorkspaceBackup(serialized:string):PageWorkspaceBackup;
export function restorePageWorkspaceBackup(storage:Storage,input:string|PageWorkspaceBackup):{workspace:PageWorkspace;restoredPages:number;restoredRevisionCount:number};
export const pageWorkspaceBackupConstants:Readonly<{BACKUP_KIND:string;BACKUP_VERSION:number;MAX_BACKUP_BYTES:number}>;
