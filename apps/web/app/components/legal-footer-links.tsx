"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const labels = {
  ar: { privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", home: "الرئيسية", contact: "تواصل", brand: "هوية قمرية", label: "روابط الموقع والقانون" },
  en: { privacy: "Privacy", terms: "Terms of use", home: "Home", contact: "Contact", brand: "Brand identity", label: "Site and legal links" },
  ru: { privacy: "Конфиденциальность", terms: "Условия использования", home: "Главная", contact: "Контакты", brand: "Фирменный стиль", label: "Ссылки сайта и правовая информация" }
} as const;

export default function LegalFooterLinks({ locale }: { locale: keyof typeof labels }) {
  const t = labels[locale];
  const pathname = usePathname();
  const href = (path: string) => `/${locale}${path}`;
  const current = (path: string) => pathname === href(path) || (path !== "" && pathname.startsWith(href(path) + "/"));
  return <nav className="qam-footer-legal" aria-label={t.label}>
    <Link href={href("/legal/privacy")} aria-current={current("/legal/privacy") ? "page" : undefined}>{t.privacy}</Link>
    <Link href={href("/legal/terms")} aria-current={current("/legal/terms") ? "page" : undefined}>{t.terms}</Link>
    <Link href={href("/contact")} aria-current={current("/contact") ? "page" : undefined}>{t.contact}</Link>
    <Link href={href("/brand")} aria-current={current("/brand") ? "page" : undefined}>{t.brand}</Link>
    <Link href={href("")} aria-current={current("") ? "page" : undefined}>{t.home}</Link>
  </nav>;
}
