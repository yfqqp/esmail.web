import { hasCmsCapability } from "../cms/permissions.mjs";
const MAX=16*1024, ID=/^[a-zA-Z0-9._:-]{8,128}$/, NO_STORE="no-store, max-age=0";
const json=(status,body,id,extra={})=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":NO_STORE,pragma:"no-cache","x-content-type-options":"nosniff",vary:"Origin","x-request-id":id,...extra}});
function requestId(req){const v=req.headers.get("x-request-id");return v&&ID.test(v)?v:"media-"+crypto.randomUUID();}
async function readJson(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type")??""))throw Object.assign(new Error("JSON content type is required."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});
 const declared=Number(req.headers.get("content-length"));if(Number.isFinite(declared)&&declared>MAX)throw Object.assign(new Error("The media request is too large."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});
 if(!req.body)throw Object.assign(new Error("A JSON request body is required."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});
 const reader=req.body.getReader(),chunks=[];let size=0;
 try{while(true){const{done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw Object.assign(new Error("The media request is too large."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
 try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{throw Object.assign(new Error("The media request contains invalid JSON."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});}
}
function mapped(e){switch(e?.code){
 case"MEDIA_UPLOAD_DENIED":return[403,e.code,"Media upload permission is required."];
 case"MEDIA_UPLOAD_INVALID_REQUEST":return[400,e.code,e.message];
 case"MEDIA_UPLOAD_INTENT_COMMIT_FAILED":return[503,e.code,"The upload could not be authorized safely."];
 case"MEDIA_UPLOAD_VERIFICATION_FAILED":return[422,e.code,e.message];
 case"MEDIA_UPLOAD_RATE_LIMITED":return[429,e.code,"The media upload rate limit has been reached."];
 case"MEDIA_UPLOAD_AUTHORIZATION_FAILED":return[503,e.code,"The media authorization service returned an invalid response."];
 default:return[500,"MEDIA_UPLOAD_INTERNAL_ERROR","The media service is temporarily unavailable."];
}}
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
function validateAuthorization(v){
 if(!v||typeof v!=="object"||Array.isArray(v)||typeof v.cloudName!=="string"||!/^[a-z0-9][a-z0-9_-]+$/i.test(v.cloudName)||
 typeof v.apiKey!=="string"||!v.apiKey||!Number.isSafeInteger(v.timestamp)||v.timestamp<1||
 typeof v.folder!=="string"||!/^[-a-zA-Z0-9_]+(?:\/[-a-zA-Z0-9_]+)*$/.test(v.folder)||
 typeof v.publicId!=="string"||!/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v.publicId)||
 typeof v.uploadPreset!=="string"||!/^[a-zA-Z0-9_-]+$/.test(v.uploadPreset)||
 v.allowedFormats!=="jpg,jpeg,png,webp,avif"||v.overwrite!==false||!["sha1","sha256"].includes(v.signatureAlgorithm)||
 typeof v.signature!=="string"||!new RegExp("^[a-f0-9]{"+(v.signatureAlgorithm==="sha1"?40:64)+"}$").test(v.signature)||typeof v.uploadUrl!=="string")
 throw Object.assign(new Error("Invalid upload authorization."),{code:"MEDIA_UPLOAD_AUTHORIZATION_FAILED"});
 let u;try{u=new URL(v.uploadUrl);}catch{throw Object.assign(new Error("Invalid upload URL."),{code:"MEDIA_UPLOAD_AUTHORIZATION_FAILED"});}
 if(u.protocol!=="https:"||u.hostname!=="api.cloudinary.com"||u.username||u.password||u.port||u.search||u.hash||u.pathname!=="/v1_1/"+v.cloudName+"/image/upload")
 throw Object.assign(new Error("Invalid upload URL."),{code:"MEDIA_UPLOAD_AUTHORIZATION_FAILED"});
 return v;
}
export function createMediaUploadHttpHandler({uploadService,verificationService,security}={}){
 if(!uploadService||typeof uploadService.authorizeUpload!=="function")throw new TypeError("Cloudinary upload authorization service required.");
 if(!verificationService||typeof verificationService.verifyUploadedAsset!=="function")throw new TypeError("Verified media ingestion service required.");
 if(!security||typeof security.withPrincipal!=="function"||typeof security.verifyRequest!=="function"||typeof security.rateLimit!=="function"||typeof security.authorizer?.resolvePrincipal!=="function")throw new TypeError("Trusted request security and principal adapters required.");
 return async function handle(req){
  if(!(req instanceof Request))throw new TypeError("A Web Request is required.");
  const id=requestId(req);if(req.method!=="POST")return json(405,{error:{code:"MEDIA_METHOD_NOT_ALLOWED",message:"Only POST is supported."}},id,{allow:"POST"});
  const run=async()=>{try{
   if(await security.verifyRequest(req)!==true)return json(403,{error:{code:"MEDIA_REQUEST_FORBIDDEN",message:"Request verification failed."}},id);
   if(await security.rateLimit(req)!==true)return json(429,{error:{code:"MEDIA_UPLOAD_RATE_LIMITED",message:"The media upload rate limit has been reached."}},id,{"retry-after":"60"});
   const b=await readJson(req);if(!b||typeof b!=="object"||Array.isArray(b)||typeof b.action!=="string")throw Object.assign(new Error("A supported media action is required."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});
   if(b.action==="authorize"){
    if(!exact(b,["action","mimeType","sizeBytes"])||typeof b.mimeType!=="string"||!Number.isSafeInteger(b.sizeBytes))throw Object.assign(new Error("mimeType and sizeBytes are required."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});
    const a=validateAuthorization(await uploadService.authorizeUpload({mimeType:b.mimeType,sizeBytes:b.sizeBytes}));
    return json(200,{data:{cloudName:a.cloudName,apiKey:a.apiKey,timestamp:a.timestamp,folder:a.folder,publicId:a.publicId,uploadPreset:a.uploadPreset,allowedFormats:a.allowedFormats,overwrite:a.overwrite,signature:a.signature,signatureAlgorithm:a.signatureAlgorithm,uploadUrl:a.uploadUrl}},id);
   }
   if(b.action==="verify"){
    if(!exact(b,["action","publicId","response"])||typeof b.publicId!=="string"||!b.response||typeof b.response!=="object"||Array.isArray(b.response))throw Object.assign(new Error("A publicId and Cloudinary response are required."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});
    const p=await security.authorizer.resolvePrincipal({request:req});if(!p?.authenticated||!hasCmsCapability(p,"media:upload"))throw Object.assign(new Error("Media upload permission is required."),{code:"MEDIA_UPLOAD_DENIED"});
    const asset=await verificationService.verifyUploadedAsset({publicId:b.publicId,response:b.response,actorId:p.id});return json(200,{data:asset},id);
   }
   throw Object.assign(new Error("Unsupported media action."),{code:"MEDIA_UPLOAD_INVALID_REQUEST"});
  }catch(e){const[status,code,message]=mapped(e);return json(status,{error:{code,message}},id,status===429?{"retry-after":"60"}:{});}};
  try{return await security.withPrincipal(req,run);}catch{return json(503,{error:{code:"MEDIA_SECURITY_CONTEXT_UNAVAILABLE",message:"The media service is temporarily unavailable."}},id,{"retry-after":"30"});}
 };
}
export const mediaUploadHttpConstants=Object.freeze({maxBodyBytes:MAX});
