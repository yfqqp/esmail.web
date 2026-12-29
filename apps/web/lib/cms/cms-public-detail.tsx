import Link from "next/link";
import Image from "next/image";
import { getCmsPublicContent } from "./cms-public-content";
import { createCmsPublicStructuredDataScript } from "./cms-structured-data.mjs";
import { parseCmsBodyImages } from "./cms-media-usage.mjs";
import { renderCmsMarkdown } from "./cms-body-markdown";
import { siteUrl } from "../site";

type Locale = "ar" | "en" | "ru";
const copy = {
 ar: { unavailable:"هذا المحتوى غير متاح أو لم يعد منشوراً.", back:"العودة إلى المحتوى", tags:"وسوم", published:"نُشر في" },
 en: { unavailable:"This content is unavailable or is no longer published.", back:"Back to content", tags:"Tags", published:"Published" },
 ru: { unavailable:"Материал недоступен или больше не опубликован.", back:"Назад к материалам", tags:"Теги", published:"Опубликовано" }
} as const;
function bodyBlocks(body: string): Array<{ type: "text" | "image"; value: string; alt?: string }> {
 const images = parseCmsBodyImages(body);
 if (!images.length) return body.replace(/\r\n?/g,"\n").split(/\n{2,}/).map(value=>({type:"text" as const,value:value.trim()})).filter(item=>item.value);
 const blocks: Array<{type:"text"|"image";value:string;alt?:string}> = [];
 let cursor = 0;
 for (const image of images) {
   const index = body.indexOf(image.token, cursor);
   if (index < 0) continue;
   const before = body.slice(cursor,index);
   for (const value of before.replace(/\r\n?/g,"\n").split(/\n{2,}/).map(part=>part.trim()).filter(Boolean)) blocks.push({type:"text",value});
   blocks.push({type:"image",value:image.url,alt:image.alt});
   cursor = index + image.token.length;
 }
 for (const value of body.slice(cursor).replace(/\r\n?/g,"\n").split(/\n{2,}/).map(part=>part.trim()).filter(Boolean)) blocks.push({type:"text",value});
 return blocks;
}
export async function CmsPublicDetail({locale,type,slug}:{locale:Locale;type:"page"|"project"|"experience"|"achievement"|"article";slug:string}) {
 const t=copy[locale];
 const routeSegment=type==="page"?"pages":type==="achievement"?"achievements":type==="article"?"articles":type==="experience"?"experience":"projects";
 let document;
 try { document=await getCmsPublicContent({locale,type,slug}); } catch { document=null; }
 if(!document)return <div className="qam-cms-state qam-cms-state-error" role="status"><p>{t.unavailable}</p><p><Link href={"/"+locale+"/"+routeSegment}>{t.back}</Link></p></div>;
 const body=bodyBlocks(document.body);
 const structuredData=createCmsPublicStructuredDataScript(document,locale,siteUrl);
 return <article className="qam-cms-public-detail" aria-labelledby="qam-cms-detail-title">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:structuredData}}/>
  <Link className="qam-cms-detail-back" href={"/"+locale+"/"+routeSegment}>← {t.back}</Link>
  <header>{document.publishedAt?<p className="qam-cms-detail-date">{t.published} · <time dateTime={document.publishedAt}>{new Date(document.publishedAt).toLocaleDateString(locale)}</time></p>:null}
   <h1 id="qam-cms-detail-title">{document.title}</h1><p className="qam-cms-detail-summary">{document.summary}</p></header>
  {document.coverImage?<div className="qam-cms-detail-cover"><Image src={document.coverImage} alt="" fill sizes="(max-width: 900px) 100vw, 900px" priority unoptimized/></div>:null}
  <div className="qam-cms-detail-body qam-cms-preview-text">{body.length?body.map((block,index)=>block.type==="image"?<figure className="qam-cms-inline-image" key={index}><Image src={block.value} alt={block.alt ?? ""} width={1600} height={1100} sizes="(max-width: 900px) 100vw, 900px" unoptimized/><figcaption>{block.alt}</figcaption></figure>:<section key={index}>{renderCmsMarkdown(block.value)}</section>):<p>{document.summary}</p>}</div>
  {document.tags.length?<ul className="qam-cms-detail-tags" aria-label={t.tags}>{document.tags.map(tag=><li key={tag}>{tag}</li>)}</ul>:null}
 </article>;
}
