import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import "../globals.css";

const locales = ["ar", "en", "ru"] as const;
type Locale = (typeof locales)[number];

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();

  const descriptions: Record<Locale, string> = {
    ar: "قمرية — منصة شخصية متعددة اللغات للمشاريع والتعلّم والإنجازات.",
    en: "QAMARIYA — a multilingual home for projects, learning and achievements.",
    ru: "QAMARIYA — многоязычная платформа для проектов, обучения и достижений."
  };

  return {
    title: { default: "QAMARIYA", template: "%s | QAMARIYA" },
    description: descriptions[locale as Locale],
    applicationName: "QAMARIYA",
    robots: { index: false, follow: false }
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
        <div data-locale={locale}>{children}</div>
      </body>
    </html>
  );
}