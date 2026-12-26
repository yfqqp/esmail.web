export interface MediaRateLimitInput {actorId:string;resource:"cloudinary-image-upload";sizeBytes:number;maxUploads:number;maxBytes:number;windowMs:number;now:number}
export class MediaUploadRateLimitError extends Error {readonly code:"MEDIA_UPLOAD_RATE_LIMITED";readonly retryAfterSeconds:number}
export function createPostgresMediaRateLimitStore(pool:{connect():Promise<any>;query(sql:string,values?:unknown[]):Promise<any>}):{
 consume(input:MediaRateLimitInput):Promise<{allowed:boolean;retryAfterSeconds?:number;remainingUploads?:number;remainingBytes?:number}>;
 pruneExpired(input:{before:number;batchSize?:number}):Promise<{deleted:number}>;
};
export function createMediaUploadRateLimiter(store:ReturnType<typeof createPostgresMediaRateLimitStore>,options?:{maxUploads?:number;maxBytes?:number;windowMs?:number;now?:()=>number}):{consume(input:{actorId:string;resource:string;sizeBytes:number}):Promise<unknown>};
export const postgresMediaRateLimitDefaults:Readonly<{maxUploads:number;maxBytes:number;windowMs:number}>;
