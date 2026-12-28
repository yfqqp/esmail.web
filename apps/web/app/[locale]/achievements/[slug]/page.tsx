import Link from "next/link";
import {notFound} from "next/navigation";
import SiteHeader from "../../../components/site-header";
import LegalFooterLinks from "../../../components/legal-footer-links";
import {CmsPublicDetail} from "../../../../lib/cms/cms-public-detail";
import {getCmsPublicMetadata} from "../../../../lib/cms/cms-public-metadata";
import {getCmsPublicContent} from "../../../../lib/cms/cms-public-content";
import {getAchievement,type AchievementLocale} from "../../../../lib/achievements.mjs";
import {siteUrl} from "../../../../lib/site";
import {isIndexingAllowed} from "../../../../lib/indexing-policy.mjs";
import {createStaticPageMetadata} from "../../../../lib/static-page-metadata.mjs";
const locales=["ar","en","ru"] as const;
function serializeJsonLd(value:unknown){return JSON.stringify(value).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");}
const copy={ar:{home:"الرئيسية",list:"الإنجازات",context:"عن المشاركة",facts:"ملخص الإنجاز",documents:"عرض الشهادات والوثائق",projects:"استكشف المشاريع"},en:{home:"Home",list:"Achievements",context:"About the participation",facts:"Achievement at a glance",documents:"View certificates and documents",projects:"Explore projects"},ru:{home:"Главная",list:"Достижения",context:"Об участии",facts:"Кратко о достижении",documents:"Сертификаты и документы",projects:"Посмотреть проекты"}} as const;
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{locale:string;slug:string}>}) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as typeof locales[number]) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return {};
  const a = getAchievement(slug);
  if (!a) {
    const title = locale === "ar" ? "إنجاز منشور" : locale === "ru" ? "Опубликованное достижение" : "Published achievement";
    return getCmsPublicMetadata({ locale: locale as typeof locales[number], type: "achievement", slug, fallbackTitle: title });
  }
  const code = locale as AchievementLocale;
  const item = a.translations[code];
  return createStaticPageMetadata({ locale: code, path: "/" + locale + "/achievements/" + slug, title: item.title, description: item.summary, siteUrl, type: "article", indexingAllowed: isIndexingAllowed() });
}
export default async function AchievementDetailPage({params}:{params:Promise<{locale:string;slug:string}>}){const {locale,slug}=await params;if(!locales.includes(locale as typeof locales[number])||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>120)notFound();const code=locale as AchievementLocale,a=getAchievement(slug),t=copy[code];const nav=[[t.home,"/"+code],[t.list,"/"+code+"/achievements"],[code==="ar"?"المشاريع":code==="ru"?"Проекты":"Projects","/"+code+"/projects"]] as const;if(!a){let published;try{published=await getCmsPublicContent({locale:code,type:"achievement",slug});}catch{published=undefined;}if(published===null)notFound();return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page"><SiteHeader locale={code} nav={nav}/><CmsPublicDetail locale={code} type="achievement" slug={slug}/><footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={code}/><nav aria-label={code === "ar" ? "روابط ذات صلة" : code === "ru" ? "Связанные страницы" : "Related pages"} className="qam-related-links"><Link href={"/"+code+"/achievements"}>{t.list} ↗</Link><Link href={"/"+code+"/experience"}>{code === "ar" ? "المسار" : code === "ru" ? "Опыт" : "Experience"} ↗</Link><Link href={"/"+code+"/projects"}>{t.projects} ↗</Link><Link href={"/"+code+"/contact"}>{code === "ar" ? "تواصل" : code === "ru" ? "Контакты" : "Contact"} ↗</Link></nav></footer></main>;}const x=a.translations[code];const structuredData={"@context":"https://schema.org","@type":"CreativeWork",name:x.title,description:x.summary,dateCreated:String(a.year),award:x.award,inLanguage:code,about:["Robotics","Artificial intelligence"]};return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-achievement-detail-page"><SiteHeader locale={code} nav={nav}/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(structuredData)}}/><article className="qam-achievement-detail"><Link className="qam-achievement-back" href={"/"+code+"/achievements"}>← {t.list}</Link><header className="qam-achievement-detail-heading"><p className="qam-eyebrow"><span/>Q / RECOGNITION · {a.year}</p><p className="qam-achievement-award">{x.award}</p><h1>{x.title}</h1><p className="qam-achievement-date">{x.date}</p><p className="qam-achievement-summary">{x.summary}</p></header><section className="qam-achievement-context"><p className="qam-eyebrow"><span/>{t.context}</p><p>{x.context}</p></section><section className="qam-achievement-facts" aria-labelledby="achievement-facts-title"><h2 id="achievement-facts-title">{t.facts}</h2><ul>{x.facts.map(f=><li key={f}>{f}</li>)}</ul></section><div className="qam-achievement-actions"><Link className="qam-button qam-button-primary" href={"/"+code+"/experience#achievement-documents"}>{t.documents} ↗</Link><Link className="qam-button qam-button-quiet" href={"/"+code+"/projects"}>{t.projects} ↗</Link></div></article><footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={code}/><Link href={"/"+code+"/achievements"}>{t.list} ↗</Link></footer></main>;}
