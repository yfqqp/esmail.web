import type { Metadata, Viewport } from "next";
import "./../globals.css";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { siteUrl } from "../../lib/site";
import { getStructuredData, serializeStructuredData } from "../../lib/structured-data";
import { isIndexingAllowed } from "../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../lib/static-page-metadata.mjs";

const locales = ["ar", "en", "ru"] as const;
const indexingAllowed = isIndexingAllowed();

export const viewport: Viewport = {
  themeColor: "#F7F4EC"
};

const sharedMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "QAMARIYA — Esmail Almekhlafi", template: "%s | QAMARIYA" },
  description: "QAMARIYA — the personal platform of Esmail Almekhlafi, documenting engineering, robotics, artificial intelligence and creative work.",
  applicationName: "QAMARIYA",
  authors: [{ name: "Esmail Almekhlafi" }],
  creator: "Esmail Almekhlafi",
  publisher: "QAMARIYA",
  manifest: "/favicon/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon/favicon.ico", sizes: "any" }
    ],
    apple: [{ url: "/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
  }
};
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

  return {
    ...sharedMetadata,
    ...createStaticPageMetadata({
      locale,
      path: "/" + locale,
      title: content.title,
      description: content.description,
      siteUrl,
      indexingAllowed
    })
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
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeStructuredData(getStructuredData(locale as Locale)) }}
        />
        {children}
      </body>
    </html>
  );
}
