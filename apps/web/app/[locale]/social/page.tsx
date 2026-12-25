import { notFound } from "next/navigation";
import SocialLinksView from "./social-links-view";

const locales = new Set(["ar", "en", "ru"]);

export default async function SocialPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!locales.has(locale)) notFound();
  return <SocialLinksView locale={locale as "ar" | "en" | "ru"} />;
}
