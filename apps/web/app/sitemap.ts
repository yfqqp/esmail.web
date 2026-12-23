import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site";
import { CmsPublicApiClient } from "../lib/cms/cms-public-api-client.mjs";
import { createPublishedCmsSitemapEntries } from "../lib/cms/cms-sitemap.mjs";
import { achievementSlugs } from "../lib/achievements.mjs";
const locales=["ar","en","ru"] as const;
const projectRoutes=["/projects/smart-tank","/projects/smart-farm","/projects/doctor-assistant-robot","/projects/safe-home","/projects/autonomous-navigation-robot"];
const achievementRoutes=achievementSlugs.map((slug)=>"/achievements/"+slug);
const routes=["","/about","/projects","/experience","/articles","/pages","/achievements","/contact","/legal/privacy","/legal/terms",...projectRoutes,...achievementRoutes];
function staticEntries():MetadataRoute.Sitemap{return locales.flatMap(locale=>routes.map(route=>({url:siteUrl+"/"+locale+route,changeFrequency:route?"monthly" as const:"weekly" as const,priority:route===""?1:route==="/projects"?.9:route.startsWith("/projects/")?.8:.7,alternates:{languages:{...Object.fromEntries(locales.map(alternate=>[alternate,siteUrl+"/"+alternate+route])),"x-default":siteUrl+"/en"+route}}})))}
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const fallback=staticEntries();try{const base=siteUrl.endsWith("/")?siteUrl:siteUrl+"/";const client=new CmsPublicApiClient({timeoutMs:1800,fetchImpl:(path,init)=>fetch(new URL(String(path).startsWith("/")?String(path).slice(1):String(path),base),init)});const dynamic=await createPublishedCmsSitemapEntries(client,siteUrl,{pageSize:50,maxPages:4});const seen=new Set(fallback.map(x=>x.url));return [...fallback,...dynamic.filter(x=>!seen.has(x.url))] as MetadataRoute.Sitemap}catch{return fallback}
}
