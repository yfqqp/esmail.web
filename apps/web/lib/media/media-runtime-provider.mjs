const KEY=Symbol.for("qamariya.media.runtime.resolver");
function store(){if(!Object.hasOwn(globalThis,KEY))Object.defineProperty(globalThis,KEY,{configurable:false,enumerable:false,writable:false,value:{resolver:null}});return globalThis[KEY];}
export function configureMediaRuntimeResolver(resolver){if(typeof resolver!=="function")throw new TypeError("A trusted media runtime resolver is required.");const s=store();if(s.resolver&&s.resolver!==resolver)throw new Error("Media runtime resolver has already been configured.");s.resolver=resolver;}
export function getMediaRuntimeResolver(){return store().resolver;}
function unavailable(){return new Response(JSON.stringify({error:{code:"MEDIA_RUNTIME_UNAVAILABLE",message:"Media uploads are not configured on this server."}}),{status:503,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store, max-age=0","retry-after":"30","x-content-type-options":"nosniff"}});}
export function createConfiguredMediaRouteAdapter(){return Object.freeze({async POST(req){
 if(!(req instanceof Request))throw new TypeError("A Web Request is required.");
 if(req.method!=="POST")return new Response(JSON.stringify({error:{code:"MEDIA_METHOD_NOT_ALLOWED",message:"Only POST is supported."}}),{status:405,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store, max-age=0",allow:"POST","x-content-type-options":"nosniff"}});
 try{const handler=await getMediaRuntimeResolver()?.(req);if(typeof handler!=="function")return unavailable();const response=await handler(req);return response instanceof Response?response:unavailable();}catch{return unavailable();}
}});}
