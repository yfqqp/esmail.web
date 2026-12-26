export type StaticPageLocale = "ar" | "en" | "ru";
export type StaticPageOpenGraphType = "website" | "article" | "profile";
export interface StaticPageMetadataOptions {
  locale: StaticPageLocale;
  path: string;
  title: string;
  description: string;
  siteUrl: string;
  type?: StaticPageOpenGraphType;
  image?: string | null;
  indexingAllowed?: boolean;
}
export function createStaticPageMetadata(options: StaticPageMetadataOptions): {
  title: string;
  description: string;
  alternates: { canonical: string; languages: Record<string, string> };
  robots: { index: boolean; follow: boolean; googleBot: { index: boolean; follow: boolean; "max-image-preview": "large" } };
  openGraph: { type: StaticPageOpenGraphType; url: string; title: string; description: string; siteName: string; locale: string; images?: Array<{ url: string; width: number; height: number; alt: string }> };
  twitter: { card: "summary" | "summary_large_image"; title: string; description: string; images?: string[] };
};
