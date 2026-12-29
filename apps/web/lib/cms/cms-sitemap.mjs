const LOCALES=["ar","en","ru"],TYPES=["page","project","experience","achievement","article"];
const ROUTES={page:s=>"/pages/"+s,project:s=>"/projects/"+s,experience:s=>"/experience/"+s,achievement:s=>"/achievements/"+s,article:s=>"/articles/"+s};
const PRIORITY={page:.7,project:.8,experience:.6,achievement:.6,article:.7},FREQUENCY={page:"monthly",project:"yearly",experience:"yearly",achievement:"yearly",article:"monthly"};
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const validDate=value=>typeof value==="string"&&Number.isFinite(Date.parse(value));
function baseUrl(value){if(typeof value!=="string"||value.trim()!==value||value.length>2048)throw new TypeError("Invalid sitemap site URL.");let u;try{u=new URL(value)}catch{throw new TypeError("Sitemap site URL must be absolute.")}const local=u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname);if((!local&&u.protocol!=="https:")||u.username||u.password||u.search||u.hash)throw new TypeError("Sitemap site URL must use HTTPS without credentials, query or fragment.");u.pathname=u.pathname.replace(/\/+$/,"");return u}
function urlFor(base,locale,path){return new URL(base.pathname.replace(/\/+$/,"")+"/"+locale+path,base.origin).toString()}
export function createCmsSitemapEntries(documents,siteUrl){
 if(!Array.isArray(documents)||documents.length>10000)throw new TypeError("CMS sitemap input must be an array of at most 10,000 documents.");
 const base=baseUrl(siteUrl),entries=[],seen=new Set();
 for(const d of documents.filter(x=>x?.status==="published")){
  if(!ROUTES[d.type])continue;
  if(typeof d.slug!=="string"||d.slug.length>120||!SLUG.test(d.slug))throw new TypeError("Published CMS sitemap documents require a safe canonical slug.");
  if(!isRecord(d.translations)||LOCALES.some(locale=>d.translations[locale]!==undefined&&!isRecord(d.translations[locale])))throw new TypeError("Published CMS sitemap translations must be locale records.");
  if(d.updatedAt!==undefined&&d.updatedAt!==null&&!validDate(d.updatedAt))throw new TypeError("Published CMS sitemap update dates must be valid timestamps.");
  const path=ROUTES[d.type](d.slug),available=LOCALES.filter(locale=>isRecord(d.translations[locale]));
  if(!available.length)throw new TypeError("Published CMS sitemap documents require at least one localized translation.");
  const languages=Object.fromEntries(available.map(locale=>[locale,urlFor(base,locale,path)]));if(languages.en)languages["x-default"]=languages.en;
  for(const locale of available){const url=urlFor(base,locale,path);if(seen.has(url)){const e=new TypeError("Duplicate published CMS canonical URL detected.");e.code="CMS_SITEMAP_DUPLICATE_URL";throw e}seen.add(url);entries.push({url,...(d.updatedAt?{lastModified:new Date(d.updatedAt)}:{}),changeFrequency:FREQUENCY[d.type],priority:PRIORITY[d.type],alternates:{languages}})}
 }return entries
}
export async function createPublishedCmsSitemapEntries(client,siteUrl,{pageSize=50,maxPages=4}={}){
 if(!client||typeof client.listPublished!=="function")throw new TypeError("A public CMS list client is required.");
 if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>50||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>10)throw new TypeError("CMS sitemap pagination limits are outside safe bounds.");
 const base=baseUrl(siteUrl);
 const result=await Promise.all(LOCALES.flatMap(locale=>TYPES.map(async type=>{
  let cursor,number=0;const cursors=new Set(),items=[];
  do{const page=await client.listPublished({locale,type,limit:pageSize,...(cursor?{cursor}:{})});
   if(!page||!Array.isArray(page.items)||page.items.length>pageSize||!(page.nextCursor===null||typeof page.nextCursor==="string"&&/^(0|[1-9]\\d{0,8})$/.test(page.nextCursor))||page.nextCursor!==null&&page.nextCursor===cursor)throw new TypeError("Invalid public CMS sitemap page.");
   for(const item of page.items){if(!item||item.type!==type||item.locale!==locale||typeof item.slug!=="string"||item.slug.length>120||!SLUG.test(item.slug))throw new TypeError("Invalid published sitemap item.");if(item.publishedAt!==null&&!validDate(item.publishedAt))throw new TypeError("Invalid publication timestamp.");items.push(item)}
   number++;const next=page.nextCursor;if(next===null||number>=maxPages)break;if(cursors.has(next)||next===cursor)throw new TypeError("CMS sitemap pagination cursor repeated.");cursors.add(next);cursor=next;
  }while(true);return items
 })));
 const grouped=new Map();for(const item of result.flat()){const key=item.type+":"+item.slug;let g=grouped.get(key);if(!g){g={type:item.type,slug:item.slug,locales:new Map()};grouped.set(key,g)}if(g.locales.has(item.locale))throw new TypeError("Duplicate published CMS locale/slug.");g.locales.set(item.locale,item)}
 const entries=[],seen=new Set();for(const g of grouped.values()){const path=ROUTES[g.type](g.slug),languages=Object.fromEntries([...g.locales.keys()].map(l=>[l,urlFor(base,l,path)]));if(languages.en)languages["x-default"]=languages.en;for(const [locale,item]of g.locales){const url=urlFor(base,locale,path);if(seen.has(url))throw new TypeError("Duplicate CMS canonical URL.");seen.add(url);const date=item.publishedAt?new Date(item.publishedAt):undefined;entries.push({url,...(date?{lastModified:date}:{}),changeFrequency:FREQUENCY[g.type],priority:PRIORITY[g.type],alternates:{languages}})}}
 return entries
}
