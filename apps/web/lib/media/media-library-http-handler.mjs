import {hasCmsCapability} from "../cms/permissions.mjs";
const NO_STORE="no-store, max-age=0";
const json=(status,body,extra={})=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":NO_STORE,pragma:"no-cache","x-content-type-options":"nosniff","vary":"Origin",...extra}});
export function createMediaLibraryHttpHandler({repository,security}={}){
 if(!repository||typeof repository.listVerifiedAssets!=="function")throw new TypeError("A verified media inventory repository is required.");
 if(!security||typeof security.withPrincipal!=="function"||typeof security.verifyRequest!=="function"||typeof security.rateLimit!=="function"||typeof security.authorizer?.resolvePrincipal!=="function")throw new TypeError("Trusted media request security is required.");
 return async function handle(request){
  if(!(request instanceof Request))return json(400,{error:{code:"MEDIA_LIBRARY_INVALID_REQUEST",message:"A valid request is required."}});
  if(request.method!=="GET")return json(405,{error:{code:"MEDIA_METHOD_NOT_ALLOWED",message:"Only GET is supported."}});
  return security.withPrincipal(request,async()=>{
   try{
    if(await security.verifyRequest(request)!==true)return json(403,{error:{code:"MEDIA_LIBRARY_FORBIDDEN",message:"An authenticated administrator session is required."}});
    const principal=await security.authorizer.resolvePrincipal();
    if(!hasCmsCapability(principal,"media:manage"))return json(403,{error:{code:"MEDIA_LIBRARY_FORBIDDEN",message:"A media administrator with elevated assurance is required."}});
    if(await security.rateLimit(request)!==true)return json(429,{error:{code:"MEDIA_LIBRARY_RATE_LIMITED",message:"The media inventory rate limit has been reached."}},{"retry-after":"60"});
    const url=new URL(request.url),limits=url.searchParams.getAll("limit"),cursors=url.searchParams.getAll("cursor");
    if(limits.length>1||cursors.length>1)return json(400,{error:{code:"MEDIA_LIBRARY_INVALID_REQUEST",message:"Duplicate pagination parameters are not allowed."}});
    const limit=limits.length?Number(limits[0]):50;
    if(!Number.isSafeInteger(limit)||limit<1||limit>100)return json(400,{error:{code:"MEDIA_LIBRARY_INVALID_REQUEST",message:"Page size must be between 1 and 100."}});
    const cursor=cursors[0]??null;
    const page=await repository.listVerifiedAssets({limit,cursor});
    return json(200,{data:{scope:"registered-verified-assets",items:page.items,nextCursor:page.nextCursor}});
   }catch(error){
    if(error instanceof TypeError||error instanceof RangeError)return json(400,{error:{code:"MEDIA_LIBRARY_INVALID_CURSOR",message:"The media inventory cursor or pagination request is invalid."}});
    return json(503,{error:{code:"MEDIA_LIBRARY_UNAVAILABLE",message:"The media inventory is temporarily unavailable."}});
   }
  });
 };
}
