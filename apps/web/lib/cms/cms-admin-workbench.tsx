"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CmsRemoteAdminWorkbench } from "./cms-remote-admin-workbench";
import type { CmsWorkbenchDataSource } from "./cms-workbench-session.mjs";
import type { CmsContentDocument, CmsLocale, CmsStatus, CmsContentType } from "./content-schema";
import {
  createCmsPreviewDraft, duplicateCmsPreviewDocument, filterCmsDocuments, getCmsTranslationCompleteness,
  submitCmsPreviewForReview, summarizeCmsDocuments, updateCmsPreviewTranslation, restoreCmsPreviewArchived,
  rejectCmsPreviewReview, archiveCmsPreviewDocument, restoreCmsPreviewVersion
} from "./cms-workbench-model.mjs";
import { cmsPreviewDocuments } from "./cms-preview-data";
import { CMS_LOCAL_WORKSPACE_KEY, mergeCmsWorkspaceBackup, parseCmsWorkspaceBackup, readCmsLocalWorkspace, serializeCmsWorkspaceBackup, writeCmsLocalWorkspace } from "./cms-local-workspace.mjs";
import { compareCmsVersions } from "./cms-version-diff.mjs";
import { applyCmsContentImport, prepareCmsContentImport, serializeCmsContentExport } from "./cms-import-preview.mjs";
import { evaluateCmsContentQuality, buildCmsContentQualityQueue, filterCmsContentQualityQueue, summarizeCmsContentQualityQueue, serializeCmsContentQualityQueueCsv, buildCmsContentQualityReport, serializeCmsContentQualityReport } from "./cms-content-quality.mjs";

type Locale = CmsLocale;
type StatusFilter = CmsStatus | "all";
type TypeFilter = CmsContentType | "all";
type TranslationField = "title" | "summary" | "body" | "seoTitle" | "seoDescription";

