import type { VisualPageDocument } from "./page-document.mjs";
export type PageRevision={id:string;savedAt:string;document:VisualPageDocument;restoredFromVersion?:number};
export function readPageRevisions(storage:Storage,slug:string):PageRevision[];
export function appendPageRevision(storage:Storage,slug:string,document:VisualPageDocument,savedAt?:string):PageRevision[];
export function restorePageRevision(storage:Storage,slug:string,revisionId:string):PageRevision|null;
export function writePageRevisions(storage:Storage,slug:string,revisions:PageRevision[]):PageRevision[];
export function clearPageRevisions(storage:Storage,slug:string):void;
export const pageRevisionHistoryConstants:Readonly<{MAX_REVISIONS:number;MAX_HISTORY_BYTES:number;KEY_PREFIX:string}>;
