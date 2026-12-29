import Link from "next/link";
import Image from "next/image";
import { getCmsPublicContent } from "./cms-public-content";
import { createCmsPublicStructuredDataScript } from "./cms-structured-data.mjs";
import { splitCmsBodyImages } from "./cms-media-usage.mjs";
import { renderCmsMarkdown } from "./cms-body-markdown";
import { siteUrl } from "../site";

type Locale = "ar" | "en" | "ru";
const copy = {
 ar: { unavailable:"هذا المحتوى غير متاح أو لم يعد منشوراً.", back:"العودة إلى المحتوى", tags:"وسوم", published:"نُشر في" },
 en: { unavailable:"This content is unavailable or is no longer published.", back:"Back to content", tags:"Tags", published:"Published" },
 ru: { unavailable:"Материал недоступен или больше не опубликован.", back:"Назад к материалам", tags:"Теги", published:"Опубликовано" }
} as const;
function bodyBlocks(body: string) {
 return splitCmsBodyImages(body);
}

export async function CmsPublicDetail({locale,type,slug}:{locale:Locale;type:"page"|"project"|"experience"|"achievement"|"article";slug:string}) {
 const t=copy[locale];
 const routeSegment=type==="page"?"pages":type==="achievement"?"achievements":type==="article"?"articles":type==="experience"?"experience":"projects";
 let document;
 try { document=await getCmsPublicContent({locale,type,slug}); } catch { document=null; }
 if(!document)return <div className="qam-cms-state qam-cms-state-error" role="status"><p>{t.unavailable}</p><p><Link href={"/"+locale+"/"+routeSegment}>{t.back}</Link></p></div>;
 const body=bodyBlocks(document.body);
 const structuredData=createCmsPublicStructuredDataScript(document,locale,siteUrl);
 const relatedCopy = {
  ar: { heading:"تابع الاستكشاف", home:"الرئيسية", projects:"المشاريع", articles:"المقالات", experience:"المسار", achievements:"الإنجازات", contact:"تواصل" },
  en: { heading:"Keep exploring", home:"Home", projects:"Projects", articles:"Articles", experience:"Experience", achievements:"Achievements", contact:"Contact" },
  ru: { heading:"Продолжить знакомство", home:"Главная", projects:"Проекты", articles:"Статьи", experience:"Опыт", achievements:"Достижения", contact:"Контакты" }
 }[locale];
 const related = type === "project"
  ? [["articles",relatedCopy.articles],["experience",relatedCopy.experience],["contact",relatedCopy.contact]]
  : type === "article"
   ? [["projects",relatedCopy.projects],["experience",relatedCopy.experience],["achievements",relatedCopy.achievements]]
   : type === "experience" || type === "achievement"
    ? [["projects",relatedCopy.projects],["articles",relatedCopy.articles],["achievements",relatedCopy.achievements]]
    : [["home",relatedCopy.home],["projects",relatedCopy.projects],["articles",relatedCopy.articles]];
 const relatedPaths: Record<string,string> = { home:"", projects:"projects", articles:"articles", experience:"experience", achievements:"achievements", contact:"contact" };
 return <article className="qam-cms-public-detail" aria-labelledby="qam-cms-detail-title">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:structuredData}}/>
  <Link className="qam-cms-detail-back" href={"/"+locale+"/"+routeSegment}>← {t.back}</Link>
  <header>{document.publishedAt?<p className="qam-cms-detail-date">{t.published} · <time dateTime={document.publishedAt}>{new Date(document.publishedAt).toLocaleDateString(locale)}</time></p>:null}
   <h1 id="qam-cms-detail-title">{document.title}</h1><p className="qam-cms-detail-summary">{document.summary}</p></header>
  {document.coverImage?<div className="qam-cms-detail-cover"><Image src={document.coverImage} alt={document.title} fill sizes="(max-width: 900px) 100vw, 900px" priority unoptimized/></div>:null}
  <div className="qam-cms-detail-body qam-cms-preview-text">{body.length?body.map((block,index)=>block.type==="image"?<figure className="qam-cms-inline-image" key={index}><Image src={block.value} alt={block.alt ?? ""} width={1600} height={1100} sizes="(max-width: 900px) 100vw, 900px" unoptimized/>{block.alt ? <figcaption>{block.alt}</figcaption> : null}</figure>:<section key={index}>{renderCmsMarkdown(block.value)}</section>):<p>{document.summary}</p>}</div>
  {document.tags.length?<ul className="qam-cms-detail-tags" aria-label={t.tags}>{document.tags.map(tag=><li key={tag}>{tag}</li>)}</ul>:null}
  <nav className="qam-cms-related" aria-label={relatedCopy.heading}>
   <p>{relatedCopy.heading}</p>
   <div>{related.map(([key,label])=><Link key={key} href={"/"+locale+(relatedPaths[key] ? "/"+relatedPaths[key] : "")}>{label}<span aria-hidden="true">↗</span></Link>)}</div>
  </nav>
 </article>;
}
