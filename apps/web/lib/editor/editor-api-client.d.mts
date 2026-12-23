export interface EditorApiPage { id:string; slug:string; status:"draft"; version:number; updatedAt:string; updatedBy:string; nodes:unknown[] }
export interface EditorApiList { items:EditorApiPage[]; total:number; nextCursor:string|null }
export declare class EditorApiError extends Error { status?:number; code?:string; actualVersion?:number }
export declare const editorApi: { list(options?:{limit?:number;cursor?:string;search?:string;signal?:AbortSignal}):Promise<EditorApiList>; get(id:string,options?:{signal?:AbortSignal}):Promise<EditorApiPage>; create(document:unknown,options?:{signal?:AbortSignal}):Promise<EditorApiPage>; update(id:string,document:unknown,expectedVersion:number,options?:{signal?:AbortSignal}):Promise<EditorApiPage> };
