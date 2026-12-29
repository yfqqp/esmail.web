import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import { siteUrl } from "../../../lib/site";
import { isIndexingAllowed } from "../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../lib/static-page-metadata.mjs";
import { CmsPublicExplorer } from "../../../lib/cms/cms-public-explorer";
const copy = {
 ar:{title:"الصفحات",intro:"صفحات ومحتوى تعريفي منشور على منصة قمرية.",home:"الرئيسية",about:"عنّي",projects:"المشاريع",contact:"تواصل"},
 en:{title:"Pages",intro:"Published pages and reference content from QAMARIYA.",home:"Home",about:"About",projects:"Projects",contact:"Contact"},
 ru:{title:"Страницы",intro:"Опубликованные страницы и справочные материалы QAMARIYA.",home:"Главная",about:"Обо мне",projects:"Проекты",contact:"Контакты"}
} as const;
export async function generateMetadata({params}:{params:Promise<{locale:string}>}) {
 const {locale}=await params;if(!Object.hasOwn(copy,locale))return {};
 const t=copy[locale as keyof typeof copy];
 return createStaticPageMetadata({locale: locale as keyof typeof copy, path:"/"+locale+"/pages", title:t.title, description:t.intro, siteUrl, indexingAllowed:isIndexingAllowed()});
}
export default async function PagesPage({params}:{params:Promise<{locale:string}>}) {
 const {locale}=await params;if(!Object.hasOwn(copy,locale))notFound();
 const code=locale as keyof typeof copy;const t=copy[code];
 const nav=[[t.home,"/"+code],[t.about,"/"+code+"/about"],[t.projects,"/"+code+"/projects"],[t.contact,"/"+code+"/contact"]] as const;
 return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page">
  <SiteHeader locale={code} nav={nav}/>
  <section className="qam-page-intro"><p className="qam-eyebrow"><span/>Q / PAGES</p><h1>{t.title}</h1><p>{t.intro}</p></section>
  <CmsPublicExplorer locale={code} type="page"/>
  <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={code}/><nav aria-label={code === "ar" ? "روابط ذات صلة" : code === "ru" ? "Связанные страницы" : "Related pages"} className="qam-related-links"><Link href={"/"+code}>{t.home} ↗</Link><Link href={"/"+code+"/about"}>{t.about} ↗</Link><Link href={"/"+code+"/brand"}>{code === "ar" ? "هوية قمرية" : code === "ru" ? "Айдентика QAMARIYA" : "Brand identity"} ↗</Link><Link href={"/"+code+"/projects"}>{t.projects} ↗</Link><Link href={"/"+code+"/experience"}>{code === "ar" ? "المسار" : code === "ru" ? "Опыт" : "Experience"} ↗</Link><Link href={"/"+code+"/achievements"}>{code === "ar" ? "الإنجازات" : code === "ru" ? "Достижения" : "Achievements"} ↗</Link><Link href={"/"+code+"/articles"}>{code === "ar" ? "المقالات" : code === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/"+code+"/social"}>{code === "ar" ? "حساباتي" : code === "ru" ? "Мои аккаунты" : "My links"} ↗</Link><Link href={"/"+code+"/contact"}>{t.contact} ↗</Link></nav></footer>
 </main>;
}
