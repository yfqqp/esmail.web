"use client";
import Link from "next/link";
export default function SocialLinksNav({ locale }: { locale: string }) {
  const labels: Record<string,string> = { ar: "حساباتي", en: "My accounts", ru: "Мои аккаунты" };
  return <Link className="qam-nav-social-link" href={`/${locale}/social`}>{labels[locale] ?? labels.en}</Link>;
}