const copy = {
  ar: {
    exportContent: "تصدير محتوى JSON", importContent: "استيراد محتوى JSON", importPreview: "معاينة الاستيراد", importReady: "جاهز للاستيراد", importInvalid: "سجلات غير صالحة", importConflicts: "تعارضات", importTotal: "إجمالي السجلات", importApply: "استيراد السجلات الصالحة", importCancel: "إلغاء المعاينة", importDone: "تمت إضافة السجلات المحددة كمسودات محلية.", importEmpty: "لا توجد سجلات صالحة للاستيراد.", importIssues: "الملاحظات", qualityTitle: "تقييم جودة المحتوى", qualityReady: "جاهز من ناحية المحتوى", qualityNeedsWork: "يحتاج إلى تحسين قبل المراجعة", qualityScore: "درجة الجودة", qualityMissingTitle: "العنوان مطلوب", qualityMissingSummary: "الملخص مطلوب", qualityMissingBody: "المحتوى الأساسي مطلوب", qualityMissingSeoTitle: "أضف عنوان SEO مخصصاً", qualityMissingSeoDescription: "أضف وصف SEO مخصصاً", qualityTitleTooLong: "العنوان طويل؛ يفضّل ألا يتجاوز 60 حرفاً", qualitySeoTitleTooLong: "عنوان SEO يتجاوز 60 حرفاً", qualitySeoDescriptionTooLong: "وصف SEO يتجاوز 160 حرفاً", qualityDuplicateSlug: "رابط مختصر مكرر ضمن النوع نفسه", qualitySummaryTooShort: "الملخص قصير جداً؛ أضف سياقاً مفيداً", qualityBodyTooShort: "المحتوى قصير جداً؛ أضف تفاصيل أكثر", qualityImageAltMissing: "الصورة تحتاج إلى نص بديل وصفي", qualityTagsMissing: "أضف وسوماً لتسهيل التصنيف", qualityLocaleReady: "مكتمل", qualityLocaleBlocked: "نواقص أساسية", qualityLocaleWarnings: "تحسينات مقترحة", qualityGlobal: "الملاحظات والتحسينات", qualityQueueTitle: "أولوية التحرير", qualityQueueAll: "الكل", qualityQueueBlocked: "النواقص الأساسية", qualityQueueWarningsOnly: "تحسينات فقط", qualityQueueDuplicatesOnly: "العناوين المكررة فقط", qualityAuditExport: "تصدير تدقيق الجودة JSON", qualityAuditExported: "تم تصدير تدقيق جودة المحتوى.", qualityAuditReadiness: "جاهزية المحتوى", qualityQueueSearch: "ابحث في قائمة التحرير…", qualityQueueExport: "تصدير CSV", qualityQueueExported: "تم تصدير تقرير أولويات التحرير.", qualityQueueAverage: "متوسط الجودة", qualityQueueAttention: "تحتاج اهتماماً", qualityQueueLocaleGaps: "الترجمات الناقصة", qualityQueueShowing: "العناصر المعروضة", qualityQueueSubtitle: "المحتوى الأكثر احتياجاً للمراجعة يظهر أولاً", qualityQueueBlockers: "نواقص أساسية", qualityQueueWarnings: "تحسينات", qualityQueueScore: "متوسط الاكتمال", qualityQueueOpen: "فتح للتحرير", qualityQueueEmpty: "لا توجد عناصر تحتاج إلى تحسين.", qualityQueueShowMore: "عرض المزيد",
    saveWorkspace: "حفظ مساحة العمل", exportWorkspace: "تصدير نسخة", importWorkspace: "استيراد نسخة", resetWorkspace: "إعادة بيانات العرض", workspaceSaved: "تم حفظ مساحة العمل على هذا الجهاز.", workspaceRestored: "تمت استعادة مساحة العمل المحلية.", workspaceImported: "تم استيراد النسخة الاحتياطية والتحقق منها.", workspaceSaving: "جارٍ حفظ مساحة العمل…", workspaceSaveError: "تعذر حفظ مساحة العمل المحلية.", workspaceConflict: "تغيّرت مساحة العمل في تبويب آخر. أوقفنا الحفظ التلقائي لحماية تعديلاتك.", workspaceConflictOverwriteConfirm: "سيتم استبدال النسخة الموجودة بتعديلات هذا التبويب. هل تريد المتابعة؟", workspaceConflictOverwrite: "استبدالها بنسختي", workspaceConflictLoad: "تحميل نسخة التبويب الآخر", resetConfirm: "سيتم استبدال مساحة العمل المحلية ببيانات العرض. هل تريد المتابعة؟", mergeWorkspace: "دمج نسخة احتياطية", mergeConfirm: "ستُضاف السجلات الجديدة كمسودات، وستبقى بياناتك الحالية كما هي. متابعة؟", mergeDone: "اكتمل الدمج. السجلات المضافة: ",
    compare: "مقارنة مع الإصدار الحالي", compareTitle: "مقارنة الإصدارات", older: "الإصدار السابق", current: "الإصدار الحالي", noChanges: "لا توجد اختلافات بين الإصدارين.",
    title: "إدارة المحتوى", subtitle: "مساحة تجريبية لإدارة محتوى قمرية", preview: "بيانات تجريبية — لا يوجد اتصال بالخادم",
    incomplete: "ترجمات ناقصة", total: "كل المحتوى", draft: "مسودات", review: "قيد المراجعة", published: "منشور", archived: "مؤرشف",
    search: "ابحث بالعنوان أو النص أو الوسوم…", all: "الكل", type: "النوع", status: "الحالة", language: "اللغة",
    create: "مسودة جديدة", duplicate: "نسخ كمسودة", duplicated: "تم إنشاء نسخة جديدة كمسودة.", restore: "استعادة من الأرشيف", reject: "إرجاع للمسودة", archive: "أرشفة", list: "المحتوى", edit: "تحرير المحتوى", noSelection: "اختر محتوى من القائمة لعرضه وتحريره.",
    slug: "الرابط المختصر", version: "الإصدار", updated: "آخر تحديث", translations: "اكتمال الترجمات",
    titleField: "العنوان", summary: "الملخص", body: "المحتوى", seoTitle: "عنوان SEO", seoDescription: "وصف SEO",
    save: "حفظ التعديلات محلياً", submit: "إرسال للمراجعة", publishLocked: "النشر يتطلب خدمة موثّقة وصلاحية AAL2",
    missing: "أكمل الترجمات العربية والإنجليزية والروسية أولاً.", saved: "تم تحديث المسودة محلياً.", submitted: "أُرسلت المسودة للمراجعة (محاكاة محلية).",
    previous: "السابق", next: "التالي", page: "صفحة", of: "من", empty: "لا توجد نتائج مطابقة.",
    typeNames: { page: "صفحة", project: "مشروع", experience: "خبرة", achievement: "إنجاز", article: "مقال" },
    statusNames: { draft: "مسودة", review: "مراجعة", published: "منشور", archived: "مؤرشف" },
    event: "النشاط الأخير", noEvents: "لا توجد تغييرات في هذه الجلسة.", fields: "حقول الترجمة", tags: "الوسوم", history: "سجل الإصدارات", noHistory: "لا توجد إصدارات سابقة في هذه الجلسة.", restoreVersion: "استعادة هذا الإصدار",
    unsaved: "تعديلات غير محفوظة", discard: "تراجع عن التعديلات", livePreview: "معاينة مباشرة", searchPreview: "معاينة نتيجة البحث", chars: "حرف", emptyTitle: "عنوان المحتوى سيظهر هنا", emptySummary: "أضف ملخصاً ليظهر في المعاينة.",
  },
  en: {
    exportContent: "Export content JSON", importContent: "Import content JSON", importPreview: "Import preview", importReady: "Ready to import", importInvalid: "Invalid records", importConflicts: "Conflicts", importTotal: "Total records", importApply: "Import valid records", importCancel: "Cancel preview", importDone: "Selected records added as local drafts.", importEmpty: "No valid records to import.", importIssues: "Issues", qualityTitle: "Content quality", qualityReady: "Content is ready", qualityNeedsWork: "Needs improvement before review", qualityScore: "Quality score", qualityMissingTitle: "A title is required", qualityMissingSummary: "A summary is required", qualityMissingBody: "Main content is required", qualityMissingSeoTitle: "Add a dedicated SEO title", qualityMissingSeoDescription: "Add a dedicated SEO description", qualityTitleTooLong: "Title is long; aim for 60 characters or fewer", qualitySeoTitleTooLong: "SEO title exceeds 60 characters", qualitySeoDescriptionTooLong: "SEO description exceeds 160 characters", qualityDuplicateSlug: "Duplicate slug within this content type", qualitySummaryTooShort: "Summary is too short; add useful context", qualityBodyTooShort: "Body is very short; add more detail", qualityImageAltMissing: "The cover image needs descriptive alternative text", qualityTagsMissing: "Add tags to improve content discovery", qualityLocaleReady: "Complete", qualityLocaleBlocked: "Required items missing", qualityLocaleWarnings: "Suggested improvements", qualityGlobal: "Findings and recommendations", qualityQueueTitle: "Editorial priorities", qualityQueueAll: "All", qualityQueueBlocked: "Blockers", qualityQueueWarningsOnly: "Warnings only", qualityQueueDuplicatesOnly: "Duplicate titles only", qualityAuditExport: "Export audit JSON", qualityAuditExported: "Content quality audit exported.", qualityAuditReadiness: "Content readiness", qualityQueueSearch: "Search editorial queue…", qualityQueueExport: "Export CSV", qualityQueueExported: "Editorial priority report exported.", qualityQueueAverage: "Average quality", qualityQueueAttention: "Need attention", qualityQueueLocaleGaps: "Locale gaps", qualityQueueShowing: "Showing items", qualityQueueSubtitle: "Items needing the most attention appear first", qualityQueueBlockers: "Blockers", qualityQueueWarnings: "Warnings", qualityQueueScore: "Average completion", qualityQueueOpen: "Open editor", qualityQueueEmpty: "No items need editorial attention.", qualityQueueShowMore: "Show more",
    saveWorkspace: "Save workspace", exportWorkspace: "Export backup", importWorkspace: "Import backup", resetWorkspace: "Reset sample data", workspaceSaved: "Workspace saved on this device.", workspaceRestored: "Local workspace restored.", workspaceImported: "Backup imported and validated.", workspaceSaving: "Saving workspace…", workspaceSaveError: "Local workspace could not be saved.", workspaceConflict: "This workspace changed in another tab. Autosave is paused to protect your edits.", workspaceConflictOverwriteConfirm: "Replace the stored workspace with this tab’s version?", workspaceConflictOverwrite: "Replace it with my version", workspaceConflictLoad: "Load the other tab version", resetConfirm: "Replace the local workspace with sample data?", mergeWorkspace: "Merge backup", mergeConfirm: "New records will be added as drafts; your current workspace will remain unchanged. Continue?", mergeDone: "Merge complete. Records added: ",
    compare: "Compare with current", compareTitle: "Version comparison", older: "Previous version", current: "Current version", noChanges: "There are no differences between these versions.",
    title: "Content management", subtitle: "QAMARIYA editorial workspace", preview: "Preview data only — no server connection",
    incomplete: "Incomplete translations", total: "All content", draft: "Drafts", review: "In review", published: "Published", archived: "Archived",
    search: "Search titles, copy or tags…", all: "All", type: "Type", status: "Status", language: "Language",
    create: "New draft", duplicate: "Duplicate as draft", duplicated: "A new draft copy was created.", restore: "Restore from archive", reject: "Return to draft", archive: "Archive", list: "Content", edit: "Edit content", noSelection: "Choose an item from the list to inspect and edit it.",
    slug: "Slug", version: "Version", updated: "Last updated", translations: "Translation completeness",
    titleField: "Title", summary: "Summary", body: "Body", seoTitle: "SEO title", seoDescription: "SEO description",
    save: "Save changes locally", submit: "Submit for review", publishLocked: "Publishing requires an authenticated service and AAL2",
    missing: "Complete Arabic, English and Russian translations first.", saved: "Draft updated locally.", submitted: "Draft submitted for review (local simulation).",
    previous: "Previous", next: "Next", page: "Page", of: "of", empty: "No matching content.",
    typeNames: { page: "Page", project: "Project", experience: "Experience", achievement: "Achievement", article: "Article" },
    statusNames: { draft: "Draft", review: "Review", published: "Published", archived: "Archived" },
    event: "Recent activity", noEvents: "No changes in this session.", fields: "Translation fields", tags: "Tags", history: "Version history", noHistory: "No previous versions in this session.", restoreVersion: "Restore this version",
    unsaved: "Unsaved changes", discard: "Discard edits", livePreview: "Live preview", searchPreview: "Search result preview", chars: "characters", emptyTitle: "Your content title appears here", emptySummary: "Add a summary to preview it here.",
  },
  ru: {
    exportContent: "Экспорт JSON-контента", importContent: "Импорт JSON-контента", importPreview: "Предпросмотр импорта", importReady: "Готово к импорту", importInvalid: "Ошибочные записи", importConflicts: "Конфликты", importTotal: "Всего записей", importApply: "Импортировать корректные записи", importCancel: "Отменить предпросмотр", importDone: "Выбранные записи добавлены как локальные черновики.", importEmpty: "Нет корректных записей для импорта.", importIssues: "Замечания", qualityTitle: "Качество контента", qualityReady: "Контент готов", qualityNeedsWork: "Требуются улучшения перед проверкой", qualityScore: "Оценка качества", qualityMissingTitle: "Требуется заголовок", qualityMissingSummary: "Требуется краткое описание", qualityMissingBody: "Требуется основной текст", qualityMissingSeoTitle: "Добавьте отдельный SEO-заголовок", qualityMissingSeoDescription: "Добавьте отдельное SEO-описание", qualityTitleTooLong: "Заголовок слишком длинный; желательно до 60 символов", qualitySeoTitleTooLong: "SEO-заголовок длиннее 60 символов", qualitySeoDescriptionTooLong: "SEO-описание длиннее 160 символов", qualityDuplicateSlug: "Повторяющийся адрес внутри этого типа контента", qualitySummaryTooShort: "Описание слишком короткое; добавьте контекст", qualityBodyTooShort: "Текст слишком короткий; добавьте подробности", qualityImageAltMissing: "Для обложки нужен описательный альтернативный текст", qualityTagsMissing: "Добавьте теги для удобной навигации", qualityLocaleReady: "Готово", qualityLocaleBlocked: "Не заполнены обязательные поля", qualityLocaleWarnings: "Рекомендуемые улучшения", qualityGlobal: "Замечания и рекомендации", qualityQueueTitle: "Редакционные приоритеты", qualityQueueAll: "Все", qualityQueueBlocked: "Блокеры", qualityQueueWarningsOnly: "Только замечания", qualityQueueDuplicatesOnly: "Повторяющиеся заголовки", qualityAuditExport: "Экспорт аудита JSON", qualityAuditExported: "Аудит качества контента экспортирован.", qualityAuditReadiness: "Готовность контента", qualityQueueSearch: "Поиск в редакционной очереди…", qualityQueueExport: "Экспорт CSV", qualityQueueExported: "Отчёт редакционных приоритетов экспортирован.", qualityQueueAverage: "Среднее качество", qualityQueueAttention: "Требуют внимания", qualityQueueLocaleGaps: "Неполные переводы", qualityQueueShowing: "Показано материалов", qualityQueueSubtitle: "Сначала материалы, требующие наибольшего внимания", qualityQueueBlockers: "Блокеры", qualityQueueWarnings: "Замечания", qualityQueueScore: "Среднее заполнение", qualityQueueOpen: "Открыть редактор", qualityQueueEmpty: "Нет материалов, требующих улучшения.", qualityQueueShowMore: "Показать ещё",
    saveWorkspace: "Сохранить рабочее пространство", exportWorkspace: "Экспорт резервной копии", importWorkspace: "Импорт резервной копии", resetWorkspace: "Сбросить демонстрационные данные", workspaceSaved: "Рабочее пространство сохранено на устройстве.", workspaceRestored: "Локальное рабочее пространство восстановлено.", workspaceImported: "Резервная копия импортирована и проверена.", workspaceSaving: "Сохранение…", workspaceSaveError: "Не удалось сохранить локальное рабочее пространство.", workspaceConflict: "Рабочее пространство изменено в другой вкладке. Автосохранение приостановлено.", workspaceConflictOverwriteConfirm: "Заменить сохранённую версию данными этой вкладки?", workspaceConflictOverwrite: "Заменить моей версией", workspaceConflictLoad: "Загрузить версию другой вкладки", resetConfirm: "Заменить локальное рабочее пространство демонстрационными данными?", mergeWorkspace: "Объединить резервную копию", mergeConfirm: "Новые записи будут добавлены как черновики; текущие данные останутся без изменений. Продолжить?", mergeDone: "Объединение завершено. Добавлено записей: ",
    compare: "Сравнить с текущей версией", compareTitle: "Сравнение версий", older: "Предыдущая версия", current: "Текущая версия", noChanges: "Между версиями нет различий.",
    title: "Управление контентом", subtitle: "Редакционная среда QAMARIYA", preview: "Только демонстрационные данные — сервер не подключён",
    incomplete: "Неполные переводы", total: "Весь контент", draft: "Черновики", review: "На проверке", published: "Опубликовано", archived: "В архиве",
    search: "Поиск по заголовкам, тексту и тегам…", all: "Все", type: "Тип", status: "Статус", language: "Язык",
    create: "Новый черновик", duplicate: "Копировать в черновик", duplicated: "Создана новая копия-черновик.", restore: "Восстановить из архива", reject: "Вернуть в черновики", archive: "В архив", list: "Контент", edit: "Редактирование", noSelection: "Выберите материал в списке для просмотра и редактирования.",
    slug: "Адрес", version: "Версия", updated: "Обновлено", translations: "Переводы",
    titleField: "Заголовок", summary: "Краткое описание", body: "Текст", seoTitle: "SEO-заголовок", seoDescription: "SEO-описание",
    save: "Сохранить локально", submit: "Отправить на проверку", publishLocked: "Публикация требует авторизации и AAL2",
    missing: "Сначала заполните арабский, английский и русский переводы.", saved: "Черновик обновлён локально.", submitted: "Черновик отправлен на проверку (локальная симуляция).",
    previous: "Назад", next: "Далее", page: "Страница", of: "из", empty: "Ничего не найдено.",
    typeNames: { page: "Страница", project: "Проект", experience: "Опыт", achievement: "Достижение", article: "Статья" },
    statusNames: { draft: "Черновик", review: "Проверка", published: "Опубликовано", archived: "Архив" },
    event: "Последние действия", noEvents: "Изменений в этой сессии нет.", fields: "Поля перевода", tags: "Теги", history: "История версий", noHistory: "В этой сессии нет предыдущих версий.", restoreVersion: "Восстановить эту версию",
    unsaved: "Есть несохранённые изменения", discard: "Отменить изменения", livePreview: "Предпросмотр", searchPreview: "Предпросмотр в поиске", chars: "симв.", emptyTitle: "Здесь появится заголовок", emptySummary: "Добавьте краткое описание для предпросмотра.",
  }
} as const;

