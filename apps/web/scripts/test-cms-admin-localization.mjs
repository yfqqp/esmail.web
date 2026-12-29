import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("CMS admin content types stay localized in every list and filter", async () => {
  const source = await read("lib/cms/cms-remote-admin-workbench.tsx");
  assert.ok(source.includes("const newContentTypeLabels"), "content type labels are centralized");
  assert.ok(source.includes("function contentTypeLabel(value: CmsContentType, locale: CmsLocale)"), "type labels are selected by active locale");
  assert.ok(source.includes("{t.type}: {contentTypeLabel(item.type as CmsContentType, locale)} · {item.slug}"), "quality queue labels each item with the localized content type");
  assert.ok(source.includes("contentTypeLabel(value, locale)}</option>"), "type filter uses localized labels");
  assert.ok(source.includes("v{item.version} · {contentTypeLabel(item.type, locale)}"), "content list uses localized type names");
  assert.ok(source.includes('const editorialFields: Field[] = ["title", "summary", "body"]'), "editorial fields are grouped separately");
  assert.ok(source.includes('const seoFields: Field[] = ["seoTitle", "seoDescription"]'), "SEO fields are grouped separately");
  assert.ok(source.includes("qam-cms-translation-coverage"), "editor shows translation coverage for all locales");
  assert.ok(source.includes("editorSectionLabels[locale].discovery"), "SEO section is localized");

  assert.ok(source.includes("const newDraftGuidance: Record<CmsLocale, Record<CmsContentType"), "type-specific creation guidance is defined for each locale");
  assert.ok(source.includes("newDraftGuidance[locale][newDraftType].purpose"), "selected type purpose is shown before creating a draft");
  assert.ok(source.includes("newDraftGuidance[locale][newDraftType].outline"), "selected type outline is shown before creating a draft");
  assert.ok(source.includes("qam-cms-create-flow"), "creation controls and guidance share a responsive flow");

  assert.ok(source.includes("const previewLabels: Record<CmsLocale"), "preview labels are localized for every locale");
  assert.ok(source.includes("const [previewOpen, setPreviewOpen]"), "preview visibility is controlled by component state");
  assert.ok(source.includes("(form.title ?? translation?.title)?.trim()"), "preview reflects the active unsaved title");
  assert.ok(source.includes("(form.summary ?? translation?.summary)?.trim()"), "preview reflects the active unsaved summary");
  assert.ok(source.includes("const previewBody = form.body ?? translation?.body ?? \"\""), "preview reflects the active unsaved body");
  assert.ok(source.includes("qam-cms-live-preview-cover"), "preview includes the current cover image or a labelled placeholder");
  assert.ok(source.includes("setPreviewOpen(false)"), "preview closes when the selected document or locale changes");

  assert.ok(source.includes("const mediaLabels: Record<CmsLocale"), "media inspection labels are localized");
  assert.ok(source.includes("coverImage.width && coverImage.height"), "uploaded image dimensions are shown when known");
  assert.ok(source.includes("coverImage.mimeType ||"), "uploaded image format is shown when known");
  assert.ok(source.includes("qam-cms-publish-blocker"), "quality blockers are explained in the editor");
  assert.ok(source.includes("qualityReport?.ready === false"), "review and publish actions are disabled when blockers remain");

  for (const locale of ["ar", "en", "ru"]) {
    assert.ok(source.includes(locale + ": { page:"), "type labels exist for " + locale);
  }
});


test("authenticated admin exposes the media library as a first-class workspace section", async () => {
  const source = await read("app/[locale]/admin/page.tsx");
  assert.ok(source.includes('import { MediaLibraryWorkbench } from "../../../lib/media/media-library-workbench"'), "admin imports the media workbench");
  assert.ok(source.includes('"content" | "media" | "social" | "ai" | "audit"'), "media is a workspace tab");
  assert.ok(source.includes('mediaTab: "مكتبة الوسائط"'), "Arabic media tab is localized");
  assert.ok(source.includes('mediaTab: "Media library"'), "English media tab is localized");
  assert.ok(source.includes('mediaTab: "Медиатека"'), "Russian media tab is localized");
  assert.ok(source.includes('const mediaUploadClient = useMemo(() => csrfToken ? new MediaUploadApiClient({ getCsrfToken: () => csrfToken }) : undefined, [csrfToken])'), "a single authenticated media uploader is shared across CMS and media workspaces");
  assert.ok(source.includes('{workspaceTab === "media" && <MediaLibraryWorkbench locale={locale} uploadClient={mediaUploadClient} cmsMediaUsage={cmsMediaUsage} />}'), "media workbench is mounted only while its authenticated workspace tab is active and uses the shared uploader");
  assert.ok(source.includes('<AdminCmsWorkspace locale={locale} csrfToken={csrfToken} uploadClient={mediaUploadClient}'), "the CMS editor receives the same authenticated media uploader");
  assert.ok(source.includes('onClick={() => selectWorkspaceTab("media")}'), "media tab is navigable through the workspace tab controller");
});


test("CMS media usage map is based on actual cover references", async () => {
  const source = await read("lib/cms/cms-remote-admin-workbench.tsx");
  assert.ok(source.includes('import { buildCmsMediaUsage, parseCmsBodyImages, replaceCmsBodyImageToken, serializeCmsMediaUsageCsv, splitCmsBodyImages } from "./cms-media-usage.mjs"'), "CMS imports the real usage index and placement export");
  assert.ok(source.includes('return buildCmsMediaUsage(scope, "all")'), "usage is derived from loaded CMS documents across all locales");
  assert.ok(source.includes('className="qam-cms-media-usage"'), "the usage map is rendered in the CMS workspace");
  assert.ok(source.includes("asset.documents.map((document)"), "every actual referencing record is listed");
  assert.ok(source.includes("openEditorTarget(document.id, usage.locale ?? null"), "a reference opens the exact content record and locale placement");
  assert.ok(source.includes('mediaUsageScope: "النطاق: النتائج المحمّلة فقط"'), "Arabic scope avoids claiming a full provider inventory");
  assert.ok(source.includes('mediaUsageScope: "Scope: currently loaded results only"'), "English scope is explicit");
  assert.ok(source.includes('mediaUsageScope: "Область: только загруженные результаты"'), "Russian scope is explicit");
});

test("CMS media replacement warns when the current cover is shared and keeps scope explicit", async () => {
  const source = await read("lib/cms/cms-remote-admin-workbench.tsx");
  assert.ok(source.includes("const selectedCoverUsage = selected?.coverImage ? mediaUsage.find((asset) =>"), "selected cover usage is derived from actual current references");
  assert.ok(source.includes("selectedCoverUsage.documents.length > 1"), "warning is limited to genuinely shared covers");
  assert.ok(source.includes("This image is referenced by {count} records in the loaded results and selected record. This is not a complete site-wide inventory."), "English copy explains per-record replacement scope");
  assert.ok(source.includes("هذه الصورة مرتبطة بـ {count} سجلات ضمن البيانات المحمّلة والسجل المحدد. هذا ليس جرداً شاملاً لكل المحتوى."), "Arabic copy explains per-record replacement scope");
  assert.ok(source.includes("Это изображение связано с {count} записями в загруженных данных и выбранной записи. Это не полный обзор всего сайта."), "Russian copy explains per-record replacement scope");
  assert.ok(source.includes('className="qam-cms-cover-usage-notice"'), "the warning is shown next to the upload control");
});
