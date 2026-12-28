import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../../components/site-header";
import LegalFooterLinks from "../../../components/legal-footer-links";
import { CmsPublicDetail } from "../../../../lib/cms/cms-public-detail";
import { getCmsPublicMetadata } from "../../../../lib/cms/cms-public-metadata";

const locales = ["ar", "en", "ru"] as const;
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as typeof locales[number])) return {};
  const title = locale === "ar" ? "صفحة منشورة" : locale === "ru" ? "Опубликованная страница" : "Published page";
  return getCmsPublicMetadata({ locale: locale as typeof locales[number], type: "page", slug, fallbackTitle: title });
}

export default async function CmsPageDetail({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as typeof locales[number]) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) notFound();
  const code = locale as typeof locales[number];
  const nav = [[code === "ar" ? "الرئيسية" : code === "ru" ? "Главная" : "Home", "/" + code]] as const;
  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page">
    <SiteHeader locale={code} nav={nav} />
    <CmsPublicDetail locale={code} type="page" slug={slug} />
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={code} /><nav aria-label={code === "ar" ? "روابط الصفحة" : code === "ru" ? "Навигация по страницам" : "Page navigation"} className="qam-related-links"><Link href={"/"+code+"/pages"}>{code === "ar" ? "كل الصفحات" : code === "ru" ? "Все страницы" : "All pages"} ↗</Link><Link href={"/"+code+"/projects"}>{code === "ar" ? "المشاريع" : code === "ru" ? "Проекты" : "Projects"} ↗</Link><Link href={"/"+code+"/contact"}>{code === "ar" ? "تواصل" : code === "ru" ? "Контакты" : "Contact"} ↗</Link><Link href={"/"+code+"/articles"}>{code === "ar" ? "المقالات" : code === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/"+code+"/social"}>{code === "ar" ? "حساباتي" : code === "ru" ? "Мои аккаунты" : "My links"} ↗</Link><Link href={"/"+code+"/brand"}>{code === "ar" ? "هوية قمرية" : code === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link><Link href={"/"+code+"/experience"}>{code === "ar" ? "المسار" : code === "ru" ? "Опыт" : "Experience"} ↗</Link><Link href={"/"+code+"/achievements"}>{code === "ar" ? "الإنجازات" : code === "ru" ? "Достижения" : "Achievements"} ↗</Link></nav></footer>
  </main>;
}