const locales: readonly Locale[] = ["ar", "en", "ru"];
const statuses: readonly StatusFilter[] = ["all", "draft", "review", "published", "archived"];
const types: readonly TypeFilter[] = ["all", "page", "project", "experience", "achievement", "article"];
const fieldNames: readonly TranslationField[] = ["title", "summary", "body", "seoTitle", "seoDescription"];

function CmsPreviewAdminWorkbench({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [documents, setDocuments] = useState<CmsContentDocument[]>(() => structuredClone(cmsPreviewDocuments));
  const [selectedId, setSelectedId] = useState<string>(cmsPreviewDocuments[0].id);
  const [activeLocale, setActiveLocale] = useState<Locale>(locale);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [localeFilter, setLocaleFilter] = useState<Locale | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const [qualityQueueFilter, setQualityQueueFilter] = useState<"all" | "blocked" | "warnings" | "duplicates">("all");
  const [qualityQueueQuery, setQualityQueueQuery] = useState("");
  const [qualityQueueLimit, setQualityQueueLimit] = useState(12);
  const [events, setEvents] = useState<string[]>([]);
  const [versionHistory, setVersionHistory] = useState<Record<string, CmsContentDocument[]>>({});
  const [compareSnapshot, setCompareSnapshot] = useState<CmsContentDocument | null>(null);
  const [formValues, setFormValues] = useState<Partial<Record<TranslationField, string>>>({});
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspaceStatus, setWorkspaceStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [workspaceConflict, setWorkspaceConflict] = useState(false);
  const [externalWorkspace, setExternalWorkspace] = useState<ReturnType<typeof parseCmsWorkspaceBackup>["workspace"] | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const contentImportInputRef = useRef<HTMLInputElement>(null);
  const mergeWorkspaceInputRef = useRef<HTMLInputElement>(null);
  const [contentImportPreview, setContentImportPreview] = useState<ReturnType<typeof prepareCmsContentImport> | null>(null);
  const [contentImportSelection, setContentImportSelection] = useState<number[]>([]);

  const summary = useMemo(() => summarizeCmsDocuments(documents), [documents]);
  const result = useMemo(() => filterCmsDocuments(documents, { query, status, type, locale: localeFilter, page, pageSize: 6 }), [documents, query, status, type, localeFilter, page]);
  const selected = documents.find((document) => document.id === selectedId) ?? null;
  const completeness = selected ? getCmsTranslationCompleteness(selected) : null;
  const versionDiff = selected && compareSnapshot ? compareCmsVersions(selected, compareSnapshot) : [];
  const qualityDocument = selected && Object.keys(formValues).length > 0 ? { ...selected, translations: { ...selected.translations, [activeLocale]: { ...selected.translations[activeLocale], ...formValues } } } : selected;
  const qualityReport = qualityDocument ? evaluateCmsContentQuality(qualityDocument as unknown as Record<string, unknown> & { id: string; translations?: Record<string, Record<string, unknown>> }) : null;
  const qualityQueue = useMemo(() => buildCmsContentQualityQueue(documents, locale), [documents, locale]);
  const qualityQueueSummary = useMemo(() => summarizeCmsContentQualityQueue(qualityQueue), [qualityQueue]);
  const qualityAudit = useMemo(() => buildCmsContentQualityReport(documents, locale), [documents, locale]);
  const visibleQualityQueue = useMemo(() => filterCmsContentQualityQueue(qualityQueue, { filter: qualityQueueFilter, query: qualityQueueQuery }), [qualityQueue, qualityQueueFilter, qualityQueueQuery]);
  const translation = selected?.translations[activeLocale];
  const hasUnsavedChanges = Object.keys(formValues).length > 0;
  const previewTitle = formValues.title ?? translation?.title ?? "";
  const previewSummary = formValues.summary ?? translation?.summary ?? "";
  const previewBody = formValues.body ?? translation?.body ?? "";
  const previewSeoTitle = formValues.seoTitle ?? translation?.seoTitle ?? previewTitle;
  const previewSeoDescription = formValues.seoDescription ?? translation?.seoDescription ?? previewSummary;
  const fieldLimits: Record<TranslationField, number> = { title: 90, summary: 180, body: 20_000, seoTitle: 60, seoDescription: 160 };

  useEffect(() => {
    try {
      const restored = readCmsLocalWorkspace(window.localStorage);
      if (restored) {
        setDocuments(restored.workspace.documents);
        setSelectedId(restored.workspace.selectedId ?? restored.workspace.documents[0]?.id ?? "");
        setEvents(restored.workspace.events);
        setVersionHistory(restored.workspace.versionHistory);
        setNotice(copy[locale].workspaceRestored);
        setWorkspaceStatus("saved");
      }
      setWorkspaceReady(true);
    } catch (error) {
      // Preserve an unreadable workspace instead of overwriting it with demo content.
      setNotice(error instanceof Error ? error.message : copy[locale].workspaceSaveError);
      setWorkspaceStatus("error");
    }
  // Restore once for the current locale-specific preview route.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!workspaceReady || workspaceConflict) return;
    setWorkspaceStatus("saving");
    const timeout = window.setTimeout(() => {
      try {
        writeCmsLocalWorkspace(window.localStorage, { documents, selectedId: selected ? selectedId : null, events, versionHistory });
        setWorkspaceStatus("saved");
      } catch {
        setWorkspaceStatus("error");
      }
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [workspaceReady, workspaceConflict, documents, selectedId, selected, events, versionHistory]);


  useEffect(() => {
    if (!workspaceReady) return;
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || event.key !== CMS_LOCAL_WORKSPACE_KEY) return;
      try { setExternalWorkspace(event.newValue === null ? null : parseCmsWorkspaceBackup(event.newValue).workspace); }
      catch { setExternalWorkspace(null); }
      setWorkspaceConflict(true);
      setWorkspaceStatus("error");
      setNotice(copy[locale].workspaceConflict);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [workspaceReady, locale]);

  function resolveWorkspaceConflict(action: "overwrite" | "load") {
    try {
      if (action === "overwrite") {
        if (!window.confirm(t.workspaceConflictOverwriteConfirm)) return;
        writeCmsLocalWorkspace(window.localStorage, { documents, selectedId: selected ? selectedId : null, events, versionHistory });
      } else {
        const latest = externalWorkspace ?? readCmsLocalWorkspace(window.localStorage)?.workspace;
        if (!latest) throw new Error(t.workspaceSaveError);
        setDocuments(latest.documents);
        setSelectedId(latest.selectedId ?? latest.documents[0]?.id ?? "");
        setEvents(latest.events);
        setVersionHistory(latest.versionHistory);
        setFormValues({});
        setCompareSnapshot(null);
        setPage(1);
      }
      setExternalWorkspace(null);
      setWorkspaceConflict(false);
      setWorkspaceStatus("saved");
      setNotice(action === "load" ? t.workspaceRestored : t.workspaceSaved);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.workspaceSaveError);
      setWorkspaceStatus("error");
    }
  }

  function saveWorkspaceNow() {
    if (workspaceConflict) { setNotice(t.workspaceConflict); return; }
    try {
      writeCmsLocalWorkspace(window.localStorage, { documents, selectedId: selected ? selectedId : null, events, versionHistory });
      setWorkspaceStatus("saved");
      setNotice(t.workspaceSaved);
    } catch (error) {
      setWorkspaceStatus("error");
      setNotice(error instanceof Error ? error.message : t.workspaceSaveError);
    }
  }

  function exportQualityQueue() {
    try {
      const payload = serializeCmsContentQualityQueueCsv(qualityQueue);
      const blob = new Blob([payload], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = "qamariya-editorial-quality-queue.csv";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t.qualityQueueExported);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.workspaceSaveError);
    }
  }

  function exportQualityAudit() {
    try {
      const payload = serializeCmsContentQualityReport(qualityAudit);
      const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = "qamariya-cms-quality-audit.json";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t.qualityAuditExported);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.workspaceSaveError);
    }
  }

  function exportContentJson() {
    try {
      const payload = serializeCmsContentExport(documents);
      const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
      const anchor = window.document.createElement("a"); anchor.href = url; anchor.download = "qamariya-content-export.json"; anchor.style.display = "none"; window.document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t.exportContent);
    } catch (error) { setNotice(error instanceof Error ? error.message : t.workspaceSaveError); }
  }

  function exportWorkspace() {
    try {
      const payload = serializeCmsWorkspaceBackup({ documents, selectedId: selected ? selectedId : null, events, versionHistory });
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = "qamariya-cms-workspace.json";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t.workspaceSaved);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.workspaceSaveError);
    }
  }

  async function previewContentImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new RangeError("Content import files cannot exceed 2 MB.");
      const preview = prepareCmsContentImport(await file.text(), documents);
      setContentImportPreview(preview);
      setContentImportSelection(preview.rows.filter(row => row.ready).map(row => row.index));
      setNotice("");
    } catch (error) { setContentImportPreview(null); setContentImportSelection([]); setNotice(error instanceof Error ? error.message : t.importInvalid); }
  }

  function applyContentImport() {
    if (!contentImportPreview) return;
    try {
      const additions = applyCmsContentImport(contentImportPreview, documents, contentImportSelection);
      if (additions.length === 0) throw new Error(t.importEmpty);
      const importedAt = new Date().toISOString();
      const importedDocuments = additions.map(item => ({ ...item, version: 1, updatedAt: importedAt, updatedBy: "local-import" })) as CmsContentDocument[];
      const nextDocuments = [...documents, ...importedDocuments];
      const nextVersionHistory = { ...versionHistory, ...Object.fromEntries(additions.map(item => [item.id, []])) };
      const nextEvents = [...additions.map(item => "Imported draft: " + item.slug), ...events].slice(0, 50);
      const nextSelectedId = additions[0].id;

      // Persist the complete import before exposing success or changing the visible workspace.
      // This avoids a reload losing the import during the normal autosave debounce window.
      writeCmsLocalWorkspace(window.localStorage, {
        documents: nextDocuments,
        selectedId: nextSelectedId,
        events: nextEvents,
        versionHistory: nextVersionHistory
      });
      setDocuments(nextDocuments);
      setVersionHistory(nextVersionHistory);
      setEvents(nextEvents);
      setSelectedId(nextSelectedId);
      setWorkspaceStatus("saved");
      setPage(1); setContentImportPreview(null); setContentImportSelection([]); setFormValues({}); setNotice(t.importDone);
    } catch (error) { setNotice(error instanceof Error ? error.message : t.importInvalid); }
  }

  async function importWorkspaceFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new RangeError(t.workspaceSaveError);
      const restored = parseCmsWorkspaceBackup(await file.text());
      if (!window.confirm(t.resetConfirm)) return;
      writeCmsLocalWorkspace(window.localStorage, restored.workspace);
      setWorkspaceConflict(false);
      setDocuments(restored.workspace.documents);
      setSelectedId(restored.workspace.selectedId ?? restored.workspace.documents[0]?.id ?? "");
      setEvents(restored.workspace.events);
      setVersionHistory(restored.workspace.versionHistory);
      setFormValues({});
      setPage(1);
      setNotice(t.workspaceImported);
      setWorkspaceReady(true);
      setWorkspaceStatus("saved");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.workspaceSaveError);
      setWorkspaceStatus("error");
    }
  }

  async function mergeWorkspaceFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (workspaceConflict) throw new Error(t.workspaceConflict);
      if (file.size > 5_000_000) throw new RangeError(t.workspaceSaveError);
      const backupText = await file.text();
      if (!window.confirm(t.mergeConfirm)) return;
      const merged = mergeCmsWorkspaceBackup(
        { documents, selectedId: selected ? selectedId : null, events, versionHistory },
        backupText
      );
      // Persist before updating React state so quota/validation errors cannot show a false success.
      writeCmsLocalWorkspace(window.localStorage, merged.workspace);
      setDocuments(merged.workspace.documents);
      setSelectedId(merged.workspace.selectedId ?? merged.workspace.documents[0]?.id ?? "");
      setEvents(merged.workspace.events);
      setVersionHistory(merged.workspace.versionHistory);
      setFormValues({});
      setCompareSnapshot(null);
      setPage(1);
      setWorkspaceReady(true);
      setWorkspaceStatus("saved");
      setNotice(t.mergeDone + merged.importedCount + " · " + merged.skippedDuplicates);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.workspaceSaveError);
      setWorkspaceStatus("error");
    }
  }

  function resetWorkspace() {
    if (workspaceConflict) { setNotice(t.workspaceConflict); return; }
    if (!window.confirm(t.resetConfirm)) return;
    const seed = structuredClone(cmsPreviewDocuments);
    setDocuments(seed);
    setSelectedId(seed[0]?.id ?? "");
    setEvents([]);
    setVersionHistory({});
    setFormValues({});
    setQuery("");
    setStatus("all");
    setType("all");
    setLocaleFilter("all");
    setPage(1);
    setWorkspaceReady(true);
    setWorkspaceStatus("saving");
    setNotice(t.workspaceRestored);
  }

  function updateDocument(next: CmsContentDocument, event: string) {
    const previous = documents.find((document) => document.id === next.id);
    if (previous) setVersionHistory((history) => ({ ...history, [next.id]: [structuredClone(previous), ...(history[next.id] ?? [])].slice(0, 10) }));
    setDocuments((current) => current.map((document) => document.id === next.id ? next : document));
    setNotice(event);
    setEvents((current) => [next.id + " · " + event, ...current].slice(0, 8));
  }

  function createDraft() {
    const id = "preview-" + Date.now().toString(36);
    const draft = createCmsPreviewDraft(id, "preview-editor") as CmsContentDocument;
    setDocuments((current) => [draft, ...current]);
    setSelectedId(id);
    setActiveLocale(locale);
    setStatus("all");
    setType("all");
    setLocaleFilter("all");
    setQuery("");
    setPage(1);
    setNotice("");
    setFormValues({});
  }

  function duplicateSelected() {
    if (!selected) return;
    try {
      const id = "preview-copy-" + Date.now().toString(36);
      const duplicate = duplicateCmsPreviewDocument(selected, id, "preview-editor") as CmsContentDocument;
      setDocuments((current) => [duplicate, ...current]);
      setSelectedId(id);
      setActiveLocale(locale);
      setStatus("all");
      setType("all");
      setLocaleFilter("all");
      setQuery("");
      setPage(1);
      setFormValues({});
      setNotice(t.duplicated);
      setEvents((current) => [id + " · " + t.duplicated, ...current].slice(0, 8));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.duplicate);
    }
  }

  function saveTranslation() {
    if (!selected) return;
    try {
      if (Object.keys(formValues).length === 0) {
        setNotice(t.saved);
        return;
      }
      const updated = updateCmsPreviewTranslation(selected, activeLocale, formValues, "preview-editor");
      updateDocument(updated, t.saved);
      setFormValues({});
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to update this preview record.");
    }
  }

  function editField(field: TranslationField, value: string) {
    setFormValues((current) => ({ ...current, [field]: value }));
    setNotice("");
  }

  function restoreArchived() {
    if (!selected) return;
    try {
      const updated = restoreCmsPreviewArchived(selected, "preview-editor");
      updateDocument(updated, t.saved);
      setFormValues({});
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to restore this preview record.");
    }
  }

  function submitForReview() {
    if (!selected) return;
    try {
      const updated = submitCmsPreviewForReview(selected, "preview-editor");
      updateDocument(updated, t.submitted);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.missing);
    }
  }

  function returnToDraft() {
    if (!selected) return;
    try {
      const updated = rejectCmsPreviewReview(selected, "preview-reviewer");
      updateDocument(updated, t.reject);
      setFormValues({});
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.reject);
    }
  }

  function archiveSelected() {
    if (!selected) return;
    try {
      const updated = archiveCmsPreviewDocument(selected, "preview-owner");
      updateDocument(updated, t.archive);
      setFormValues({});
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.archive);
    }
  }

  function restoreHistoricalVersion(snapshot: CmsContentDocument) {
    if (!selected) return;
    try {
      const updated = restoreCmsPreviewVersion(selected, snapshot, "preview-owner");
      updateDocument(updated, t.restoreVersion + " · v" + snapshot.version);
      setFormValues({});
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.restoreVersion);
    }
  }

  return <main className="qam-cms" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-cms-header">
      <div><p>QAMARIYA / CMS</p><h1>{t.title}</h1><span>{t.subtitle}</span></div>
      <div className="qam-cms-header-actions">
        <button type="button" className="qam-cms-secondary" onClick={saveWorkspaceNow}>{t.saveWorkspace}</button>
        <button type="button" className="qam-cms-secondary" onClick={exportWorkspace}>{t.exportWorkspace}</button>
        <button type="button" className="qam-cms-secondary" onClick={exportContentJson}>{t.exportContent}</button>
        <button type="button" className="qam-cms-secondary" onClick={() => importInputRef.current?.click()}>{t.importWorkspace}</button>
        <button type="button" className="qam-cms-secondary" onClick={() => mergeWorkspaceInputRef.current?.click()}>{t.mergeWorkspace}</button>
        <button type="button" className="qam-cms-secondary" onClick={() => contentImportInputRef.current?.click()}>{t.importContent}</button>
        <button type="button" className="qam-cms-secondary" onClick={resetWorkspace}>{t.resetWorkspace}</button>
        <button type="button" className="qam-cms-primary" onClick={createDraft}>＋ {t.create}</button>
        <input ref={importInputRef} className="qam-cms-file-input" type="file" accept="application/json,.json" aria-label={t.importWorkspace} onChange={importWorkspaceFile} />
        <input ref={mergeWorkspaceInputRef} className="qam-cms-file-input" type="file" accept="application/json,.json" aria-label={t.mergeWorkspace} onChange={mergeWorkspaceFile} />
        <input ref={contentImportInputRef} className="qam-cms-file-input" type="file" accept="application/json,.json" aria-label={t.importContent} onChange={previewContentImportFile} />
      </div>
    </header>
    {workspaceConflict && <section className="qam-cms-workspace-conflict" role="alert" aria-live="assertive"><strong>{t.workspaceConflict}</strong><div><button type="button" className="qam-cms-secondary" onClick={() => resolveWorkspaceConflict("load")}>{t.workspaceConflictLoad}</button><button type="button" className="qam-cms-primary" onClick={() => resolveWorkspaceConflict("overwrite")}>{t.workspaceConflictOverwrite}</button></div></section>}
    {contentImportPreview && <section className="qam-cms-import-preview" aria-labelledby="qam-cms-import-title"><header><div><h2 id="qam-cms-import-title">{t.importPreview}</h2><p>{t.importTotal}: {contentImportPreview.counts.total} · {t.importReady}: {contentImportPreview.counts.ready} · {t.importInvalid}: {contentImportPreview.counts.invalid} · {t.importConflicts}: {contentImportPreview.counts.conflicts}</p></div><div><button type="button" className="qam-cms-primary" onClick={applyContentImport} disabled={!contentImportSelection.length}>{t.importApply}</button><button type="button" className="qam-cms-secondary" onClick={() => {setContentImportPreview(null);setContentImportSelection([]);}}>{t.importCancel}</button></div></header><ul>{contentImportPreview.rows.map(row => <li key={row.index}><label><input type="checkbox" checked={contentImportSelection.includes(row.index)} disabled={!row.ready} onChange={event => setContentImportSelection(current => event.target.checked ? [...current,row.index] : current.filter(index => index !== row.index))} /><span>{row.document?.translations?.[locale]?.title ?? row.document?.slug ?? ("#" + (row.index + 1))}</span><small>{row.ready ? t.importReady : row.issues.map(issue => issue.message).join(" · ")}</small></label></li>)}</ul>{!contentImportPreview.counts.ready && <p role="status">{t.importEmpty}</p>}</section>}
    <p className={"qam-cms-workspace-status is-" + workspaceStatus} role="status" aria-live="polite">{workspaceStatus === "saving" ? t.workspaceSaving : workspaceStatus === "saved" ? t.workspaceSaved : workspaceStatus === "error" ? t.workspaceSaveError : ""}</p>
    <div className="qam-cms-preview-warning" role="note"><strong>PREVIEW</strong><span>{t.preview}</span></div>
    <section className="qam-cms-stats" aria-label={t.title}>
      {([{ key: "total", value: summary.total }, { key: "draft", value: summary.draft }, { key: "review", value: summary.review }, { key: "published", value: summary.published }, { key: "archived", value: summary.archived }, { key: "incomplete", value: summary.incompleteTranslations }] as const).map((item) =>
        <article className="qam-cms-stat" key={item.key}><span>{t[item.key]}</span><strong>{item.value}</strong></article>)}
    </section>
    <section className="qam-cms-quality-queue" aria-label={t.qualityQueueTitle}>
      <header><div><h2>{t.qualityQueueTitle}</h2><p>{t.qualityQueueSubtitle}</p></div><strong>{qualityQueueSummary.total}</strong></header>
      <div className="qam-cms-quality-queue-summary">
        <article><span>{t.qualityQueueAttention}</span><strong>{qualityQueueSummary.total}</strong></article>
        <article><span>{t.qualityQueueBlocked}</span><strong>{qualityQueueSummary.blocked}</strong></article>
        <article><span>{t.qualityQueueWarningsOnly}</span><strong>{qualityQueueSummary.warningsOnly}</strong></article>
        <article><span>{t.qualityQueueAverage}</span><strong>{qualityQueueSummary.averageScore}%</strong></article>
        <article><span>{t.qualityAuditReadiness}</span><strong>{qualityAudit.summary.readinessRate}%</strong></article>
      </div>
      <div className="qam-cms-quality-queue-locales qam-cms-quality-locales" aria-label={t.qualityQueueLocaleGaps}>
        <span>{t.qualityQueueLocaleGaps}</span><strong>AR {qualityQueueSummary.missingByLocale.ar}</strong><strong>EN {qualityQueueSummary.missingByLocale.en}</strong><strong>RU {qualityQueueSummary.missingByLocale.ru}</strong>
      </div>
      <div className="qam-cms-quality-queue-controls">
        <label><span className="qam-cms-visually-hidden">{t.qualityQueueSearch}</span><input value={qualityQueueQuery} onChange={event=>{setQualityQueueQuery(event.target.value);setQualityQueueLimit(12);}} placeholder={t.qualityQueueSearch}/></label>
        <div role="group" aria-label={t.qualityQueueTitle}>
          <button type="button" aria-pressed={qualityQueueFilter==="all"} onClick={()=>{setQualityQueueFilter("all");setQualityQueueLimit(12);}}>{t.qualityQueueAll}</button>
          <button type="button" aria-pressed={qualityQueueFilter==="blocked"} onClick={()=>{setQualityQueueFilter("blocked");setQualityQueueLimit(12);}}>{t.qualityQueueBlocked}</button>
          <button type="button" aria-pressed={qualityQueueFilter==="warnings"} onClick={()=>{setQualityQueueFilter("warnings");setQualityQueueLimit(12);}}>{t.qualityQueueWarningsOnly}</button>
          <button type="button" aria-pressed={qualityQueueFilter==="duplicates"} onClick={()=>{setQualityQueueFilter("duplicates");setQualityQueueLimit(12);}}>{t.qualityQueueDuplicatesOnly}</button>
        </div>
        <button type="button" className="qam-cms-quality-queue-export" onClick={exportQualityQueue}>{t.qualityQueueExport}</button>
        <button type="button" className="qam-cms-quality-queue-export" onClick={exportQualityAudit}>{t.qualityAuditExport}</button>
      </div>
      <p className="qam-cms-quality-queue-count">{t.qualityQueueShowing}: {visibleQualityQueue.length} / {qualityQueue.length}</p>
      {visibleQualityQueue.length ? <div className="qam-cms-quality-queue-list">{visibleQualityQueue.slice(0,qualityQueueLimit).map(item=><article key={item.documentId} className="qam-cms-quality-queue-item">
        <div className="qam-cms-quality-queue-main"><strong>{item.title}</strong><span>{t.type}: {item.type} · {item.slug} · {t.statusNames[item.status as CmsStatus] ?? item.status}</span><small>{t.qualityQueueLocaleGaps}: {item.missingLocales.map(value=>value.toUpperCase()).join(" · ") || "—"}</small><div className="qam-cms-quality-queue-findings" aria-label={t.importIssues}>{item.issueCodes.slice(0,4).map((code,index)=><span key={`${code}-${index}`} data-issue-code={code} className={code==="duplicate_title"?"is-duplicate":""}>{code==="duplicate_title"?t.qualityQueueDuplicatesOnly:code.replaceAll("_"," ")}</span>)}{item.issueCodes.length>4&&<span>+{item.issueCodes.length-4}</span>}</div></div>
        <div className="qam-cms-quality-queue-metrics"><span className={item.blockerCount?"has-blockers":""}>{item.blockerCount} {t.qualityQueueBlockers}</span><span>{item.warningCount} {t.qualityQueueWarnings}</span><span>{item.averageScore}% {t.qualityQueueScore}</span></div>
        <button type="button" onClick={()=>{setSelectedId(item.documentId);setActiveLocale(locale);setFormValues({});setCompareSnapshot(null);setNotice("");}}>{t.qualityQueueOpen}</button>
      </article>)}</div> : <p className="qam-cms-quality-queue-empty">{t.qualityQueueEmpty}</p>}
      {visibleQualityQueue.length > qualityQueueLimit && <button type="button" className="qam-cms-secondary qam-cms-quality-queue-more" onClick={()=>setQualityQueueLimit(value=>Math.min(value+12,visibleQualityQueue.length))}>{t.qualityQueueShowMore} · {Math.min(12,visibleQualityQueue.length-qualityQueueLimit)}</button>}
    </section>
    <section className="qam-cms-toolbar" aria-label={t.list}>
      <label className="qam-cms-search"><span className="qam-cms-visually-hidden">{t.search}</span><input value={query} placeholder={t.search} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label>
      <label><span>{t.status}</span><select value={status} onChange={(event) => { setStatus(event.target.value as StatusFilter); setPage(1); }} >{statuses.map((value) => <option key={value} value={value}>{value === "all" ? t.all : t.statusNames[value]}</option>)}</select></label>
      <label><span>{t.type}</span><select value={type} onChange={(event) => { setType(event.target.value as TypeFilter); setPage(1); }} >{types.map((value) => <option key={value} value={value}>{value === "all" ? t.all : t.typeNames[value]}</option>)}</select></label>
      <label><span>{t.language}</span><select value={localeFilter} onChange={(event) => { setLocaleFilter(event.target.value as Locale | "all"); setPage(1); }}><option value="all">{t.all}</option><option value="ar">العربية</option><option value="en">English</option><option value="ru">Русский</option></select></label>
    </section>
    <div className="qam-cms-layout">
      <section className="qam-cms-list-panel">
        <div className="qam-cms-section-heading"><h2>{t.list}</h2><span>{result.total}</span></div>
        {result.items.length ? <div className="qam-cms-record-list">
          {result.items.map((document) => {
            const progress = getCmsTranslationCompleteness(document);
            return <button type="button" key={document.id} className={"qam-cms-record" + (selectedId === document.id ? " is-active" : "")} onClick={() => { setSelectedId(document.id); setActiveLocale(locale); setNotice(""); setFormValues({}); }}>
              <span className="qam-cms-record-top"><strong>{document.translations[locale]?.title ?? document.translations.en?.title ?? document.slug}</strong><span className={"qam-cms-status status-" + document.status}>{t.statusNames[document.status]}</span></span>
              <span className="qam-cms-record-meta"><span>{t.typeNames[document.type]}</span><span>{document.slug}</span><span>v{document.version}</span></span>
              <span className="qam-cms-progress"><span style={{ width: (progress.complete / progress.total * 100) + "%" }} /></span>
              <span className="qam-cms-record-foot"><span>{t.translations}</span><span>{progress.complete}/{progress.total}</span></span>
            </button>;
          })}
        </div> : <p className="qam-cms-empty">{t.empty}</p>}
        <div className="qam-cms-pagination">
          <button type="button" disabled={!result.hasPrevious} onClick={() => setPage((value) => Math.max(1, value - 1))}>{t.previous}</button>
          <span>{t.page} {result.page} {t.of} {result.totalPages}</span>
          <button type="button" disabled={!result.hasNext} onClick={() => setPage((value) => value + 1)}>{t.next}</button>
        </div>
      </section>
      <section className="qam-cms-editor-panel">
        {selected ? <>
          <div className="qam-cms-section-heading"><div><h2>{t.edit}</h2><span>{selected.id} · {t.version} {selected.version}</span></div><span className={"qam-cms-status status-" + selected.status}>{t.statusNames[selected.status]}</span></div>
          <div className="qam-cms-detail-meta"><span>{t.slug}: <strong>{selected.slug}</strong></span><span>{t.updated}: <strong>{new Date(selected.updatedAt).toLocaleDateString(locale)}</strong></span></div>
          <div className="qam-cms-locale-tabs" role="group" aria-label={t.language}>
            {locales.map((value) => <button key={value} type="button" aria-pressed={activeLocale === value} onClick={() => { setActiveLocale(value); setFormValues({}); }}>{value.toUpperCase()}</button>)}
          </div>
          {qualityReport && <section className="qam-cms-quality" aria-label={t.qualityTitle}>
            <div className="qam-cms-quality-heading"><h3>{t.qualityTitle}</h3><span className={qualityReport.ready ? "is-ready" : "is-warning"}>{qualityReport.ready ? t.qualityReady : t.qualityNeedsWork}</span></div>
            <div className="qam-cms-quality-locales">
              {qualityReport.locales.map((item) => <div key={item.locale} className="qam-cms-quality-locale">
                <strong>{item.locale.toUpperCase()}</strong><span>{t.qualityScore}: {item.score}%</span><span className={item.ready ? "is-ready" : "is-warning"}>{item.ready ? t.qualityLocaleReady : t.qualityLocaleBlocked}</span>
                <div className="qam-cms-quality-track"><span style={{ width: item.score + "%" }} /></div>
              </div>)}
            </div>
            {qualityReport.issues.length > 0 && <div className="qam-cms-quality-issues" aria-live="polite">
              <strong>{t.qualityGlobal}</strong>
              <ul>{qualityReport.issues.map((issue) => <li key={issue.code + issue.locale + issue.field} className={"is-" + issue.severity}>
                <span>{issue.locale ? issue.locale.toUpperCase() + " · " : ""}</span>{({
                  missing_title:t.qualityMissingTitle,missing_summary:t.qualityMissingSummary,missing_body:t.qualityMissingBody,
                  missing_seo_title:t.qualityMissingSeoTitle,missing_seo_description:t.qualityMissingSeoDescription,
                  seo_title_too_long:t.qualitySeoTitleTooLong,seo_description_too_long:t.qualitySeoDescriptionTooLong,duplicate_slug:t.qualityDuplicateSlug,
                  title_too_long:t.qualityTitleTooLong,summary_too_short:t.qualitySummaryTooShort,body_too_short:t.qualityBodyTooShort,
                  cover_alt_missing:t.qualityImageAltMissing,tags_missing:t.qualityTagsMissing
                } as Record<string,string>)[issue.code] ?? issue.field}
              </li>)}</ul>
            </div>}
          </section>}
          <div className="qam-cms-fields">
            {fieldNames.map((field) => {
              const value = formValues[field] ?? translation?.[field] ?? "";
              const limit = fieldLimits[field];
              return <label key={field}><span>{t[field === "title" ? "titleField" : field]}</span>
                {field === "body"
                  ? <textarea rows={7} maxLength={limit} value={value} disabled={selected.status === "archived" || selected.status === "review"} onChange={(event) => editField(field, event.target.value)} />
                  : <input maxLength={limit} value={value} disabled={selected.status === "archived" || selected.status === "review"} onChange={(event) => editField(field, event.target.value)} />}
                <small className="qam-cms-field-count">{value.length.toLocaleString(locale)} / {limit.toLocaleString(locale)} {t.chars}</small>
              </label>;
            })}
          </div>
          <section className="qam-cms-live-preview" aria-label={t.livePreview}>
            <div className="qam-cms-preview-heading"><h3>{t.livePreview}</h3>{hasUnsavedChanges && <span>{t.unsaved}</span>}</div>
            <article className="qam-cms-content-preview">
              <span>{t.typeNames[selected.type]} · {selected.slug}</span>
              <h4>{previewTitle || t.emptyTitle}</h4>
              <p>{previewSummary || t.emptySummary}</p>
              <div>{previewBody || t.emptySummary}</div>
            </article>
            <div className="qam-cms-search-preview">
              <h4>{t.searchPreview}</h4>
              <strong>{previewSeoTitle || t.emptyTitle}</strong>
              <span>example.com/{selected.slug}</span>
              <p>{previewSeoDescription || t.emptySummary}</p>
              <small>{previewSeoTitle.length}/60 · {previewSeoDescription.length}/160</small>
            </div>
          </section>
          <div className="qam-cms-action-row">
            {selected.status === "archived" ? <button type="button" className="qam-cms-secondary" onClick={restoreArchived}>{t.restore}</button> : <>
              <button type="button" className="qam-cms-secondary" onClick={saveTranslation} disabled={selected.status === "review" || !hasUnsavedChanges}>{t.save}</button>
              {hasUnsavedChanges && <button type="button" className="qam-cms-secondary" onClick={() => { setFormValues({}); setNotice(""); }}>{t.discard}</button>}
              {selected.status === "review" && <button type="button" className="qam-cms-secondary" onClick={returnToDraft}>{t.reject}</button>}
              <button type="button" className="qam-cms-primary" disabled={selected.status !== "draft" || completeness?.complete !== 3 || Object.keys(formValues).length > 0} onClick={submitForReview}>{t.submit}</button>
              <button type="button" className="qam-cms-secondary" onClick={archiveSelected}>{t.archive}</button>
            </>}
            <button type="button" className="qam-cms-secondary" onClick={duplicateSelected}>{t.duplicate}</button>
          </div>
          <p className="qam-cms-locked-note">{t.publishLocked}</p>
          {notice && <p className="qam-cms-notice" role="status">{notice}</p>}
          <div className="qam-cms-activity"><h3>{t.event}</h3>{events.length ? <ul>{events.map((event, index) => <li key={index}>{event}</li>)}</ul> : <p>{t.noEvents}</p>}</div>
          <div className="qam-cms-activity qam-cms-history"><h3>{t.history}</h3>{(versionHistory[selected.id] ?? []).length ? <ol>{(versionHistory[selected.id] ?? []).map((snapshot) => <li key={snapshot.version}><span>v{snapshot.version} · {new Date(snapshot.updatedAt).toLocaleString(locale)}</span><div className="qam-cms-history-actions"><button type="button" className="qam-cms-secondary" onClick={() => setCompareSnapshot(structuredClone(snapshot))}>{t.compare}</button><button type="button" className="qam-cms-secondary" disabled={selected.status === "review"} onClick={() => restoreHistoricalVersion(snapshot)}>{t.restoreVersion}</button></div></li>)}</ol> : <p>{t.noHistory}</p>}</div>
          {compareSnapshot && <section className="qam-cms-version-diff" aria-label={t.compareTitle}>
            <div className="qam-cms-version-diff-heading"><h3>{t.compareTitle}</h3><button type="button" className="qam-cms-secondary" onClick={() => setCompareSnapshot(null)} aria-label="Close version comparison">×</button></div>
            <div className="qam-cms-version-diff-meta"><span>{t.older}: v{compareSnapshot.version}</span><span>{t.current}: v{selected.version}</span></div>
            {versionDiff.length === 0 ? <p>{t.noChanges}</p> : <ol>{versionDiff.map((change) => <li key={change.path} className={"is-" + change.kind}>
              <strong>{change.path.startsWith("translations.") ? t[change.path.split(".").pop() as TranslationField] : change.label}</strong><span>{change.locale?.toUpperCase() ?? ""}</span>
              <div><del>{change.before.length > 1200 ? change.before.slice(0, 1200) + "…" : change.before || "—"}</del><ins>{change.after.length > 1200 ? change.after.slice(0, 1200) + "…" : change.after || "—"}</ins></div>
            </li>)}</ol>}
          </section>}
        </> : <p className="qam-cms-empty">{t.noSelection}</p>}
      </section>
    </div>
  </main>;
}


export function CmsAdminWorkbench({ locale, dataSource }: { locale: Locale; dataSource?: CmsWorkbenchDataSource }) {
  return dataSource
    ? <CmsRemoteAdminWorkbench locale={locale} dataSource={dataSource} />
    : <CmsPreviewAdminWorkbench locale={locale} />;
}

export { CmsRemoteAdminWorkbench };
