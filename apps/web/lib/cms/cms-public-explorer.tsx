"use client";
import { useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { CmsPublicApiClient, type CmsPublicContentPage, type CmsPublicContentType } from "./cms-public-api-client.mjs";
type Locale = "ar" | "en" | "ru";
const copy = {
 ar: { search:"ابحث في المحتوى المنشور", submit:"بحث", loading:"جارٍ تحميل المحتوى…", results:"نتائج المحتوى المنشور", retry:"إعادة المحاولة", unavailable:"تعذر تحميل المحتوى المنشور حالياً.", empty:"لا يوجد محتوى منشور يطابق بحثك.", count:"عنصر منشور", next:"المزيد", back:"إلغاء البحث", tags:"وسوم", open:"اقرأ المزيد" },
 en: { search:"Search published content", submit:"Search", loading:"Loading published content…", results:"Published content results", retry:"Try again", unavailable:"Published content is temporarily unavailable.", empty:"No published content matches your search.", count:"published items", next:"Load more", back:"Clear search", tags:"Tags", open:"Read more" },
 ru: { search:"Поиск опубликованных материалов", submit:"Найти", loading:"Загрузка опубликованных материалов…", results:"Результаты публикаций", retry:"Повторить", unavailable:"Опубликованные материалы временно недоступны.", empty:"По вашему запросу ничего не найдено.", count:"опубликованных материалов", next:"Загрузить ещё", back:"Очистить поиск", tags:"Теги", open:"Читать далее" }
} as const;
type PublishedItem = CmsPublicContentPage["items"][number];
function mergePublishedItems(current: PublishedItem[], incoming: PublishedItem[]) {
 const seen = new Set(current.map(item => item.type + ":" + item.slug));
 const merged = [...current];
 for (const item of incoming) {
  const key = item.type + ":" + item.slug;
  if (seen.has(key)) continue;
  seen.add(key);
  merged.push(item);
 }
 return merged;
}
export function CmsPublicExplorer({ locale, type }: { locale: Locale; type: CmsPublicContentType }) {
 const searchId=useId();
 const t=copy[locale]; const routeSegment=type==="page"?"pages":type==="achievement"?"achievements":type==="article"?"articles":type==="experience"?"experience":"projects"; const [query,setQuery]=useState(""); const [appliedQuery,setAppliedQuery]=useState("");
 const [page,setPage]=useState<CmsPublicContentPage|null>(null); const [cursor,setCursor]=useState<string|undefined>();
 const [items,setItems]=useState<CmsPublicContentPage["items"]>([]); const [loading,setLoading]=useState(true);
 const [error,setError]=useState(false); const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  setQuery("");setAppliedQuery("");setCursor(undefined);setPage(null);setItems([]);setError(false);
 },[locale,type]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);
  new CmsPublicApiClient().listPublished({locale,type,search:appliedQuery||undefined,limit:12,cursor})
   .then(result=>{if(!active)return;setPage(result);setItems(previous=>mergePublishedItems(cursor?previous:[],result.items));setLoading(false);})
   .catch(()=>{if(!active)return;setError(true);setLoading(false);});
  return()=>{active=false;};
 },[locale,type,appliedQuery,cursor,attempt]);
 function submitSearch(event:FormEvent<HTMLFormElement>){event.preventDefault();setCursor(undefined);setPage(null);setItems([]);setAppliedQuery(query.trim().slice(0,100));setAttempt(value=>value+1);}
 function clearSearch(){setQuery("");setAppliedQuery("");setCursor(undefined);setPage(null);setItems([]);setAttempt(value=>value+1);}
 return <section className="qam-cms-public-explorer" aria-busy={loading}>
  <form className="qam-cms-public-search" onSubmit={submitSearch} role="search" aria-label={t.search}>
   <label htmlFor={searchId}>{t.search}</label><div>
    <input id={searchId} name="q" type="search" maxLength={100} autoComplete="off" value={query} onChange={event=>setQuery(event.target.value)}/>
    <button type="submit">{t.submit}</button>
    {appliedQuery?<button type="button" className="qam-cms-search-clear" onClick={clearSearch}>{t.back}</button>:null}
   </div>
  </form>
  {page?<p className="qam-cms-result-count" aria-live="polite">{items.length} / {page.total} {t.count}</p>:null}
  {loading?<p className="qam-cms-state" role="status" aria-live="polite">{t.loading}</p>:null}
  {error?<div className="qam-cms-state qam-cms-state-error" role="alert"><p>{t.unavailable}</p><button type="button" onClick={()=>setAttempt(value=>value+1)}>{t.retry}</button></div>:null}
  {!loading&&!error&&items.length===0?<p className="qam-cms-state" role="status">{t.empty}</p>:null}
  <div className="qam-cms-card-grid" role="list" aria-label={t.results}>{items.map((item,index)=><article className="qam-cms-card" role="listitem" key={item.type+":"+item.slug}>
   {item.coverImage?<Link className="qam-cms-card-image" href={"/"+locale+"/"+routeSegment+"/"+item.slug} aria-label={item.title}>
    <Image src={item.coverImage} alt={item.title} fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw" priority={index===0} unoptimized/>
   </Link>:null}
   <div className="qam-cms-card-content">
    {item.publishedAt?<time className="qam-cms-card-date" dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleDateString(locale)}</time>:null}
    <h2><Link href={"/"+locale+"/"+routeSegment+"/"+item.slug}>{item.title}</Link></h2><p>{item.summary}</p>
    {item.tags.length?<ul aria-label={t.tags}>{item.tags.map(tag=><li key={tag}>{tag}</li>)}</ul>:null}
    <Link className="qam-cms-card-link" href={"/"+locale+"/"+routeSegment+"/"+item.slug}>{t.open} <span aria-hidden="true">↗</span></Link>
   </div>
  </article>)}</div>
  {page?.nextCursor&&!error?<div className="qam-cms-load-more"><button type="button" aria-label={t.next} disabled={loading} onClick={()=>setCursor(page.nextCursor??undefined)}>{loading?t.loading:t.next}</button></div>:null}
 </section>;
}
