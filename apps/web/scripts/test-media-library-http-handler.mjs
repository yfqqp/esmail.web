import test from "node:test";
import assert from "node:assert/strict";
import {createMediaLibraryHttpHandler} from "../lib/media/media-library-http-handler.mjs";
function fixture({principal={authenticated:true,id:"admin-1",roles:["owner"],assuranceLevel:"aal2"},rate=true}={}){
 const calls={list:[],verified:0,limited:0};
 const security={async withPrincipal(_request,callback){return callback();},async verifyRequest(){calls.verified++;return Boolean(principal);},async rateLimit(){calls.limited++;return rate;},authorizer:{async resolvePrincipal(){return principal;}}};
 const repository={async listVerifiedAssets(input){calls.list.push(input);return{items:[{publicId:"asset-123e4567-e89b-12d3-a456-426614174000"}],nextCursor:null};}};
 return{calls,handler:createMediaLibraryHttpHandler({repository,security})};
}
const request=(query="",method="GET")=>new Request("https://example.test/api/media/library"+query,{method});
test("returns only registered verified assets to an AAL2 media administrator",async()=>{const f=fixture(),response=await f.handler(request("?limit=25"));assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store, max-age=0");const body=await response.json();assert.equal(body.data.scope,"registered-verified-assets");assert.equal(body.data.items[0].publicId,"asset-123e4567-e89b-12d3-a456-426614174000");assert.deepEqual(f.calls.list,[{limit:25,cursor:null}]);});
test("requires elevated media management capability",async()=>{for(const principal of [{authenticated:true,id:"editor",roles:["editor"],assuranceLevel:"aal2"},{authenticated:true,id:"admin",roles:["admin"],assuranceLevel:"aal1"},null]){const f=fixture({principal}),response=await f.handler(request());assert.equal(response.status,403);assert.equal(f.calls.list.length,0);}});
test("rate limits inventory reads before database access",async()=>{const f=fixture({rate:false}),response=await f.handler(request());assert.equal(response.status,429);assert.equal(f.calls.list.length,0);});
test("validates page size and rejects duplicate pagination parameters",async()=>{for(const query of ["?limit=0","?limit=101","?limit=5&limit=6","?cursor=a&cursor=b"]){const f=fixture(),response=await f.handler(request(query));assert.equal(response.status,400);assert.equal(f.calls.list.length,0);}});
test("does not allow writes through the inventory endpoint",async()=>{const f=fixture(),response=await f.handler(request("","DELETE"));assert.equal(response.status,405);assert.equal(f.calls.list.length,0);});
test("fails closed when the inventory repository is unavailable",async()=>{const f=fixture();f.handler=createMediaLibraryHttpHandler({repository:{async listVerifiedAssets(){throw Error("db offline");}},security:{async withPrincipal(_r,cb){return cb();},async verifyRequest(){return true;},async rateLimit(){return true;},authorizer:{async resolvePrincipal(){return{authenticated:true,id:"admin",roles:["owner"],assuranceLevel:"aal2"};}}}});const response=await f.handler(request());assert.equal(response.status,503);});
