export interface StaticSitemapEntry {
  url: string;
  changeFrequency: "weekly" | "monthly";
  priority: number;
  alternates: { languages: Record<string, string> };
}

export function createStaticSitemapEntries(
  siteUrl: string,
  achievementSlugs?: readonly string[]
): StaticSitemapEntry[];

export function serializeStaticSitemapXml(
  siteUrl: string,
  achievementSlugs?: readonly string[]
): string;
