"use client";
import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { filterProjects, parseProjectSearchState, serializeProjectSearchState, type SearchableProject } from "../../lib/project-search.mjs";
import type { PortfolioLocale } from "../../lib/portfolio";

const projectSlugs: Record<string, string> = { "01": "smart-tank", "02": "smart-farm", "03": "doctor-assistant-robot", "04": "safe-home", "05": "autonomous-navigation-robot" };
const copy = {
 ar:{search:"ابحث في المشاريع",searchHint:"اسم المشروع أو التقنية أو المجال",all:"كل المجالات",reset:"مسح البحث والفلاتر",count:(shown:number,total:number)=>`عرض ${shown} من ${total} مشاريع`,empty:"ما لقينا مشاريع تطابق بحثك. جرّب كلمة ثانية أو امسح الفلاتر.",open:"اقرأ دراسة المشروع",challenge:"التحدي",approach:"النهج",outcome:"النتيجة",filters:"تصفية حسب المجال"},
 en:{search:"Search projects",searchHint:"Project, technology or field",all:"All fields",reset:"Clear search and filters",count:(shown:number,total:number)=>`Showing ${shown} of ${total} projects`,empty:"No projects match your search. Try another term or clear the filters.",open:"Read project case study",challenge:"Challenge",approach:"Approach",outcome:"Outcome",filters:"Filter by field"},
 ru:{search:"Поиск проектов",searchHint:"Название, технология или направление",all:"Все направления",reset:"Сбросить поиск и фильтры",count:(shown:number,total:number)=>`Показано проектов: ${shown} из ${total}`,empty:"По вашему запросу ничего не найдено. Измените запрос или сбросьте фильтры.",open:"Описание проекта",challenge:"Задача",approach:"Подход",outcome:"Результат",filters:"Фильтр по направлению"}
} as const;
export default function ProjectsExplorer({locale,items,status}:{locale:PortfolioLocale;items:readonly SearchableProject[];status:string}) {
 const [query,setQuery]=useState(""); const [category,setCategory]=useState("all"); const [urlReady,setUrlReady]=useState(false); const labels=copy[locale]; const resultsId=useId();
 const categories=useMemo(()=>[...new Set(items.map(item=>item.category))],[items]);
 useEffect(()=>{
  const readFromUrl=()=>{
   const state=parseProjectSearchState(window.location.search,categories);
   setQuery(state.query);
   setCategory(state.category);
  };
  readFromUrl();
  setUrlReady(true);
  window.addEventListener("popstate",readFromUrl);
  return ()=>window.removeEventListener("popstate",readFromUrl);
 },[categories]);
 useEffect(()=>{
  if(!urlReady)return;
  const search=serializeProjectSearchState(query,category,window.location.search);
  const nextUrl=window.location.pathname+search+window.location.hash;
  const currentUrl=window.location.pathname+window.location.search+window.location.hash;
  if(nextUrl!==currentUrl)window.history.replaceState(window.history.state,"",nextUrl);
 },[category,query,urlReady]);
 const filtered=useMemo(()=>filterProjects(items,{query,category}),[category,items,query]);
 return <>
  <div className="qam-project-explorer" role="search" aria-label={labels.search}>
   <label className="qam-project-search"><span>{labels.search}</span><input name="project-search" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder={labels.searchHint} autoComplete="off" maxLength={120} aria-controls={resultsId}/></label>
   <div className="qam-project-filter-group" role="group" aria-label={labels.filters}>
    <button type="button" className={category==="all"?"is-active":""} aria-pressed={category==="all"} aria-controls={resultsId} onClick={()=>setCategory("all")}>{labels.all}</button>
    {categories.map(item=><button type="button" key={item} className={category===item?"is-active":""} aria-pressed={category===item} aria-controls={resultsId} onClick={()=>setCategory(item)}>{item}</button>)}
   </div>
   <div className="qam-project-explorer-meta"><p aria-live="polite" aria-atomic="true">{labels.count(filtered.length,items.length)}</p><button type="button" className="qam-project-reset" onClick={()=>{setQuery("");setCategory("all");}} disabled={!query&&category==="all"}>{labels.reset}</button></div>
  </div>
  <div className="qam-project-results" id={resultsId}>
   {filtered.length?filtered.map(project=>{const slug=projectSlugs[project.number];return <article className="qam-project-card" key={project.number}>
    <div className="qam-project-index">{project.number}</div><div className="qam-project-main">
     <p className="qam-project-category">{project.category}</p><h2><Link href={"/"+locale+"/projects/"+slug}>{project.name} ↗</Link></h2>
     <p className="qam-project-summary">{project.summary}</p><Link className="qam-project-open" href={"/"+locale+"/projects/"+slug}>{labels.open} ↗</Link>
     <div className="qam-project-details"><div><h3>{labels.challenge}</h3><p>{project.challenge}</p></div><div><h3>{labels.approach}</h3><p>{project.approach}</p></div><div><h3>{labels.outcome}</h3><p>{project.outcome}</p></div></div>
     <ul className="qam-tags">{project.tags.map(tag=><li key={tag}>{tag}</li>)}</ul>
    </div><div className="qam-project-status">{status}</div>
   </article>; }):<p className="qam-project-empty" role="status" aria-live="polite">{labels.empty}</p>}
  </div>
 </>;
}
