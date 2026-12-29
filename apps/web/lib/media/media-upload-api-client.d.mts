export declare class MediaUploadApiError extends Error { status?:number; code?:string; requestId:string|null; }
export interface MediaUploadApiClientOptions {
 fetchImpl?:typeof fetch; getCsrfToken:()=>Promise<string>|string; requestIdFactory?:()=>string; endpoint?:string;
}
export declare class MediaUploadApiClient {
 constructor(options:MediaUploadApiClientOptions);
 upload(file:Blob & {name?:string;type:string;size:number;arrayBuffer:()=>Promise<ArrayBuffer>},options?:{signal?:AbortSignal}):Promise<unknown>;
}
export declare const mediaUploadClientConstants:{endpoint:string;maxBytes:number;mimeTypes:readonly string[];verifiedResponseFields:readonly string[]};
