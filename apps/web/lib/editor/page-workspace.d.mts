export type PageWorkspace = { schemaVersion: 1; slugs: string[]; activeSlug: string };
export function pageDraftStorageKey(slug: string): string;
export function readPageWorkspace(storage: Storage): PageWorkspace | null;
export function writePageWorkspace(storage: Storage, workspace: { slugs: string[]; activeSlug: string }): PageWorkspace;
export function addPageToWorkspace(workspace: PageWorkspace, slug: string): PageWorkspace;
export function renamePageInWorkspace(workspace: PageWorkspace, fromSlug: string, toSlug: string): PageWorkspace;
export function removePageFromWorkspace(workspace: PageWorkspace, slug: string): PageWorkspace;
export const pageWorkspaceConstants: Readonly<{ STORAGE_KEY: string; SCHEMA_VERSION: number; MAX_PAGES: number }>;
