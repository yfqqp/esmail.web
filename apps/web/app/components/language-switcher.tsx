"use client";

import { usePathname, useRouter } from "next/navigation";

const locales = [
  { code: "ar", label: "ع", name: "العربية" },
  { code: "en", label: "EN", name: "English" },
  { code: "ru", label: "РУ", name: "Русский" }
] as const;

const groupLabels: Record<string, string> = {
  ar: "اختيار اللغة",
  en: "Choose language",
  ru: "Выбор языка"
};

export default function LanguageSwitcher({ locale }: { locale: string }) {
  const router = useRouter();
  const pathname = usePathname();

  function selectLanguage(nextLocale: (typeof locales)[number]["code"]) {
    if (nextLocale === locale) return;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `qamariya-locale=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    const localizedPath = pathname.replace(/^\/(ar|en|ru)(?=\/|$)/, `/${nextLocale}`);
    router.push(localizedPath + window.location.search + window.location.hash);
  }

  return (
    <div className="qam-languages" role="group" aria-label={groupLabels[locale] ?? groupLabels.en}>
      {locales.map((item) => (
        <button
          key={item.code}
          type="button"
          aria-label={item.name}
          aria-pressed={locale === item.code}
          title={item.name}
          onClick={() => selectLanguage(item.code)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
