import Link from "next/link";

const labels = {
  ar: { privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", home: "الرئيسية", contact: "تواصل", brand: "هوية قمرية", label: "روابط الموقع والقانون" },
  en: { privacy: "Privacy", terms: "Terms of use", home: "Home", contact: "Contact", brand: "Brand identity", label: "Site and legal links" },
  ru: { privacy: "Конфиденциальность", terms: "Условия использования", home: "Главная", contact: "Контакты", brand: "Фирменный стиль", label: "Ссылки сайта и правовая информация" }
} as const;

export default function LegalFooterLinks({ locale }: { locale: keyof typeof labels }) {
  const t = labels[locale];
  return <nav className="qam-footer-legal" aria-label={t.label}>
    <Link href={`/${locale}/legal/privacy`}>{t.privacy}</Link>
    <Link href={`/${locale}/legal/terms`}>{t.terms}</Link>
    <Link href={`/${locale}/contact`}>{t.contact}</Link>
    <Link href={`/${locale}/brand`}>{t.brand}</Link>
    <Link href={`/${locale}`}>{t.home}</Link>
  </nav>;
}
