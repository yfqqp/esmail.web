import { MEDIA_UPLOAD_MAX_BYTES, MEDIA_UPLOAD_MIME_TYPES } from "./media-upload-policy.mjs";
const DEFAULT_ENDPOINT="/api/media/upload", SAFE_ID=/^[a-zA-Z0-9._:-]{8,128}$/;
const RESPONSE_FIELDS=["public_id","version","signature","format","resource_type","bytes","width","height","secure_url"];
export class MediaUploadApiError extends Error {
 constructor(message,{status,code,requestId}={}){super(message);this.name="MediaUploadApiError";this.status=status;this.code=code??"MEDIA_UPLOAD_API_ERROR";this.requestId=requestId??null;}
}
function secureRequestId(){
 if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
 if(!globalThis.crypto?.getRandomValues)throw new Error("Secure random request IDs are unavailable.");
 const b=globalThis.crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 const h=[...b].map(x=>x.toString(16).padStart(2,"0")).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
}
function assertFile(file){
 if(!(typeof Blob!=="undefined"&&file instanceof Blob)||typeof file.type!=="string"||!Number.isSafeInteger(file.size)||file.size<1)throw new TypeError("A valid image file is required.");
 if(!MEDIA_UPLOAD_MIME_TYPES.includes(file.type))throw new TypeError("Only supported image formats can be uploaded.");
 if(file.size>MEDIA_UPLOAD_MAX_BYTES)throw new RangeError("The image exceeds the maximum upload size.");
}
function validateAuthorization(a){
 if(!a||typeof a!=="object"||typeof a.cloudName!=="string"||!/^[a-z0-9][a-z0-9_-]+$/i.test(a.cloudName)||
 typeof a.apiKey!=="string"||!a.apiKey||!Number.isSafeInteger(a.timestamp)||a.timestamp<1||
 typeof a.folder!=="string"||!/^[-a-zA-Z0-9_]+(?:\/[-a-zA-Z0-9_]+)*$/.test(a.folder)||
 typeof a.publicId!=="string"||!/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(a.publicId)||
 typeof a.uploadPreset!=="string"||!/^[a-zA-Z0-9_-]+$/.test(a.uploadPreset)||!["sha1","sha256"].includes(a.signatureAlgorithm)||
 typeof a.signature!=="string"||!new RegExp("^[a-f0-9]{"+(a.signatureAlgorithm==="sha1"?40:64)+"}$").test(a.signature)||
 a.allowedFormats!=="jpg,jpeg,png,webp,avif"||a.overwrite!==false||typeof a.uploadUrl!=="string")throw new MediaUploadApiError("The media server returned an invalid upload authorization.",{code:"MEDIA_UPLOAD_INVALID_RESPONSE"});
 let u;try{u=new URL(a.uploadUrl);}catch{throw new MediaUploadApiError("The media server returned an invalid upload URL.",{code:"MEDIA_UPLOAD_INVALID_RESPONSE"});}
 if(u.protocol!=="https:"||u.hostname!=="api.cloudinary.com"||u.username||u.password||u.port||u.search||u.hash||u.pathname!=="/v1_1/"+a.cloudName+"/image/upload")throw new MediaUploadApiError("The media server returned an unsafe upload URL.",{code:"MEDIA_UPLOAD_INVALID_RESPONSE"});
 return a;
}
function providerPayload(value){
 if(!value||typeof value!=="object"||Array.isArray(value))throw new MediaUploadApiError("Cloudinary returned an invalid upload response.",{code:"MEDIA_PROVIDER_INVALID_RESPONSE"});
 const result={};for(const key of RESPONSE_FIELDS)if(Object.hasOwn(value,key))result[key]=value[key];
 for(const key of RESPONSE_FIELDS)if(result[key]===undefined)throw new MediaUploadApiError("Cloudinary response is missing verified asset metadata.",{code:"MEDIA_PROVIDER_INVALID_RESPONSE"});
 return result;
}
export class MediaUploadApiClient {
 #fetch;#csrf;#requestId;#endpoint;
 constructor({fetchImpl=globalThis.fetch,getCsrfToken,requestIdFactory=secureRequestId,endpoint=DEFAULT_ENDPOINT}={}){
  if(typeof fetchImpl!=="function"||typeof getCsrfToken!=="function"||typeof requestIdFactory!=="function")throw new TypeError("Media upload client requires fetch, a CSRF token provider and a secure request ID factory.");
  if(typeof endpoint!=="string"||!endpoint.startsWith("/")||endpoint.startsWith("//")||endpoint.includes("?")||endpoint.includes("#"))throw new TypeError("Media upload endpoint must be a same-origin path.");
  this.#fetch=fetchImpl.bind(globalThis);this.#csrf=getCsrfToken;this.#requestId=requestIdFactory;this.#endpoint=endpoint.replace(/\/$/,"");
 }
 async #post(body,signal){
  const id=this.#requestId();if(typeof id!=="string"||!SAFE_ID.test(id))throw new TypeError("A safe media request ID is required.");
  const token=await this.#csrf();if(typeof token!=="string"||!token.trim()||token.length>2048)throw new MediaUploadApiError("A valid CSRF token is required before uploading media.",{code:"MEDIA_CSRF_TOKEN_UNAVAILABLE",requestId:id});
  const response=await this.#fetch(this.#endpoint,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",signal,headers:{accept:"application/json","content-type":"application/json","x-csrf-token":token,"x-request-id":id},body:JSON.stringify(body)});
  const responseId=response.headers?.get?.("x-request-id")??id;let payload;
  try{payload=await response.json();}catch{throw new MediaUploadApiError("The media server returned invalid JSON.",{status:response.status,code:"MEDIA_UPLOAD_INVALID_RESPONSE",requestId:responseId});}
  if(!response.ok)throw new MediaUploadApiError(payload?.error?.message??"The media request failed.",{status:response.status,code:payload?.error?.code,requestId:responseId});
  if(!payload||!Object.hasOwn(payload,"data"))throw new MediaUploadApiError("The media server response is missing data.",{status:response.status,code:"MEDIA_UPLOAD_INVALID_RESPONSE",requestId:responseId});
  return payload.data;
 }
 async upload(file,{signal}={}){
  assertFile(file);
  const a=validateAuthorization(await this.#post({action:"authorize",mimeType:file.type,sizeBytes:file.size},signal));
  const form=new FormData();form.append("file",file);form.append("api_key",a.apiKey);form.append("timestamp",String(a.timestamp));
  form.append("signature",a.signature);form.append("upload_preset",a.uploadPreset);form.append("folder",a.folder);
  form.append("public_id",a.publicId);form.append("overwrite","false");form.append("allowed_formats",a.allowedFormats);
  const response=await this.#fetch(a.uploadUrl,{method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal,body:form});
  let uploaded;try{uploaded=await response.json();}catch{throw new MediaUploadApiError("Cloudinary returned invalid JSON.",{status:response.status,code:"MEDIA_PROVIDER_INVALID_RESPONSE"});}
  if(!response.ok)throw new MediaUploadApiError("Cloudinary could not accept this image.",{status:response.status,code:"MEDIA_PROVIDER_UPLOAD_FAILED"});
  const verified=providerPayload(uploaded);
  // Once Cloudinary has accepted the file, finish server verification even if the UI has navigated away.
  return this.#post({action:"verify",publicId:a.publicId,response:verified});
 }
}
export const mediaUploadClientConstants=Object.freeze({endpoint:DEFAULT_ENDPOINT,maxBytes:MEDIA_UPLOAD_MAX_BYTES,mimeTypes:MEDIA_UPLOAD_MIME_TYPES,verifiedResponseFields:RESPONSE_FIELDS});
