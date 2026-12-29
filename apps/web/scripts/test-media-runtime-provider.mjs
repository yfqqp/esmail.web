import test from "node:test";
import assert from "node:assert/strict";
import {configureMediaRuntimeResolver,createConfiguredMediaRouteAdapter,getMediaRuntimeResolver} from "../lib/media/media-runtime-provider.mjs";
const req=mode=>new Request("https://example.test/api/media/upload",{method:"POST",headers:mode?{"x-test-mode":mode}:{}});
test("mounted route fails closed before trusted media runtime configuration",async()=>{const r=await createConfiguredMediaRouteAdapter().POST(req());assert.equal(r.status,503);assert.equal((await r.json()).error.code,"MEDIA_RUNTIME_UNAVAILABLE");});
test("registers exactly one trusted media runtime resolver",()=>{const resolver=async r=>{if(r.headers.get("x-test-mode")==="throw")throw Error("resolver");if(r.headers.get("x-test-mode")==="invalid")return null;return async()=>Response.json({data:"ok"});};configureMediaRuntimeResolver(resolver);assert.equal(getMediaRuntimeResolver(),resolver);assert.throws(()=>configureMediaRuntimeResolver(async()=>null),/already been configured/);});
test("dispatches through the request-scoped resolver and returns Web Responses",async()=>{const r=await createConfiguredMediaRouteAdapter().POST(req());assert.equal(r.status,200);assert.deepEqual(await r.json(),{data:"ok"});});
test("maps resolver exceptions and malformed handlers to fail-closed 503",async()=>{const a=createConfiguredMediaRouteAdapter();assert.equal((await a.POST(req("throw"))).status,503);assert.equal((await a.POST(req("invalid"))).status,503);});

test("returns a fail-closed response for non-Request input",async()=>{const response=await createConfiguredMediaRouteAdapter().POST(null);assert.equal(response.status,503);assert.equal((await response.json()).error.code,"MEDIA_RUNTIME_UNAVAILABLE");});

test("media inventory adapter fails closed before its trusted resolver is configured",async()=>{const response=await createConfiguredMediaLibraryRouteAdapter().GET(new Request("https://example.test/api/media/library"));assert.equal(response.status,503);});
test("media inventory adapter dispatches only through its configured resolver",async()=>{const resolver=async()=>async()=>Response.json({data:{scope:"registered-verified-assets",items:[],nextCursor:null}});configureMediaLibraryRuntimeResolver(resolver);const response=await createConfiguredMediaLibraryRouteAdapter().GET(new Request("https://example.test/api/media/library"));assert.equal(response.status,200);assert.equal((await response.json()).data.scope,"registered-verified-assets");assert.throws(()=>configureMediaLibraryRuntimeResolver(async()=>null),/already been configured/);});
