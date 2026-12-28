"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SocialLinksNav({ locale, onNavigate }: { locale: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const labels: Record<string, string> = { ar: "حساباتي", en: "My accounts", ru: "Мои аккаунты" };
  const href = `/${locale}/social`;
  const isCurrent = pathname === href || pathname.startsWith(href + "/");

  return (
    <Link
      className="qam-nav-social-link"
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      onClick={onNavigate}
    >
      {labels[locale] ?? labels.en}
    </Link>
  );
}
