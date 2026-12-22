export type CmsVersionDiffKind = "added" | "removed" | "changed";
export type CmsVersionDiffEntry = Readonly<{
  path: string;
  label: string;
  before: string;
  after: string;
  locale?: "ar" | "en" | "ru";
  kind: CmsVersionDiffKind;
}>;
export function compareCmsVersions(
  current: Record<string, unknown> & { id: string; translations?: Record<string, Record<string, unknown>> },
  previous: Record<string, unknown> & { id: string; translations?: Record<string, Record<string, unknown>> }
): readonly CmsVersionDiffEntry[];
