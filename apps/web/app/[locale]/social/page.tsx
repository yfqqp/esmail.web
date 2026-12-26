import { notFound } from "next/navigation";
import SocialLinksView from "./social-links-view";
import { siteUrl } from "../../../lib/site";
import { isIndexingAllowed } from "../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../lib/static-page-metadata.mjs";

const locales = new Set(["ar", "en", "ru"]);
const titles = { ar: "حساباتي وروابطي", en: "My accounts and links", ru: "Мои аккаунты и ссылки" };
const descriptions = {
  ar: "الحسابات والروابط العامة لإسماعيل المخلافي ومشاريعه.",
  en: "Public profiles and links for Esmail Almekhlafi and his projects.",
  ru: "Публичные профили и ссылки Исмаила Аль-Мехляфи и его проектов."
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!locales.has(locale)) return {};
  const code = locale as "ar" | "en" | "ru";
  return createStaticPageMetadata({
    locale: code, path: "/" + code + "/social", title: titles[code],
    description: descriptions[code], siteUrl, indexingAllowed: isIndexingAllowed()
  });
}

export default async function SocialPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!locales.has(locale)) notFound();
  return <SocialLinksView locale={locale as "ar" | "en" | "ru"} />;
}
