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
  const title = locale === "ar" ? "إنجاز منشور" : locale === "ru" ? "Опубликованное достижение" : "Published achievement";
  return getCmsPublicMetadata({ locale: locale as typeof locales[number], type: "achievement", slug, fallbackTitle: title });
}

export default async function AchievementDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as typeof locales[number]) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) notFound();
  const code = locale as typeof locales[number];
  const nav = [[code === "ar" ? "الرئيسية" : code === "ru" ? "Главная" : "Home", "/" + code], [code === "ar" ? "الإنجازات" : code === "ru" ? "Достижения" : "Achievements", "/" + code + "/achievements"]] as const;
  return <main id="main-content" tabIndex={-1} className="qam-page qam-portfolio-page qam-cms-public-page">
    <SiteHeader locale={code} nav={nav} />
    <CmsPublicDetail locale={code} type="achievement" slug={slug} />
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={code} /><span>Q / RECORD</span></footer>
  </main>;
}
