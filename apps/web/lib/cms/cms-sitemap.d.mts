export type CmsSitemapFrequency = "monthly" | "yearly";
export interface CmsSitemapEntry {
  url: string;
  lastModified?: Date;
  changeFrequency: CmsSitemapFrequency;
  priority: number;
  alternates: { languages: Record<string, string> };
}
export function createCmsSitemapEntries(documents: unknown[], siteUrl: string): CmsSitemapEntry[];
