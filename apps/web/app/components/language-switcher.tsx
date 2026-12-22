"use client";

import { usePathname, useRouter } from "next/navigation";

const locales = [
  { code: "ar", label: "ع", name: "العربية" },
  { code: "en", label: "EN", name: "English" },
  { code: "ru", label: "РУ", name: "Русский" }
] as const;

export default function LanguageSwitcher({ locale }: { locale: string }) {
  const router = useRouter();
  const pathname = usePathname();

  function selectLanguage(nextLocale: (typeof locales)[number]["code"]) {
    document.cookie = `qamariya-locale=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    const localizedPath = pathname.replace(/^\/(ar|en|ru)(?=\/|$)/, `/${nextLocale}`);
    router.push(localizedPath);
    router.refresh();
  }

  return (
    <div className="qam-languages" role="group" aria-label="Choose language">
      {locales.map((item) => (
        <button
          key={item.code}
          type="button"
          aria-label={item.name}
          aria-current={locale === item.code ? "page" : undefined}
          disabled={locale === item.code}
          onClick={() => selectLanguage(item.code)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
