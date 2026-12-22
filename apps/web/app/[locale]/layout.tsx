import { notFound } from "next/navigation";

const locales = ["ar", "en", "ru"] as const;
type Locale = (typeof locales)[number];

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();

  const isArabic = locale === "ar";
  return (
    <div lang={locale} dir={isArabic ? "rtl" : "ltr"} data-locale={locale}>
      {children}
    </div>
  );
}