export type CmsVersionDiffKind = "added" | "removed" | "changed";
export type CmsVersionDiffEntry = Readonly<{
  path: string;
  label: string;
  before: string;
  after: string;
  locale?: "ar" | "en" | "ru";
  kind: CmsVersionDiffKind;
}>;
export interface CmsVersionComparable {
  id: string;
  slug?: unknown;
  type?: unknown;
  status?: unknown;
  tags?: unknown;
  coverImage?: unknown;
  translations?: Partial<Record<"ar" | "en" | "ru", Partial<Record<"title" | "summary" | "body" | "seoTitle" | "seoDescription", string>>>>;
}
export function compareCmsVersions(current: CmsVersionComparable, previous: CmsVersionComparable): readonly CmsVersionDiffEntry[];
