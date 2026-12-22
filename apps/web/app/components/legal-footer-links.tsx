import Link from "next/link";

const labels = {
  ar: { privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", label: "روابط قانونية" },
  en: { privacy: "Privacy", terms: "Terms of use", label: "Legal information" },
  ru: { privacy: "Конфиденциальность", terms: "Условия использования", label: "Правовая информация" }
} as const;

export default function LegalFooterLinks({ locale }: { locale: keyof typeof labels }) {
  const t = labels[locale];
  return <nav className="qam-footer-legal" aria-label={t.label}>
    <Link href={`/${locale}/legal/privacy`}>{t.privacy}</Link>
    <Link href={`/${locale}/legal/terms`}>{t.terms}</Link>
  </nav>;
}
