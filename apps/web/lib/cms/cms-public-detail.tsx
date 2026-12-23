"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CmsPublicApiClient, type CmsPublicContentDetail, type CmsPublicContentType } from "./cms-public-api-client.mjs";
type Locale = "ar" | "en" | "ru";
const copy = {
 ar: { loading:"جارٍ تحميل المحتوى…", unavailable:"هذا المحتوى غير متاح أو لم يعد منشوراً.", retry:"إعادة المحاولة", back:"العودة إلى المحتوى", tags:"وسوم", published:"نُشر في" },
 en: { loading:"Loading content…", unavailable:"This content is unavailable or is no longer published.", retry:"Try again", back:"Back to content", tags:"Tags", published:"Published" },
 ru: { loading:"Загрузка материала…", unavailable:"Материал недоступен или больше не опубликован.", retry:"Повторить", back:"Назад к материалам", tags:"Теги", published:"Опубликовано" }
} as const;
function paragraphs(body: unknown): string[] {
 if(typeof body!=="string") return [];
 return body.replace(/\r\n?/g,"\n").split(/\n{2,}/).map(part=>part.trim()).filter(Boolean);
}
export function CmsPublicDetail({locale,type,slug}:{locale:Locale;type:CmsPublicContentType;slug:string}) {
 const t=copy[locale];
 const routeSegment=type==="page"?"pages":type==="achievement"?"achievements":type==="article"?"articles":type==="experience"?"experience":"projects";
 const [document,setDocument]=useState<CmsPublicContentDetail|null>(null);
 const [loading,setLoading]=useState(true); const [error,setError]=useState(false); const [attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);setError(false);
  new CmsPublicApiClient().getPublishedBySlug({locale,type,slug})
   .then(result=>{if(active){setDocument(result);setLoading(false);}})
   .catch(()=>{if(active){setError(true);setLoading(false);}});
  return()=>{active=false;};
 },[locale,type,slug,attempt]);
 if(loading)return <p className="qam-cms-state" role="status">{t.loading}</p>;
 if(error||!document)return <div className="qam-cms-state qam-cms-state-error" role="alert"><p>{t.unavailable}</p><button type="button" onClick={()=>setAttempt(value=>value+1)}>{t.retry}</button><p><Link href={"/"+locale+"/"+routeSegment}>{t.back}</Link></p></div>;
 const body=paragraphs(document.body);
 return <article className="qam-cms-public-detail">
  <Link className="qam-cms-detail-back" href={"/"+locale+"/"+routeSegment}>← {t.back}</Link>
  <header><p className="qam-cms-detail-date">{document.publishedAt?t.published+" · "+new Date(document.publishedAt).toLocaleDateString(locale):""}</p>
   <h1>{document.title}</h1><p className="qam-cms-detail-summary">{document.summary}</p></header>
  {document.coverImage?<div className="qam-cms-detail-cover"><Image src={document.coverImage} alt="" fill sizes="(max-width: 900px) 100vw, 900px" priority unoptimized/></div>:null}
  <div className="qam-cms-detail-body">{body.length?body.map((paragraph,index)=><p key={index}>{paragraph}</p>):<p>{document.summary}</p>}</div>
  {document.tags.length?<ul className="qam-cms-detail-tags" aria-label={t.tags}>{document.tags.map(tag=><li key={tag}>{tag}</li>)}</ul>:null}
 </article>;
}
