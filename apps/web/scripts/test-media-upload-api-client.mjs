import test from "node:test";
import assert from "node:assert/strict";
import {File} from "node:buffer";
import {MediaUploadApiClient,MediaUploadApiError} from "../lib/media/media-upload-api-client.mjs";
const requestId=()=>"12345678-1234-4234-8234-123456789abc";
const authorization={cloudName:"qamariya",apiKey:"public-key",timestamp:1900000000,folder:"qamariya/media",publicId:"asset-123e4567-e89b-12d3-a456-426614174000",uploadPreset:"qamariya_signed",allowedFormats:"jpg,jpeg,png,webp,avif",overwrite:false,signature:"a".repeat(64),signatureAlgorithm:"sha256",uploadUrl:"https://api.cloudinary.com/v1_1/qamariya/image/upload"};
const cloudinaryResponse={public_id:"asset-123e4567-e89b-12d3-a456-426614174000",version:4,signature:"b".repeat(64),format:"webp",resource_type:"image",bytes:4,width:2,height:2,secure_url:"https://res.cloudinary.com/qamariya/image/upload/v4/qamariya/media/asset-123e4567-e89b-12d3-a456-426614174000.webp",api_secret:"must-not-be-forwarded",context:{secret:"private"}};
const response=(data,status=200)=>Response.json({data},{status});
const file=()=>new File([new Uint8Array([1,2,3,4])],"portrait.webp",{type:"image/webp"});
test("authorizes, uploads directly to Cloudinary without cookies, then verifies a minimal provider response",async()=>{
 const calls=[];const client=new MediaUploadApiClient({getCsrfToken:()=>"csrf-token",requestIdFactory:requestId,fetchImpl:async(url,init)=>{calls.push({url,init});if(url==="/api/media/upload"&&calls.length===1)return response(authorization);if(url===authorization.uploadUrl)return Response.json(cloudinaryResponse);return response({publicId:authorization.publicId,secureUrl:cloudinaryResponse.secure_url});}});
 const asset=await client.upload(file());assert.equal(asset.publicId,authorization.publicId);assert.equal(calls.length,3);
 assert.equal(calls[0].init.credentials,"same-origin");assert.equal(calls[0].init.headers["x-csrf-token"],"csrf-token");
 assert.deepEqual(JSON.parse(calls[0].init.body),{action:"authorize",mimeType:"image/webp",sizeBytes:4});
 assert.equal(calls[1].init.credentials,"omit");assert.ok(calls[1].init.body instanceof FormData);
 for(const key of ["api_key","timestamp","signature","upload_preset","folder","public_id","overwrite","allowed_formats","file"])assert.ok(calls[1].init.body.has(key));
 assert.equal(calls[2].init.credentials,"same-origin");const verify=JSON.parse(calls[2].init.body);
 assert.equal(verify.action,"verify");assert.equal(verify.publicId,authorization.publicId);
 assert.deepEqual(Object.keys(verify.response).sort(),["bytes","format","height","public_id","resource_type","secure_url","signature","version","width"].sort());
});
test("rejects unsupported and oversized files before contacting either server",async()=>{
 let calls=0;const client=new MediaUploadApiClient({getCsrfToken:()=>"csrf",requestIdFactory:requestId,fetchImpl:async()=>{calls++;return response(authorization);}});
 await assert.rejects(client.upload(new File(["x"],"bad.svg",{type:"image/svg+xml"})),/supported image/);
 await assert.rejects(client.upload(new File([new Uint8Array(13*1024*1024)],"large.webp",{type:"image/webp"})),/maximum upload size/);
 assert.equal(calls,0);
});
test("requires a CSRF token before calling the media API",async()=>{
 let calls=0;const client=new MediaUploadApiClient({getCsrfToken:()=>" ",requestIdFactory:requestId,fetchImpl:async()=>{calls++;return response(authorization);}});
 await assert.rejects(client.upload(file()),e=>e instanceof MediaUploadApiError&&e.code==="MEDIA_CSRF_TOKEN_UNAVAILABLE");
 assert.equal(calls,0);
});
test("rejects unsafe authorization URLs and malformed API payloads",async()=>{
 const client=new MediaUploadApiClient({getCsrfToken:()=>"csrf",requestIdFactory:requestId,fetchImpl:async()=>response({...authorization,uploadUrl:"https://attacker.example/upload"})});
 await assert.rejects(client.upload(file()),e=>e.code==="MEDIA_UPLOAD_INVALID_RESPONSE");
});
test("does not call verification when Cloudinary rejects the binary upload",async()=>{
 let calls=0;const client=new MediaUploadApiClient({getCsrfToken:()=>"csrf",requestIdFactory:requestId,fetchImpl:async(url)=>{calls++;if(calls===1)return response(authorization);return Response.json({error:{message:"rejected"}},{status:400});}});
 await assert.rejects(client.upload(file()),e=>e.code==="MEDIA_PROVIDER_UPLOAD_FAILED");
 assert.equal(calls,2);
});
test("preserves structured server errors and rejects malformed provider metadata",async()=>{
 const conflict=new MediaUploadApiClient({getCsrfToken:()=>"csrf",requestIdFactory:requestId,fetchImpl:async()=>Response.json({error:{code:"MEDIA_UPLOAD_DENIED",message:"Denied"}},{status:403})});
 await assert.rejects(conflict.upload(file()),e=>e instanceof MediaUploadApiError&&e.status===403&&e.code==="MEDIA_UPLOAD_DENIED");
 const malformed=new MediaUploadApiClient({getCsrfToken:()=>"csrf",requestIdFactory:requestId,fetchImpl:async(url)=>url==="/api/media/upload"?response(authorization):response({public_id:"missing"} )});
 await assert.rejects(malformed.upload(file()),e=>e.code==="MEDIA_PROVIDER_INVALID_RESPONSE");
});
