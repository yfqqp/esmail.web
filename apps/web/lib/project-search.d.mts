export interface SearchableProject { number:string; name:string; category:string; summary:string; challenge:string; approach:string; outcome:string; tags:readonly string[]; }
export function normalizeProjectSearch(value:unknown):string;
export function filterProjects<T extends SearchableProject>(items:readonly T[],options?:{query?:string;category?:string}):T[];
