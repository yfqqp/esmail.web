import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";

const locales = ["ar", "en", "ru"] as const;
type Locale = (typeof locales)[number];

const localizedMetadata: Record<Locale, { title: string; description: string }> = {
  ar: {
    title: "إسماعيل المخلافي — قمرية",
    description: "المنصة الشخصية لإسماعيل المخلافي: الهندسة والروبوتات والذكاء الاصطناعي والمشاريع الإبداعية."
  },
  en: {
    title: "Esmail Almekhlafi — QAMARIYA",
    description: "The personal platform of Esmail Almekhlafi, exploring engineering, robotics, artificial intelligence and creative work."
  },
  ru: {
    title: "Исмаил Аль-Мехляфи — QAMARIYA",
    description: "Личная платформа Исмаила Аль-Мехляфи: инженерия, робототехника, искусственный интеллект и творческие проекты."
  }
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!locales.includes(raw as Locale)) return {};
  const locale = raw as Locale;
  const content = localizedMetadata[locale];
  const siteUrl = "https://yfqqp.github.io/esmail.web";

  return {
    title: content.title,
    description: content.description,
    alternates: {
      canonical: `/${locale}`,
      languages: { ar: "/ar", en: "/en", ru: "/ru", "x-default": "/en" }
    },
    openGraph: {
      title: content.title,
      description: content.description,
      url: `${siteUrl}/${locale}`,
      locale: locale === "ar" ? "ar_SA" : locale === "ru" ? "ru_RU" : "en_US"
    }
  };
}

export default async function LocaleLayout({
  children,
  params
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();

  return (
    <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} data-locale={locale}>
      {children}
    </div>
  );
}