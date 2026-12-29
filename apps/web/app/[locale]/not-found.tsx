"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

const messages = {
  ar: {
    eyebrow: "قمرية / الصفحة غير موجودة",
    title: "يبدو أن هذه الصفحة سلكت طريقاً آخر.",
    description: "قد يكون العنوان غير صحيح، أو ربما نُقلت الصفحة إلى مكان آخر.",
    home: "العودة إلى الرئيسية",
    projects: "استكشاف المشاريع"
  },
  en: {
    eyebrow: "QAMARIYA / PAGE NOT FOUND",
    title: "This page seems to have taken another path.",
    description: "The address may be incorrect, or the page may have moved.",
    home: "Return to homepage",
    projects: "Explore projects"
  },
  ru: {
    eyebrow: "QAMARIYA / СТРАНИЦА НЕ НАЙДЕНА",
    title: "Кажется, эта страница пошла другим путём.",
    description: "Возможно, адрес указан неверно или страница была перемещена.",
    home: "На главную",
    projects: "Смотреть проекты"
  }
} as const;

type Locale = keyof typeof messages;

export default function LocalizedNotFound() {
  const params = useParams<{ locale?: string }>();
  const locale: Locale = params?.locale && params.locale in messages
    ? params.locale as Locale
    : "en";
  const t = messages[locale];

  return (
    <main className="qam-error-page" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <span className="qam-error-mark" aria-hidden="true">404</span>
      <p className="qam-eyebrow">{t.eyebrow}</p>
      <h1>{t.title}</h1>
      <p>{t.description}</p>
      <div className="qam-actions">
        <Link className="qam-button qam-button-primary" href={`/${locale}`}>{t.home} ↗</Link>
        <Link className="qam-button qam-button-quiet" href={`/${locale}/projects`}>{t.projects} ↗</Link>
      </div>
      <nav aria-label={locale === "ar" ? "تغيير اللغة" : locale === "ru" ? "Выбор языка" : "Choose language"} className="qam-error-languages">
        <Link href="/ar" lang="ar">العربية</Link>
        <Link href="/en" lang="en">English</Link>
        <Link href="/ru" lang="ru">Русский</Link>
      </nav>
    </main>
  );
}
