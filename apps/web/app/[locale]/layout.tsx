import type { Metadata } from "next";
import "./../globals.css";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { siteUrl } from "../../lib/site";
import { getStructuredData, serializeStructuredData } from "../../lib/structured-data";
import { isIndexingAllowed } from "../../lib/indexing-policy.mjs";

const locales = ["ar", "en", "ru"] as const;
const indexingAllowed = isIndexingAllowed();

const sharedMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "QAMARIYA — Esmail Almekhlafi", template: "%s | QAMARIYA" },
  description: "QAMARIYA — the personal platform of Esmail Almekhlafi, documenting engineering, robotics, artificial intelligence and creative work.",
  applicationName: "QAMARIYA",
  authors: [{ name: "Esmail Almekhlafi" }],
  creator: "Esmail Almekhlafi",
  publisher: "QAMARIYA",
  icons: {
    icon: [
      { url: "/favicon/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32" }
    ],
    apple: "/favicon/apple-touch-icon.png"
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    title: "QAMARIYA — Esmail Almekhlafi",
    description: "Engineering, robotics, artificial intelligence and creative work.",
    siteName: "QAMARIYA",
    locale: "en_US",
    images: [{ url: "/assets/brand/og-image.png", width: 1200, height: 630, alt: "QAMARIYA — Esmail Almekhlafi" }]
  },
  twitter: {
    card: "summary_large_image",
    title: "QAMARIYA — Esmail Almekhlafi",
    description: "Engineering, robotics, artificial intelligence and creative work.",
    images: ["/assets/brand/og-image.png"]
  },
  robots: {
    index: indexingAllowed,
    follow: indexingAllowed,
    googleBot: { index: indexingAllowed, follow: indexingAllowed, "max-image-preview": "large" }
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
    title: content.title,
    description: content.description,
    alternates: {
      canonical: `/${locale}`,
      languages: { ar: "/ar", en: "/en", ru: "/ru", "x-default": "/en" }
    },
    openGraph: {
      ...sharedMetadata.openGraph,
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