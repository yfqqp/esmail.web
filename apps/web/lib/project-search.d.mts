export interface SearchableProject { number:string; name:string; category:string; summary:string; challenge:string; approach:string; outcome:string; tags:readonly string[]; }
export function normalizeProjectSearch(value:unknown):string;
export function filterProjects<T extends SearchableProject>(items:readonly T[],options?:{query?:string;category?:string}):T[];

export interface ProjectSearchState { query: string; category: string; }
export function parseProjectSearchState(search: string, allowedCategories?: readonly string[]): ProjectSearchState;
export function serializeProjectSearchState(query: string, category?: string, currentSearch?: string): string;
