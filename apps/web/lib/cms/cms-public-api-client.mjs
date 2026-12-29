const DEFAULT_ENDPOINT = "/api/content";
const LOCALES = new Set(["ar", "en", "ru"]);
const TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_CURSOR = /^(0|[1-9]\d{0,8})$/;
const MAX_BODY_LENGTH = 250_000;
export class CmsPublicApiError extends Error {
 constructor({status=0,code="CMS_PUBLIC_API_ERROR",message,requestId=null}) {
  super(message||"Published content could not be loaded.");this.name="CmsPublicApiError";this.status=status;this.code=code;this.requestId=requestId;
 }
}
function assertLocale(locale){if(!LOCALES.has(locale))throw new TypeError("A supported content locale (ar, en or ru) is required.");}
function assertType(type){if(!TYPES.has(type))throw new TypeError("A supported published content type is required.");}
function assertSlug(slug){if(typeof slug!=="string"||slug.length>120||!SAFE_SLUG.test(slug))throw new TypeError("A valid lowercase content slug is required.");}
function assertEndpoint(endpoint){
 if(typeof endpoint!=="string"||!endpoint.startsWith("/")||endpoint.startsWith("//")||endpoint.includes("?")||endpoint.includes("#")||endpoint.includes(String.fromCharCode(92)))throw new TypeError("CMS public API endpoint must be a same-origin path.");
 for(const segment of endpoint.split("/")){
  let decoded;try{decoded=decodeURIComponent(segment);}catch{throw new TypeError("CMS public API endpoint must be a same-origin path.");}
  if(decoded==="."||decoded===".."||decoded.includes("/")||decoded.includes(String.fromCharCode(92)))throw new TypeError("CMS public API endpoint must be a same-origin path.");
 }
 return endpoint.endsWith("/")?endpoint.slice(0,-1):endpoint;
}
function safeAsset(value){
 if(value===null)return true;
 if(typeof value!=="string"||value.length>2048||value.trim()!==value||/[\\\\\u0000-\u0020\u007f]/.test(value)||value.startsWith("//"))return false;
 if(value.startsWith("/")){
  if(/%(?:2f|5c)/i.test(value))return false;
  try{return !decodeURIComponent(value.split(/[?#]/,1)[0]).split("/").some(part=>part==="."||part==="..");}catch{return false;}
 }
 try{const url=new URL(value);return url.protocol==="https:"&&Boolean(url.hostname)&&!url.username&&!url.password;}catch{return false;}
}
function invalidResponse(message){throw new CmsPublicApiError({code:"CMS_INVALID_RESPONSE",message});}
function assertSummary(item,expected={}){
 if(!item||typeof item!=="object"||Array.isArray(item)||!TYPES.has(item.type)||!LOCALES.has(item.locale)||
  typeof item.slug!=="string"||item.slug.length>120||!SAFE_SLUG.test(item.slug)||
  typeof item.title!=="string"||!item.title.trim()||item.title.length>2000||
  typeof item.summary!=="string"||item.summary.length>10000||
  typeof item.seoTitle!=="string"||item.seoTitle.length>300||
  typeof item.seoDescription!=="string"||item.seoDescription.length>1000||
  !Array.isArray(item.tags)||item.tags.length>30||!item.tags.every(tag=>typeof tag==="string"&&tag.trim()===tag&&tag.length>0&&tag.length<=80)||
  !safeAsset(item.coverImage)||!(item.publishedAt===null||typeof item.publishedAt==="string"&&item.publishedAt.length<=40&&Number.isFinite(Date.parse(item.publishedAt)))){
  invalidResponse("The public CMS returned an invalid content item.");
 }
 if(expected.locale&&item.locale!==expected.locale)invalidResponse("The public CMS returned content for a different locale.");
 if(expected.type&&item.type!==expected.type)invalidResponse("The public CMS returned a different content type.");
 if(expected.slug&&item.slug!==expected.slug)invalidResponse("The public CMS returned a different content slug.");
}
function parseEnvelope(payload,response){
 const requestId=response.headers?.get?.("x-request-id")??null;
 if(!response.ok){const error=payload?.error??{};throw new CmsPublicApiError({status:response.status,code:typeof error.code==="string"?error.code:"CMS_PUBLIC_API_ERROR",message:typeof error.message==="string"?error.message:"Published content could not be loaded.",requestId});}
 if(!payload||typeof payload!=="object"||!Object.hasOwn(payload,"data"))throw new CmsPublicApiError({status:response.status,code:"CMS_INVALID_RESPONSE",message:"The public CMS response is missing its data field.",requestId});
 return payload.data;
}
/** Read-only, same-origin client for published CMS content. It never sends credentials or editor data. */
export class CmsPublicApiClient {
 #fetch;#endpoint;#timeoutMs;
 constructor({fetchImpl=globalThis.fetch,endpoint=DEFAULT_ENDPOINT,timeoutMs=5000}={}){
  if(typeof fetchImpl!=="function")throw new TypeError("CMS public API client requires fetch.");
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>30000)throw new TypeError("CMS public API timeout must be between 100 and 30000 milliseconds.");
  this.#fetch=fetchImpl.bind(globalThis);this.#endpoint=assertEndpoint(endpoint);this.#timeoutMs=timeoutMs;
 }
 async #read(params){
  const query=new URLSearchParams(params).toString();const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(new Error("CMS public API request timed out.")),this.#timeoutMs);
  try{
   const response=await this.#fetch(this.#endpoint+"?"+query,{method:"GET",headers:{accept:"application/json"},credentials:"same-origin",cache:"no-store",redirect:"error",signal:controller.signal});
   let payload;try{payload=await response.json();}catch{throw new CmsPublicApiError({status:response.status,code:"CMS_INVALID_RESPONSE",message:"The public CMS returned invalid JSON.",requestId:response.headers?.get?.("x-request-id")??null});}
   return parseEnvelope(payload,response);
  }catch(error){if(error instanceof CmsPublicApiError)throw error;if(controller.signal.aborted)throw new CmsPublicApiError({code:"CMS_PUBLIC_API_TIMEOUT",message:"The published content request timed out."});throw new CmsPublicApiError({code:"CMS_PUBLIC_API_UNAVAILABLE",message:"The published content service is unavailable."});}
  finally{clearTimeout(timer);}
 }
 async listPublished({locale,type,search,limit=20,cursor}={}){
  assertLocale(locale);if(type!==undefined)assertType(type);
  if(search!==undefined&&(typeof search!=="string"||search.length>100))throw new TypeError("Published content search must be 100 characters or fewer.");
  if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw new TypeError("Published content page size must be between 1 and 50.");
  if(cursor!==undefined&&(typeof cursor!=="string"||!SAFE_CURSOR.test(cursor)))throw new TypeError("A valid published content pagination cursor is required.");
  const params={locale,limit:String(limit)};if(type)params.type=type;if(search)params.search=search;if(cursor!==undefined)params.cursor=cursor;
  const data=await this.#read(params);
  if(!data||!Array.isArray(data.items)||data.items.length>limit||!Number.isSafeInteger(data.total)||data.total<0||data.total<data.items.length||
   !(data.nextCursor===null||typeof data.nextCursor==="string"&&SAFE_CURSOR.test(data.nextCursor))||
   data.nextCursor!==null&&data.nextCursor===cursor){
   invalidResponse("The public CMS returned an invalid content page.");
  }
  data.items.forEach(item=>assertSummary(item,{locale,type}));return data;
 }
 async getPublishedBySlug({type,slug,locale}={}){
  assertType(type);assertSlug(slug);assertLocale(locale);const data=await this.#read({type,slug,locale});
  assertSummary(data,{type,slug,locale});
  if(typeof data.body!=="string"||data.body.length>MAX_BODY_LENGTH)invalidResponse("The published content detail is missing a valid text body.");
  return data;
 }
}
