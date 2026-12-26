"use client";
import Link from "next/link";
export default function SocialLinksNav({ locale, onNavigate }: { locale: string; onNavigate?: () => void }) {
  const labels: Record<string,string> = { ar: "حساباتي", en: "My accounts", ru: "Мои аккаунты" };
  return <Link className="qam-nav-social-link" href={`/${locale}/social`} onClick={onNavigate}>{labels[locale] ?? labels.en}</Link>;
}
