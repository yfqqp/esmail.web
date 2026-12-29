import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../../components/site-header";
import LegalFooterLinks from "../../../components/legal-footer-links";
import { CmsPublicDetail } from "../../../../lib/cms/cms-public-detail";
import { getCmsPublicMetadata } from "../../../../lib/cms/cms-public-metadata";
import { getCmsPublicContent } from "../../../../lib/cms/cms-public-content";

const locales = ["ar", "en", "ru"] as const;
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as typeof locales[number]) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return {};
  const fallbackTitle = locale === "ar" ? "خبرة منشورة" : locale === "ru" ? "Опубликованный опыт" : "Published experience";
  return getCmsPublicMetadata({ locale: locale as typeof locales[number], type: "experience", slug, fallbackTitle });
}

export default async function ExperienceDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as typeof locales[number]) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) notFound();
  let published;
  try { published = await getCmsPublicContent({ locale: locale as typeof locales[number], type: "experience", slug }); } catch { published = undefined; }
  if (published === null) notFound();
  const code = locale as typeof locales[number];
  const home = code === "ar" ? "الرئيسية" : code === "ru" ? "Главная" : "Home";
  const experience = code === "ar" ? "المسار" : code === "ru" ? "Опыт" : "Experience";
  const nav = [[home, "/" + code], [experience, "/" + code + "/experience"]] as const;
  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page">
    <SiteHeader locale={code} nav={nav} />
    <CmsPublicDetail locale={code} type="experience" slug={slug} />
    <footer className="qam-footer">
      <span>© {new Date().getFullYear()} QAMARIYA</span>
      <LegalFooterLinks locale={code} />
      <nav aria-label={code === "ar" ? "روابط المسار" : code === "ru" ? "Навигация по опыту" : "Experience navigation"} className="qam-related-links">
        <Link href={"/" + code + "/experience"}>{experience} ↗</Link>
        <Link href={"/" + code + "/achievements"}>{code === "ar" ? "الإنجازات" : code === "ru" ? "Достижения" : "Achievements"} ↗</Link>
        <Link href={"/" + code + "/projects"}>{code === "ar" ? "المشاريع" : code === "ru" ? "Проекты" : "Projects"} ↗</Link>
        <Link href={"/" + code + "/articles"}>{code === "ar" ? "المقالات" : code === "ru" ? "Статьи" : "Articles"} ↗</Link>
        <Link href={"/" + code + "/contact"}>{code === "ar" ? "تواصل" : code === "ru" ? "Контакты" : "Contact"} ↗</Link>
        <Link href={"/" + code + "/social"}>{code === "ar" ? "حساباتي" : code === "ru" ? "Мои аккаунты" : "My links"} ↗</Link>
      </nav>
    </footer>
  </main>;
}
