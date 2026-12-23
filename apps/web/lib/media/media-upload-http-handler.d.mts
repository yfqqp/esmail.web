export interface MediaUploadHttpSecurity {
 withPrincipal(request:Request,run:()=>Promise<Response>):Promise<Response>;
 verifyRequest(request:Request):Promise<boolean>; rateLimit(request:Request):Promise<boolean>;
 authorizer:{resolvePrincipal(input:{request:Request}):Promise<{id:string;authenticated:boolean;roles:string[];assuranceLevel?:string}|null>};
}
export declare function createMediaUploadHttpHandler(input:{
 uploadService:{authorizeUpload(input:{mimeType:string;sizeBytes:number}):Promise<Record<string,unknown>>};
 verificationService:{verifyUploadedAsset(input:{publicId:string;response:Record<string,unknown>;actorId:string}):Promise<unknown>};
 security:MediaUploadHttpSecurity;
}):(request:Request)=>Promise<Response>;
export declare const mediaUploadHttpConstants:{maxBodyBytes:number};
