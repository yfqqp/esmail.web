import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

const supported = ["ar", "en", "ru"] as const;
type Locale = (typeof supported)[number];

function browserLocale(header: string | null): Locale {
  const candidates = (header ?? "").split(",").map((part) => {
    const [tag, quality] = part.trim().split(";q=");
    return { tag: tag.toLowerCase(), quality: quality ? Number(quality) : 1 };
  }).sort((a, b) => b.quality - a.quality);

  for (const candidate of candidates) {
    const match = supported.find((locale) => candidate.tag === locale || candidate.tag.startsWith(locale + "-"));
    if (match) return match;
  }
  return "en";
}

export default async function IndexPage() {
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const saved = cookieStore.get("qamariya-locale")?.value;
  const locale = supported.includes(saved as Locale)
    ? (saved as Locale)
    : browserLocale(requestHeaders.get("accept-language"));
  redirect(`/${locale}`);
}