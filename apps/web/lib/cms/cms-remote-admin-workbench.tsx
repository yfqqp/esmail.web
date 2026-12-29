"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import type { CmsAsset, CmsContentDocument, CmsLocale, CmsStatus, CmsContentType, CmsTranslation } from "./content-schema";
import { MediaUploadApiClient } from "../media/media-upload-api-client.mjs";
import { buildCmsMediaUsage, parseCmsBodyImages, replaceCmsBodyImageToken, serializeCmsMediaUsageCsv, splitCmsBodyImages } from "./cms-media-usage.mjs";
import { renderCmsMarkdown } from "./cms-body-markdown";
import { createCmsPreviewDraft } from "./cms-workbench-model.mjs";
import { CmsWorkbenchSession } from "./cms-workbench-session.mjs";
import { canNavigateAwayFromCmsDraft } from "./cms-workbench-navigation.mjs";
import type { CmsWorkbenchDataSource } from "./cms-workbench-session.mjs";
import { buildCmsContentQualityQueue, buildCmsContentQualityReport, evaluateCmsContentQuality, filterCmsContentQualityQueue, serializeCmsContentQualityQueueCsv, serializeCmsContentQualityReport, summarizeCmsContentQualityQueue } from "./cms-content-quality.mjs";
import { applyCmsContentImport, prepareCmsContentImport, serializeCmsContentExport } from "./cms-import-preview.mjs";
import type { CmsImportPreview } from "./cms-import-preview.mjs";
import { compareCmsVersions } from "./cms-version-diff.mjs";

type Field = "title" | "summary" | "body" | "seoTitle" | "seoDescription";
type StatusFilter = CmsStatus | "all";
type CmsAuditEntry = { id?: string; actorId?: string; action?: string; resourceId?: string; previousVersion?: number | null; nextVersion?: number; occurredAt?: string; requestId?: string; metadata?: Record<string, unknown> };
type CmsBulkRunRow = { documentId: string; title: string; slug: string; outcome: "completed" | "skipped" | "failed"; reason: string; versionBefore?: number; versionAfter?: number; statusBefore?: string; statusAfter?: string };
type CmsBulkRunReport = { action: "review" | "publish" | "withdraw" | "archive"; completedAt: string; rows: CmsBulkRunRow[] };
type TypeFilter = CmsContentType | "all";

type CmsUploadedImage = { publicId: string; secureUrl: string; width: number; height: number; mimeType: string };

function isVerifiedCmsImageUpload(value: unknown): value is CmsUploadedImage {
  if (!value || typeof value !== "object") return false;
  const asset = value as Record<string, unknown>;
  if (typeof asset.publicId !== "string" ||
      !/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(asset.publicId) ||
      typeof asset.secureUrl !== "string" ||
      !Number.isSafeInteger(asset.width) || (asset.width as number) <= 0 ||
      !Number.isSafeInteger(asset.height) || (asset.height as number) <= 0 ||
      !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(String(asset.mimeType))) return false;
  try {
    const url = new URL(asset.secureUrl);
    return url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      !url.port && !url.username && !url.password &&
      !url.search && !url.hash &&
      url.pathname.includes("/image/upload/");
  } catch {
    return false;
  }
}


const locales: CmsLocale[] = ["ar", "en", "ru"];

const recoveryLabels: Record<CmsLocale, { exportDraft: string; restoreDraft: string; recoverySaved: string; recoveryRestored: string; recoveryInvalid: string; recoveryWrongDocument: string; recoveryVersionMismatch: string; versionConflict: string; localFound: string; restoreLocal: string; dismissLocal: string; localSaved: string }> = {
  ar: { exportDraft: "تنزيل نسخة احتياطية للمسودة", restoreDraft: "استعادة نسخة مسودة", recoverySaved: "تم تنزيل نسخة المسودة الاحتياطية.", recoveryRestored: "استُعيدت تعديلات المسودة محلياً؛ احفظها على الخادم لتثبيتها.", recoveryInvalid: "ملف الاستعادة غير صالح أو يتجاوز الحجم المسموح.", recoveryWrongDocument: "هذه النسخة تخص مستنداً آخر، ولم تُطبّق.", recoveryVersionMismatch: "تعتمد النسخة على إصدار مختلف. ستُستعاد كمسودة محلية فوق الإصدار الحالي؛ راجع الفروقات قبل الحفظ. هل تريد المتابعة؟", versionConflict: "رفض الخادم الحفظ بسبب تعارض. احتفظنا بتعديلاتك المحلية؛ راجع رسالة الخادم وسجل الإصدارات وعالج التعارض قبل إعادة الحفظ.", localFound: "وجدنا تعديلات محلية احتياطية لهذه المسودة من زيارة سابقة لهذا المتصفح.", restoreLocal: "استعادة التعديلات المحلية", dismissLocal: "تجاهل النسخة المحلية", localSaved: "تُحفظ نسخة استرداد محلية تلقائياً أثناء التحرير." },
  en: { exportDraft: "Download draft backup", restoreDraft: "Restore draft backup", recoverySaved: "Draft backup downloaded.", recoveryRestored: "Draft edits restored locally. Save them to the server to persist the changes.", recoveryInvalid: "The recovery file is invalid or exceeds the allowed size.", recoveryWrongDocument: "This backup belongs to another document and was not applied.", recoveryVersionMismatch: "This backup is based on a different version. It will be restored as a local draft over the current version; review the differences before saving. Continue?", versionConflict: "The server rejected the save because of a conflict. Your local edits are preserved; review the server message and version history, resolve the conflict, then save again.", localFound: "A local recovery copy for this draft was found from an earlier visit in this browser.", restoreLocal: "Restore local edits", dismissLocal: "Dismiss local copy", localSaved: "A local recovery copy is saved automatically while you edit." },
  ru: { exportDraft: "Скачать резервную копию черновика", restoreDraft: "Восстановить черновик", recoverySaved: "Резервная копия черновика скачана.", recoveryRestored: "Изменения черновика восстановлены локально. Сохраните их на сервере.", recoveryInvalid: "Файл восстановления недействителен или превышает допустимый размер.", recoveryWrongDocument: "Эта копия относится к другому документу и не была применена.", recoveryVersionMismatch: "Копия создана на основе другой версии. Она будет восстановлена как локальный черновик поверх текущей версии; проверьте различия перед сохранением. Продолжить?", versionConflict: "Сервер отклонил сохранение из-за конфликта. Локальные изменения сохранены; проверьте сообщение сервера и историю версий, устраните конфликт и повторите сохранение.", localFound: "Найдена локальная резервная копия этого черновика из предыдущего посещения в этом браузере.", restoreLocal: "Восстановить локальные изменения", dismissLocal: "Отклонить локальную копию", localSaved: "Во время редактирования автоматически сохраняется локальная копия." }
};
const statuses: StatusFilter[] = ["all", "draft", "review", "published", "archived"];
const types: TypeFilter[] = ["all", "page", "project", "experience", "achievement", "article"];
const newContentTypeLabels: Record<CmsLocale, Record<CmsContentType, string>> = {
  ar: { page: "صفحة", project: "مشروع", experience: "خبرة", achievement: "إنجاز", article: "مقال" },
  en: { page: "Page", project: "Project", experience: "Experience", achievement: "Achievement", article: "Article" },
  ru: { page: "Страница", project: "Проект", experience: "Опыт", achievement: "Достижение", article: "Статья" }
};
const editorialFields: Field[] = ["title", "summary", "body"];
const seoFields: Field[] = ["seoTitle", "seoDescription"];
const editorSectionLabels: Record<CmsLocale, { editorial: string; discovery: string; translationProgress: string; fieldsReady: string }> = {
  ar: { editorial: "المحتوى التحريري", discovery: "الظهور في محركات البحث", translationProgress: "اكتمال الترجمات", fieldsReady: "حقول مكتملة" },
  en: { editorial: "Editorial content", discovery: "Search appearance", translationProgress: "Translation coverage", fieldsReady: "Fields complete" },
  ru: { editorial: "Основной материал", discovery: "Отображение в поиске", translationProgress: "Готовность переводов", fieldsReady: "Полей заполнено" }
};


const newDraftGuidance: Record<CmsLocale, Record<CmsContentType, { purpose: string; outline: string }>> = {
  ar: {
    page: { purpose: "صفحة تعريفية ثابتة مثل نبذة عنك أو صفحة التواصل.", outline: "رتّبها إلى مقدمة واضحة، معلومات أساسية، ثم روابط أو إجراء تالي." },
    project: { purpose: "اعرض مشروعاً عملياً مع المشكلة والحل ودورك والنتيجة.", outline: "ابدأ بالفكرة، ثم التقنيات والخطوات، وأخيراً النتيجة وصورة أو نموذج للمشروع." },
    experience: { purpose: "وثّق تجربة دراسية أو عملية أو مشاركة مهمة.", outline: "اذكر السياق والفترة ودورك وما تعلمته أو أنجزته." },
    achievement: { purpose: "سجّل جائزة أو شهادة أو إنجازاً يمكن التحقق منه.", outline: "أضف اسم الإنجاز والجهة والتاريخ ومعيار الفوز أو سبب التكريم." },
    article: { purpose: "اكتب موضوعاً معرفياً أو قصة أو رأياً منظماً.", outline: "استخدم عنواناً محدداً ومقدمة، ثم عناوين فرعية وأمثلة وخلاصة." }
  },
  en: {
    page: { purpose: "A stable information page such as an about or contact page.", outline: "Organize it around a clear introduction, essential details, and a useful next step." },
    project: { purpose: "Present a practical project, its problem, solution, your role, and outcome.", outline: "Explain the idea, tools and process, then show the result or a project image." },
    experience: { purpose: "Document a meaningful study, work, or community experience.", outline: "Include context, dates, your role, and what you learned or contributed." },
    achievement: { purpose: "Record an award, certificate, or verifiable accomplishment.", outline: "Add the achievement, issuing organization, date, and selection or recognition criteria." },
    article: { purpose: "Publish an informative topic, story, or structured opinion.", outline: "Use a focused title and introduction, descriptive sections, examples, and a conclusion." }
  },
  ru: {
    page: { purpose: "Постоянная информационная страница, например «Обо мне» или контакты.", outline: "Добавьте ясное вступление, основные сведения и следующий полезный шаг." },
    project: { purpose: "Опишите проект, проблему, решение, вашу роль и результат.", outline: "Расскажите об идее, инструментах и процессе, затем покажите результат." },
    experience: { purpose: "Опишите важный учебный, рабочий или общественный опыт.", outline: "Укажите контекст, даты, вашу роль и полученные результаты." },
    achievement: { purpose: "Зафиксируйте награду, сертификат или подтверждаемое достижение.", outline: "Укажите название, организацию, дату и критерии награждения." },
    article: { purpose: "Опубликуйте полезный материал, историю или структурированное мнение.", outline: "Выберите точный заголовок, напишите вступление, разделы, примеры и вывод." }
  }
};


const previewLabels: Record<CmsLocale, { show: string; hide: string; eyebrow: string; missingTitle: string; missingSummary: string; missingBody: string; imageHint: string; noImage: string; desktop: string; tablet: string; mobile: string }> = {
  ar: { show: "معاينة شكل الصفحة", hide: "إخفاء المعاينة", eyebrow: "معاينة قبل النشر", missingTitle: "عنوان المحتوى سيظهر هنا", missingSummary: "أضف ملخصاً ليظهر في مقدمة الصفحة.", missingBody: "سيظهر نص المحتوى هنا بعد كتابته.", imageHint: "مكان صورة الغلاف", noImage: "لم تُضف صورة غلاف بعد", desktop: "سطح المكتب", tablet: "الجهاز اللوحي", mobile: "الهاتف" },
  en: { show: "Preview page layout", hide: "Hide preview", eyebrow: "Pre-publication preview", missingTitle: "Your content title will appear here", missingSummary: "Add a summary to introduce this page.", missingBody: "Your content will appear here when written.", imageHint: "Cover image area", noImage: "No cover image has been added", desktop: "Desktop", tablet: "Tablet", mobile: "Mobile" },
  ru: { show: "Предпросмотр страницы", hide: "Скрыть предпросмотр", eyebrow: "Предпросмотр перед публикацией", missingTitle: "Здесь появится заголовок", missingSummary: "Добавьте краткое описание страницы.", missingBody: "Здесь появится основной текст.", imageHint: "Область обложки", noImage: "Обложка ещё не добавлена", desktop: "Компьютер", tablet: "Планшет", mobile: "Телефон" }
};


const mediaLabels: Record<CmsLocale, { details: string; dimensions: string; format: string; altReady: string; altMissing: string; noImage: string; blockers: string; reviewBlocked: string }> = {
  ar: { details: "تفاصيل الوسائط", dimensions: "الأبعاد", format: "الصيغة", altReady: "النص البديل موجود", altMissing: "النص البديل مطلوب", noImage: "لا توجد صورة غلاف مرفقة؛ الصورة اختيارية.", blockers: "موانع النشر", reviewBlocked: "أكمل الحقول الأساسية والترجمات المطلوبة قبل إرسال المحتوى للمراجعة أو النشر." },
  en: { details: "Media details", dimensions: "Dimensions", format: "Format", altReady: "Alternative text is present", altMissing: "Alternative text is required", noImage: "No cover image attached; a cover is optional.", blockers: "Publishing blockers", reviewBlocked: "Complete the required fields and translations before submitting for review or publishing." },
  ru: { details: "Сведения о медиа", dimensions: "Размеры", format: "Формат", altReady: "Альтернативный текст добавлен", altMissing: "Требуется альтернативный текст", noImage: "Обложка не добавлена; изображение необязательно.", blockers: "Блокирующие замечания", reviewBlocked: "Заполните обязательные поля и переводы перед отправкой на проверку или публикацией." }
};

function contentTypeLabel(value: CmsContentType, locale: CmsLocale) {
  return newContentTypeLabels[locale][value];
}


const words = {
  ar: {
    title: "إدارة المحتوى", subtitle: "اتصال مباشر بواجهة CMS — لا توجد بيانات تجريبية",
    search: "ابحث في المحتوى…", all: "الكل", clearFilters: "مسح عوامل التصفية", resultsCount: "نتيجة", create: "مسودة جديدة", reload: "تحديث",
    type: "النوع", status: "الحالة", locale: "اللغة", list: "المحتوى", edit: "تحرير",
    noSelection: "اختر محتوى من القائمة.", noItems: "لا توجد نتائج.", loading: "جارٍ التحميل…",
    titleField: "العنوان", summary: "الملخص", body: "المحتوى", seoTitle: "عنوان SEO", seoDescription: "وصف SEO", tags: "الوسوم", tagsHint: "افصل الوسوم بفواصل أو أسطر جديدة (حتى 30 وسمًا).", slugField: "الرابط المختصر", slugHint: "أحرف لاتينية صغيرة وأرقام وشرطات فقط، ويجب أن يكون فريدًا ضمن نوع المحتوى.", coverAlt: "النص البديل للصورة", coverAltHint: "اكتب وصفًا موجزًا للصورة لقارئات الشاشة.", inlineImageHint: "ارفع الصورة من هنا لإدراجها في موضع المؤشر مع معرّف الأصل الموثّق تلقائياً.", inlineImageUpload: "إدراج صورة داخل المحتوى", inlineImagesLabel: "الصور المدرجة في هذا المحتوى", inlineImageRemove: "إزالة المرجع", inlineImageAlt: "النص البديل للصورة", inlineImageDragHint: "اسحب الصورة لتغيير موضعها.", bodyFormatHeading: "عنوان", bodyFormatSubheading: "عنوان فرعي", bodyFormatBold: "عريض", bodyFormatItalic: "مائل", bodyFormatLink: "رابط", bodyFormatBullet: "قائمة نقطية", bodyFormatNumber: "قائمة مرقمة", bodyFormatQuote: "اقتباس", bodyFormatParagraph: "فقرة عادية", bodyFormatCode: "كتلة برمجية", bodyFormatDivider: "فاصل", bodyShortcutHint: "اختصارات: Ctrl/⌘ + B عريض، I مائل، K رابط.", inlineImageMoveUp: "تحريك لأعلى", inlineImageMoveDown: "تحريك لأسفل", inlinePreviewLabel: "معاينة الصورة داخل النص", inlineImageUploading: "جارٍ رفع الصورة…", inlineImageUploaded: "أُدرجت الصورة في النص؛ احفظ المسودة لتثبيت التغيير.", coverUsageNotice: "هذه الصورة مرتبطة بـ {count} سجلات ضمن البيانات المحمّلة والسجل المحدد. هذا ليس جرداً شاملاً لكل المحتوى.", coverImage: "صورة الغلاف", uploadCover: "رفع صورة الغلاف", copyCoverUrl: "نسخ رابط الغلاف", coverUrlCopied: "تم نسخ رابط صورة الغلاف.", copyAssetId: "نسخ معرّف الأصل", copySeoPreview: "نسخ بيانات نتيجة البحث", seoPreviewCopied: "تم نسخ عنوان ووصف ورابط نتيجة البحث.", assetIdCopied: "تم نسخ معرّف الأصل.", clipboardFailed: "تعذّر النسخ من هذا المتصفح.", uploadingCover: "جارٍ رفع الصورة والتحقق منها…", coverUploaded: "تم رفع الصورة والتحقق منها. احفظ المسودة لتثبيت التغيير.", coverUploadFailed: "تعذّر رفع الصورة. تحقق من إعدادات Cloudinary وحاول مجددًا.", bodyLimit: "لا يمكن أن يتجاوز المحتوى 20,000 حرف. اختصر النص أو قلّل عدد الصور المدرجة.", discard: "تجاهل التعديلات", invalidSlug: "استخدم أحرفًا لاتينية صغيرة وأرقامًا وشرطات مفردة فقط.", invalidTagsCount: "الحد الأقصى 30 وسمًا.", invalidTag: "يجب ألا يتجاوز كل وسم 40 حرفًا.", duplicateTags: "لا يمكن تكرار الوسوم حتى مع اختلاف حالة الأحرف.", invalidCoverAlt: "النص البديل مطلوب ويجب ألا يتجاوز 300 حرف.",
    save: "حفظ على الخادم", review: "إرسال للمراجعة", withdraw: "إرجاع للمسودة",
    publish: "نشر", confirmPublish: "سيصبح هذا المحتوى منشوراً ومرئياً للزوار. هل تريد المتابعة؟", archive: "أرشفة", restore: "استعادة", restoreVersion: "استعادة الإصدار", confirmRestoreVersion: "استعادة هذا الإصدار ستستبدل محتوى المسودة الحالية. هل تريد المتابعة؟",
    versions: "سجل الإصدارات", audit: "سجل النشاط", noHistory: "لا يوجد سجل متاح.", auditCreated: "إنشاء مسودة", auditUpdated: "تحديث المحتوى", auditSubmitted: "إرسال للمراجعة", auditPublished: "نشر المحتوى", auditArchived: "أرشفة المحتوى", auditRestored: "استعادة المحتوى", auditVersion: "الإصدار", auditActor: "المنفّذ", auditInitial: "البداية", auditUnknownActor: "مستخدم غير معروف", auditUnknownAction: "عملية غير معروفة", auditSource: "المصدر", auditBulkImport: "استيراد جماعي", auditImportedAt: "وقت الاستيراد",
    draft: "مسودة", reviewStatus: "مراجعة", published: "منشور", archived: "مؤرشف",
    saved: "تم الحفظ على الخادم.", created: "تم إنشاء المسودة على الخادم.",
    exported: "تم تصدير المحتوى.", import: "استيراد مسودات", importDone: "اكتمل الاستيراد.",
    working: "جارٍ تنفيذ العملية…", failed: "تعذر تنفيذ الطلب.", dirty: "تعديلات غير محفوظة", confirmDiscard: "لديك تعديلات غير محفوظة. هل تريد تجاهلها والمتابعة؟",
    export: "تصدير JSON", exportLimit: "يمكن تصدير 50 سجلًا كحد أقصى في الملف الواحد. استخدم البحث أو المرشحات لتقليل النتائج.", version: "الإصدار", updated: "آخر تحديث", selected: "محدد",
    confirmArchive: "أرشفة هذا المحتوى؟", confirmSubmitReview: "إرسال المحتوى للمراجعة؟ بعد الإرسال لن تتمكن من تعديل المسودة حتى إعادتها.", confirmWithdraw: "إعادة المحتوى من المراجعة إلى المسودة؟", confirmRestoreArchived: "استعادة هذا المحتوى من الأرشيف إلى المسودات؟", error: "خطأ من الخادم",
    mediaUsageTitle: "خريطة استخدام الصور", mediaUsageSearch: "ابحث باسم الصورة أو الرابط أو المحتوى…", mediaUsageFilter: "نوع الاستخدام", mediaUsageAll: "كل الصور", mediaUsageSharedOnly: "المشتركة", mediaUsageVerifiedOnly: "معرّف موثّق", mediaUsageLegacyOnly: "رابط فقط", mediaUsageCoverOnly: "الأغلفة", mediaUsageBodyOnly: "داخل المحتوى", mediaUsageFiltered: "الصور المعروضة", mediaUsageClear: "مسح البحث والفلتر", mediaUsageExport: "تصدير سجل الاستخدام CSV", mediaUsageExportFiltered: "تصدير النتائج الحالية CSV", mediaUsageExported: "تم تصدير سجل استخدام الصور.", mediaUsagePlacements: "إجمالي المواضع", mediaUsageByLocale: "حسب اللغة", mediaUsageCovers: "الأغلفة", mediaUsageIntro: "ارتباطات الصور من السجلات المحمّلة بجميع اللغات الثلاث؛ لا تشمل الأصول غير المرتبطة بمحتوى.", mediaUsageCount: "صور مستخدمة", mediaUsageDocuments: "سجلات تشير إلى الصورة", mediaUsageOccurrences: "مواضع الاستخدام", mediaUsageCover: "الغلاف", mediaUsageBody: "داخل المحتوى", mediaUsageShared: "صورة مشتركة", mediaUsageSingle: "استخدام واحد", mediaUsageEmpty: "لا توجد صور مرتبطة بالمحتوى المحمّل في أي لغة.", mediaUsageOpen: "فتح المحتوى", mediaUsageOpenPlacement: "فتح موضع الصورة", mediaUsageScope: "النطاق: النتائج المحمّلة فقط", mediaUsageVerified: "مرتبط بمعرّف أصل موثّق", mediaUsageLegacy: "مطابقة برابط الصورة فقط", qualityTitle: "جودة المحتوى", qualitySubtitle: "تدقيق المحتوى المحمّل فقط؛ تكرار العناوين والروابط تنبيه تحريري", qualityAll: "الكل", qualityBlocked: "نواقص أساسية", qualityWarnings: "تحسينات فقط", qualitySearch: "ابحث في قائمة الجودة…", qualityExport: "تصدير CSV", qualityEmpty: "لا توجد عناصر تحتاج إلى تحسين.", qualityOpen: "فتح للتحرير", bulkSelect: "تحديد السجل", bulkSelectVisible: "تحديد النتائج الظاهرة", bulkSelected: "المحدد", bulkReview: "إرسال للمراجعة", bulkPublish: "نشر", bulkWithdraw: "سحب من المراجعة", bulkArchive: "أرشفة", bulkClear: "مسح التحديد", bulkConfirm: "تنفيذ «{action}» على {count} سجلاً؟", bulkResult: "اكتمل: {done} · تخطّي بسبب تغيّر الحالة: {skipped} · تعذر: {failed}", bulkSkippedStale: "تغيرت حالة السجل أو ظهرت موانع جديدة", bulkPreviewTitle: "معاينة العملية الجماعية", bulkEligible: "مؤهل", bulkSkipped: "سيتم تخطيه", bulkReasonStatus: "حالة السجل لا تسمح بهذه العملية", bulkReasonBlocker: "توجد موانع جودة يجب إصلاحها", bulkReasonAudit: "تقرير الجودة غير متاح", bulkExecute: "تنفيذ العملية على المؤهل فقط", bulkPreviewHint: "راجع السجلات وأسباب التخطي قبل التأكيد.", bulkSelectEligible: "تحديد المؤهل فقط", bulkSelectSkipped: "تحديد المتخطى فقط", bulkExportPlan: "تصدير خطة التنفيذ CSV", qualityAttention: "تحتاج اهتماماً", qualityAverage: "متوسط الجودة", qualityGaps: "الترجمات الناقصة", qualityBlockers: "نواقص", qualityWarningsCount: "تحسينات", qualityScore: "اكتمال", qualityIssues: "الملاحظات", qualityReady: "جاهز من ناحية المحتوى", qualityNeedsWork: "يحتاج إلى تحسين", qualityMissingTitle: "العنوان مطلوب", qualityMissingSummary: "الملخص مطلوب", qualityMissingBody: "المحتوى مطلوب", qualityMissingSeoTitle: "عنوان SEO غير موجود", qualityMissingSeoDescription: "وصف SEO غير موجود", qualityTitleTooLong: "العنوان أطول من الموصى به", qualitySummaryTooShort: "الملخص قصير ويحتاج سياقاً", qualityBodyTooShort: "المحتوى قصير ويحتاج تفاصيل", qualityCoverAlt: "الصورة تحتاج إلى نص بديل", qualityInlineImageAlt: "توجد صورة داخل المحتوى بلا نص بديل صالح", qualityInlineImageUrlInvalid: "رابط صورة داخل المحتوى غير آمن أو غير صالح", qualityInlineLinkUrlInvalid: "رابط داخل المحتوى غير آمن أو غير صالح", qualityTags: "أضف وسوماً للتصنيف", qualityNoQueue: "لا توجد مشكلات في العناصر المحمّلة.", qualityAuditExport: "تصدير تقرير التدقيق JSON", qualityDuplicateTitles: "مجموعات العناوين المكررة", qualityDuplicateSlugs: "مجموعات الروابط المكررة", qualityReadiness: "نسبة الجاهزية", qualityDuplicatesOnly: "العناوين أو الروابط المكررة", qualityMoreFindings: "ملاحظات إضافية",
    importPreview: "معاينة الاستيراد", importSelectReady: "تحديد السجلات الجاهزة", importSelectNone: "إلغاء التحديد", importReady: "جاهز للاستيراد", importInvalid: "غير صالح", importConflicts: "تعارضات", importTotal: "إجمالي السجلات", importApply: "استيراد المحدد", importCancel: "إلغاء المعاينة", importIssues: "الملاحظات", importSelect: "تحديد السجل", importEmpty: "حدد سجلًا صالحًا واحدًا على الأقل.", compare: "مقارنة", compareWith: "مقارنة مع الإصدار", changes: "التغييرات", noChanges: "لا توجد تغييرات بين الإصدارين.", added: "أُضيف", removed: "حُذف", changed: "تغيّر"
  },
  en: {
    title: "Content management", subtitle: "Connected to the CMS API — no demo data",
    search: "Search content…", all: "All", clearFilters: "Clear filters", resultsCount: "results", create: "New draft", reload: "Refresh",
    type: "Type", status: "Status", locale: "Language", list: "Content", edit: "Edit",
    noSelection: "Choose an item from the list.", noItems: "No matching content.", loading: "Loading…",
    titleField: "Title", summary: "Summary", body: "Body", seoTitle: "SEO title", seoDescription: "SEO description", tags: "Tags", tagsHint: "Separate tags with commas or new lines (up to 30 tags).", slugField: "URL slug", slugHint: "Use lowercase letters, numbers, and hyphens; keep it unique within this content type.", coverAlt: "Cover image alt text", coverAltHint: "Write a concise image description for screen readers.", inlineImageHint: "Upload an image here to insert it at the cursor with its verified asset ID automatically.", inlineImageUpload: "Insert image in body", inlineImagesLabel: "Images in this content", inlineImageRemove: "Remove reference", inlineImageAlt: "Image alternative text", inlineImageDragHint: "Drag an image to change its position.", bodyFormatHeading: "Heading", bodyFormatSubheading: "Subheading", bodyFormatBold: "Bold", bodyFormatItalic: "Italic", bodyFormatLink: "Link", bodyFormatBullet: "Bulleted list", bodyFormatNumber: "Numbered list", bodyFormatQuote: "Quote", bodyFormatParagraph: "Paragraph", bodyFormatCode: "Code block", bodyFormatDivider: "Divider", bodyShortcutHint: "Shortcuts: Ctrl/⌘ + B bold, I italic, K link.", inlineImageMoveUp: "Move up", inlineImageMoveDown: "Move down", inlinePreviewLabel: "Inline image preview", inlineImageUploading: "Uploading image…", inlineImageUploaded: "Image inserted into the body; save the draft to keep it.", coverUsageNotice: "This image is referenced by {count} records in the loaded results and selected record. This is not a complete site-wide inventory.", coverImage: "Cover image", uploadCover: "Upload cover image", copyCoverUrl: "Copy cover URL", coverUrlCopied: "Cover image URL copied.", copyAssetId: "Copy asset ID", copySeoPreview: "Copy search preview", seoPreviewCopied: "Search title, description and path copied.", assetIdCopied: "Asset ID copied.", clipboardFailed: "Clipboard access is unavailable in this browser.", uploadingCover: "Uploading and verifying image…", coverUploaded: "Image uploaded and verified. Save the draft to keep the change.", coverUploadFailed: "The image could not be uploaded. Check Cloudinary configuration and try again.", bodyLimit: "The body cannot exceed 20,000 characters. Shorten the text or reduce the number of embedded images.", discard: "Discard changes", invalidSlug: "Use lowercase letters, numbers and single hyphens only.", invalidTagsCount: "Use no more than 30 tags.", invalidTag: "Each tag must contain 40 characters or fewer.", duplicateTags: "Tags must be unique, ignoring letter case.", invalidCoverAlt: "Alternative text is required and must be 300 characters or fewer.",
    save: "Save to server", review: "Submit for review", withdraw: "Return to draft",
    publish: "Publish", confirmPublish: "This content will become published and visible to visitors. Continue?", archive: "Archive", restore: "Restore", restoreVersion: "Restore version", confirmRestoreVersion: "Restoring this version will replace the current draft content. Continue?",
    versions: "Version history", audit: "Activity log", noHistory: "No history available.", auditCreated: "Draft created", auditUpdated: "Content updated", auditSubmitted: "Submitted for review", auditPublished: "Content published", auditArchived: "Content archived", auditRestored: "Content restored", auditVersion: "Version", auditActor: "By", auditInitial: "Initial", auditUnknownActor: "Unknown user", auditUnknownAction: "Unknown action", auditSource: "Source", auditBulkImport: "Bulk import", auditImportedAt: "Imported at",
    draft: "Draft", reviewStatus: "In review", published: "Published", archived: "Archived",
    saved: "Saved on the server.", created: "Draft created on the server.",
    exported: "Content exported.", import: "Import drafts", importDone: "Import completed.",
    working: "Working…", failed: "The request failed.", dirty: "Unsaved changes", confirmDiscard: "You have unsaved changes. Discard them and continue?",
    export: "Export JSON", exportLimit: "A single export can contain up to 50 records. Use search or filters to narrow the results.", version: "Version", updated: "Last updated", selected: "Selected",
    confirmArchive: "Archive this content?", confirmSubmitReview: "Submit this content for review? You will need to withdraw it before editing again.", confirmWithdraw: "Return this item from review to draft?", confirmRestoreArchived: "Restore this archived item to drafts?", error: "Server error",
    mediaUsageTitle: "Image usage map", mediaUsageSearch: "Search image, URL, or content…", mediaUsageFilter: "Usage type", mediaUsageAll: "All images", mediaUsageSharedOnly: "Shared", mediaUsageVerifiedOnly: "Verified ID", mediaUsageLegacyOnly: "URL only", mediaUsageCoverOnly: "Covers", mediaUsageBodyOnly: "Inline content", mediaUsageFiltered: "Images shown", mediaUsageClear: "Clear search and filter", mediaUsageExport: "Export full usage ledger CSV", mediaUsageExportFiltered: "Export filtered results CSV", mediaUsageExported: "Image usage ledger exported.", mediaUsagePlacements: "Total placements", mediaUsageByLocale: "By language", mediaUsageCovers: "Covers", mediaUsageIntro: "Image references across all three languages in currently loaded records; unattached assets are not included.", mediaUsageCount: "Images in use", mediaUsageDocuments: "Records referencing this image", mediaUsageOccurrences: "Placements", mediaUsageCover: "Cover", mediaUsageBody: "In body", mediaUsageShared: "Shared image", mediaUsageSingle: "Single use", mediaUsageEmpty: "No images are referenced by the loaded content in any language.", mediaUsageOpen: "Open content", mediaUsageOpenPlacement: "Open image placement", mediaUsageScope: "Scope: currently loaded results only", mediaUsageVerified: "Linked by verified asset ID", mediaUsageLegacy: "Matched by image URL only", qualityTitle: "Editorial quality", qualitySubtitle: "Loaded content only; duplicate titles and slugs are advisory findings", qualityAll: "All", qualityBlocked: "Blockers", qualityWarnings: "Warnings only", qualitySearch: "Search quality queue…", qualityExport: "Export CSV", qualityEmpty: "No items need improvement.", qualityOpen: "Open editor", bulkSelect: "Select item", bulkSelectVisible: "Select visible results", bulkSelected: "Selected", bulkReview: "Submit for review", bulkPublish: "Publish", bulkWithdraw: "Withdraw review", bulkArchive: "Archive", bulkClear: "Clear selection", bulkConfirm: "Run “{action}” on {count} items?", bulkResult: "Completed: {done} · Skipped after recheck: {skipped} · Failed: {failed}", bulkSkippedStale: "Records changed or new blockers appeared", bulkPreviewTitle: "Bulk action preflight", bulkEligible: "Eligible", bulkSkipped: "Will be skipped", bulkReasonStatus: "The current workflow status does not allow this action", bulkReasonBlocker: "Quality blockers must be fixed first", bulkReasonAudit: "Quality report is unavailable", bulkExecute: "Run action on eligible items only", bulkPreviewHint: "Review each item and its skip reason before confirming.", bulkSelectEligible: "Select eligible only", bulkSelectSkipped: "Select skipped only", bulkExportPlan: "Export preflight CSV", qualityAttention: "Need attention", qualityAverage: "Average quality", qualityGaps: "Translation gaps", qualityBlockers: "Blockers", qualityWarningsCount: "Warnings", qualityScore: "Complete", qualityIssues: "Findings", qualityReady: "Content is ready", qualityNeedsWork: "Needs improvement", qualityMissingTitle: "Title is required", qualityMissingSummary: "Summary is required", qualityMissingBody: "Body is required", qualityMissingSeoTitle: "SEO title is missing", qualityMissingSeoDescription: "SEO description is missing", qualityTitleTooLong: "Title is longer than recommended", qualitySummaryTooShort: "Summary needs more context", qualityBodyTooShort: "Body needs more detail", qualityCoverAlt: "Cover image needs alternative text", qualityInlineImageAlt: "An inline image is missing valid alternative text", qualityInlineImageUrlInvalid: "An inline image uses an unsafe or invalid URL", qualityInlineLinkUrlInvalid: "A content link uses an unsafe or invalid URL", qualityTags: "Add tags for classification", qualityNoQueue: "No issues in the loaded items.", qualityAuditExport: "Export audit JSON", qualityDuplicateTitles: "Duplicate title groups", qualityDuplicateSlugs: "Duplicate slug groups", qualityReadiness: "Readiness rate", qualityDuplicatesOnly: "Duplicate titles or slugs", qualityMoreFindings: "more findings",
    importPreview: "Import preview", importSelectReady: "Select ready records", importSelectNone: "Clear selection", importReady: "Ready", importInvalid: "Invalid", importConflicts: "Conflicts", importTotal: "Total records", importApply: "Import selected", importCancel: "Cancel preview", importIssues: "Issues", importSelect: "Select record", importEmpty: "Select at least one valid record.", compare: "Compare", compareWith: "Compare with version", changes: "Changes", noChanges: "No changes between these versions.", added: "Added", removed: "Removed", changed: "Changed"
  },
  ru: {
    title: "Управление контентом", subtitle: "Подключено к CMS API — без демонстрационных данных",
    search: "Поиск контента…", all: "Все", clearFilters: "Сбросить фильтры", resultsCount: "результатов", create: "Новый черновик", reload: "Обновить",
    type: "Тип", status: "Статус", locale: "Язык", list: "Контент", edit: "Редактирование",
    noSelection: "Выберите материал из списка.", noItems: "Ничего не найдено.", loading: "Загрузка…",
    titleField: "Заголовок", summary: "Описание", body: "Текст", seoTitle: "SEO-заголовок", seoDescription: "SEO-описание", tags: "Теги", tagsHint: "Разделяйте теги запятыми или новыми строками (до 30 тегов).", slugField: "Короткий адрес", slugHint: "Используйте строчные латинские буквы, цифры и дефисы; адрес должен быть уникальным для типа контента.", coverAlt: "Альтернативный текст обложки", coverAltHint: "Кратко опишите изображение для программ чтения с экрана.", inlineImageHint: "Загрузите изображение здесь: оно вставится в позицию курсора с проверенным ID.", inlineImageUpload: "Вставить изображение в текст", inlineImagesLabel: "Изображения в этом материале", inlineImageRemove: "Удалить ссылку", inlineImageAlt: "Альтернативный текст изображения", inlineImageDragHint: "Перетащите изображение, чтобы изменить его положение.", bodyFormatHeading: "Заголовок", bodyFormatSubheading: "Подзаголовок", bodyFormatBold: "Жирный", bodyFormatItalic: "Курсив", bodyFormatLink: "Ссылка", bodyFormatBullet: "Маркированный список", bodyFormatNumber: "Нумерованный список", bodyFormatQuote: "Цитата", bodyFormatParagraph: "Обычный абзац", bodyFormatCode: "Блок кода", bodyFormatDivider: "Разделитель", bodyShortcutHint: "Сочетания: Ctrl/⌘ + B жирный, I курсив, K ссылка.", inlineImageMoveUp: "Переместить вверх", inlineImageMoveDown: "Переместить вниз", inlinePreviewLabel: "Предпросмотр изображения в тексте", inlineImageUploading: "Загрузка изображения…", inlineImageUploaded: "Изображение вставлено; сохраните черновик.", coverUsageNotice: "Это изображение связано с {count} записями в загруженных данных и выбранной записи. Это не полный обзор всего сайта.", coverImage: "Изображение обложки", uploadCover: "Загрузить обложку", copyCoverUrl: "Копировать ссылку", coverUrlCopied: "Ссылка на обложку скопирована.", copyAssetId: "Копировать ID ресурса", copySeoPreview: "Копировать данные поиска", seoPreviewCopied: "Заголовок, описание и адрес скопированы.", assetIdCopied: "ID ресурса скопирован.", clipboardFailed: "Буфер обмена недоступен в этом браузере.", uploadingCover: "Загрузка и проверка изображения…", coverUploaded: "Изображение загружено и проверено. Сохраните черновик.", coverUploadFailed: "Не удалось загрузить изображение. Проверьте настройки Cloudinary.", bodyLimit: "Текст не может превышать 20 000 символов. Сократите текст или количество изображений.", discard: "Отменить изменения", invalidSlug: "Используйте строчные латинские буквы, цифры и одиночные дефисы.", invalidTagsCount: "Не более 30 тегов.", invalidTag: "Длина каждого тега — не более 40 символов.", duplicateTags: "Теги не должны повторяться с учётом регистра.", invalidCoverAlt: "Альтернативный текст обязателен и не должен превышать 300 символов.",
    save: "Сохранить на сервере", review: "Отправить на проверку", withdraw: "Вернуть в черновики",
    publish: "Опубликовать", confirmPublish: "Материал станет опубликованным и видимым посетителям. Продолжить?", archive: "В архив", restore: "Восстановить", restoreVersion: "Восстановить версию", confirmRestoreVersion: "Восстановление этой версии заменит текущее содержимое черновика. Продолжить?",
    versions: "История версий", audit: "Журнал действий", noHistory: "История недоступна.", auditCreated: "Создан черновик", auditUpdated: "Контент обновлён", auditSubmitted: "Отправлено на проверку", auditPublished: "Контент опубликован", auditArchived: "Контент архивирован", auditRestored: "Контент восстановлен", auditVersion: "Версия", auditActor: "Автор действия", auditInitial: "Начало", auditUnknownActor: "Неизвестный пользователь", auditUnknownAction: "Неизвестное действие", auditSource: "Источник", auditBulkImport: "Массовый импорт", auditImportedAt: "Импортировано",
    draft: "Черновик", reviewStatus: "Проверка", published: "Опубликовано", archived: "Архив",
    saved: "Сохранено на сервере.", created: "Черновик создан на сервере.",
    exported: "Контент экспортирован.", import: "Импорт черновиков", importDone: "Импорт завершён.",
    working: "Выполняется…", failed: "Не удалось выполнить запрос.", dirty: "Есть несохранённые изменения", confirmDiscard: "Есть несохранённые изменения. Отменить их и продолжить?",
    export: "Экспорт JSON", exportLimit: "Один файл может содержать не более 50 записей. Используйте поиск или фильтры, чтобы сократить список.", version: "Версия", updated: "Обновлено", selected: "Выбрано",
    confirmArchive: "Переместить материал в архив?", confirmSubmitReview: "Отправить материал на проверку? Для дальнейшего редактирования его нужно будет вернуть в черновик.", confirmWithdraw: "Вернуть материал с проверки в черновик?", confirmRestoreArchived: "Восстановить этот материал из архива в черновики?", error: "Ошибка сервера",
    mediaUsageTitle: "Карта использования изображений", mediaUsageSearch: "Поиск изображения, URL или материала…", mediaUsageFilter: "Тип использования", mediaUsageAll: "Все изображения", mediaUsageSharedOnly: "Общие", mediaUsageVerifiedOnly: "Проверенный ID", mediaUsageLegacyOnly: "Только URL", mediaUsageCoverOnly: "Обложки", mediaUsageBodyOnly: "В содержимом", mediaUsageFiltered: "Показано изображений", mediaUsageClear: "Очистить поиск и фильтр", mediaUsageExport: "Экспорт полного журнала CSV", mediaUsageExportFiltered: "Экспорт результатов фильтра CSV", mediaUsageExported: "Журнал использования изображений экспортирован.", mediaUsagePlacements: "Всего мест", mediaUsageByLocale: "По языкам", mediaUsageCovers: "Обложки", mediaUsageIntro: "Ссылки на изображения во всех трёх языках загруженных записей; неиспользуемые файлы не учитываются.", mediaUsageCount: "Используемые изображения", mediaUsageDocuments: "Записи, ссылающиеся на изображение", mediaUsageOccurrences: "Места использования", mediaUsageCover: "Обложка", mediaUsageBody: "В тексте", mediaUsageShared: "Общее изображение", mediaUsageSingle: "Одно использование", mediaUsageEmpty: "В загруженном контенте нет ссылок на изображения ни на одном языке.", mediaUsageOpen: "Открыть материал", mediaUsageOpenPlacement: "Открыть место изображения", mediaUsageScope: "Область: только загруженные результаты", mediaUsageVerified: "Связано по проверенному ID", mediaUsageLegacy: "Совпадение только по URL", qualityTitle: "Качество контента", qualitySubtitle: "Только загруженные материалы; повторы заголовков и адресов — рекомендации", qualityAll: "Все", qualityBlocked: "Блокеры", qualityWarnings: "Только замечания", qualitySearch: "Поиск в очереди качества…", qualityExport: "Экспорт CSV", qualityEmpty: "Нет материалов, требующих улучшения.", qualityOpen: "Открыть редактор", bulkSelect: "Выбрать запись", bulkSelectVisible: "Выбрать видимые", bulkSelected: "Выбрано", bulkReview: "Отправить на проверку", bulkPublish: "Опубликовать", bulkWithdraw: "Снять с проверки", bulkArchive: "Архивировать", bulkClear: "Сбросить выбор", bulkConfirm: "Выполнить «{action}» для записей: {count}?", bulkResult: "Готово: {done} · Пропущено после проверки: {skipped} · Ошибок: {failed}", bulkSkippedStale: "Записи изменились или появились новые блокеры", bulkPreviewTitle: "Проверка массовой операции", bulkEligible: "Можно выполнить", bulkSkipped: "Будет пропущено", bulkReasonStatus: "Текущий статус не допускает это действие", bulkReasonBlocker: "Сначала устраните блокирующие проблемы качества", bulkReasonAudit: "Отчёт о качестве недоступен", bulkExecute: "Выполнить только для подходящих записей", bulkPreviewHint: "Проверьте записи и причины пропуска перед подтверждением.", bulkSelectEligible: "Выбрать подходящие", bulkSelectSkipped: "Выбрать пропускаемые", bulkExportPlan: "Экспорт плана CSV", qualityAttention: "Требуют внимания", qualityAverage: "Среднее качество", qualityGaps: "Неполные переводы", qualityBlockers: "Блокеры", qualityWarningsCount: "Замечания", qualityScore: "Заполнение", qualityIssues: "Замечания", qualityReady: "Контент готов", qualityNeedsWork: "Требуются улучшения", qualityMissingTitle: "Требуется заголовок", qualityMissingSummary: "Требуется описание", qualityMissingBody: "Требуется основной текст", qualityMissingSeoTitle: "Нет SEO-заголовка", qualityMissingSeoDescription: "Нет SEO-описания", qualityTitleTooLong: "Заголовок длиннее рекомендуемого", qualitySummaryTooShort: "Добавьте контекст в описание", qualityBodyTooShort: "Добавьте подробности в текст", qualityCoverAlt: "Для обложки нужен альтернативный текст", qualityInlineImageAlt: "У встроенного изображения отсутствует корректный alt-текст", qualityInlineImageUrlInvalid: "У встроенного изображения небезопасный или неверный URL", qualityInlineLinkUrlInvalid: "В тексте используется небезопасная или неверная ссылка", qualityTags: "Добавьте теги для классификации", qualityNoQueue: "В загруженных материалах нет замечаний.", qualityAuditExport: "Экспорт JSON-аудита", qualityDuplicateTitles: "Группы повторяющихся заголовков", qualityDuplicateSlugs: "Группы повторяющихся адресов", qualityReadiness: "Готовность", qualityDuplicatesOnly: "Повторяющиеся заголовки или адреса", qualityMoreFindings: "ещё замечаний",
    importPreview: "Предпросмотр импорта", importSelectReady: "Выбрать готовые записи", importSelectNone: "Снять выделение", importReady: "Готово", importInvalid: "Ошибки", importConflicts: "Конфликты", importTotal: "Всего записей", importApply: "Импортировать выбранное", importCancel: "Отменить предпросмотр", importIssues: "Замечания", importSelect: "Выбрать запись", importEmpty: "Выберите хотя бы одну корректную запись.", compare: "Сравнить", compareWith: "Сравнить с версией", changes: "Изменения", noChanges: "Между версиями нет изменений.", added: "Добавлено", removed: "Удалено", changed: "Изменено"
  }
} as const;

const auditActionLabels: Record<CmsLocale, Record<string, string>> = {
  ar: { created: words.ar.auditCreated, updated: words.ar.auditUpdated, submitted_for_review: words.ar.auditSubmitted, published: words.ar.auditPublished, archived: words.ar.auditArchived, restored: words.ar.auditRestored },
  en: { created: words.en.auditCreated, updated: words.en.auditUpdated, submitted_for_review: words.en.auditSubmitted, published: words.en.auditPublished, archived: words.en.auditArchived, restored: words.en.auditRestored },
  ru: { created: words.ru.auditCreated, updated: words.ru.auditUpdated, submitted_for_review: words.ru.auditSubmitted, published: words.ru.auditPublished, archived: words.ru.auditArchived, restored: words.ru.auditRestored }
};

function formatAuditDate(value: string | undefined, locale: CmsLocale) {
  if (!value) return "—";
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(timestamp);
}

const importIssueMessages: Record<CmsLocale, Record<string, string>> = {
  ar: {
    invalid_record: "بنية السجل غير صالحة.", unknown_field: "يحتوي السجل على حقل غير مدعوم.",
    required: "حقل مطلوب مفقود أو فارغ.", too_long: "تجاوزت القيمة الحد الأقصى للطول.",
    invalid_seo_title: "عنوان SEO غير صالح.", invalid_seo_description: "وصف SEO غير صالح.",
    missing_translation: "الترجمة المطلوبة مفقودة.", unsupported_locale: "لغة غير مدعومة.",
    invalid_type: "نوع المحتوى غير صالح.", invalid_slug: "الرابط المختصر غير صالح.",
    invalid_status: "حالة النشر غير صالحة.", invalid_version: "رقم الإصدار غير صالح.",
    invalid_date: "التاريخ غير صالح.", invalid_asset: "بيانات الصورة غير صالحة.",
    invalid_asset_url: "رابط الصورة غير آمن أو غير صالح.", missing_alt: "النص البديل للصورة مطلوب.",
    invalid_dimension: "أبعاد الصورة غير صالحة.", invalid_mime_type: "صيغة الصورة غير مدعومة.",
    publish_date_required: "تاريخ النشر مطلوب.", publisher_required: "بيانات الناشر مطلوبة.",
    invalid_tags: "قائمة الوسوم غير صالحة.", duplicate_tags: "توجد وسوم مكررة.",
    duplicate_id: "يوجد محتوى آخر بالمعرّف نفسه.", duplicate_slug: "يوجد محتوى آخر من النوع نفسه بالرابط نفسه.",
    fallback: "تعذر التحقق من بيانات هذا السجل."
  },
  en: {
    invalid_record: "The record structure is invalid.", unknown_field: "The record contains an unsupported field.",
    required: "A required field is missing or empty.", too_long: "The value exceeds the allowed length.",
    invalid_seo_title: "The SEO title is invalid.", invalid_seo_description: "The SEO description is invalid.",
    missing_translation: "A required translation is missing.", unsupported_locale: "The language is not supported.",
    invalid_type: "The content type is invalid.", invalid_slug: "The URL slug is invalid.",
    invalid_status: "The publishing status is invalid.", invalid_version: "The version number is invalid.",
    invalid_date: "The date is invalid.", invalid_asset: "The image metadata is invalid.",
    invalid_asset_url: "The image URL is unsafe or invalid.", missing_alt: "Image alternative text is required.",
    invalid_dimension: "The image dimensions are invalid.", invalid_mime_type: "The image format is not supported.",
    publish_date_required: "A publication date is required.", publisher_required: "Publisher information is required.",
    invalid_tags: "The tag list is invalid.", duplicate_tags: "Duplicate tags were found.",
    duplicate_id: "Another item already uses this ID.", duplicate_slug: "Another item of this type already uses this slug.",
    fallback: "This record did not pass content validation."
  },
  ru: {
    invalid_record: "Структура записи некорректна.", unknown_field: "Запись содержит неподдерживаемое поле.",
    required: "Обязательное поле отсутствует или пусто.", too_long: "Значение превышает допустимую длину.",
    invalid_seo_title: "SEO-заголовок некорректен.", invalid_seo_description: "SEO-описание некорректно.",
    missing_translation: "Отсутствует обязательный перевод.", unsupported_locale: "Язык не поддерживается.",
    invalid_type: "Тип контента некорректен.", invalid_slug: "Короткий адрес некорректен.",
    invalid_status: "Статус публикации некорректен.", invalid_version: "Номер версии некорректен.",
    invalid_date: "Дата некорректна.", invalid_asset: "Метаданные изображения некорректны.",
    invalid_asset_url: "URL изображения небезопасен или некорректен.", missing_alt: "Требуется альтернативный текст изображения.",
    invalid_dimension: "Размеры изображения некорректны.", invalid_mime_type: "Формат изображения не поддерживается.",
    publish_date_required: "Требуется дата публикации.", publisher_required: "Требуются сведения об авторе публикации.",
    invalid_tags: "Список тегов некорректен.", duplicate_tags: "Обнаружены повторяющиеся теги.",
    duplicate_id: "Материал с таким идентификатором уже существует.", duplicate_slug: "Материал этого типа с таким адресом уже существует.",
    fallback: "Запись не прошла проверку контента."
  }
};

function formatImportIssue(issue: CmsImportPreview["rows"][number]["issues"][number], locale: CmsLocale) {
  const message = importIssueMessages[locale][issue.code] ?? importIssueMessages[locale].fallback;
  return issue.path ? issue.path + ": " + message : message;
}

function documentTitle(document: CmsContentDocument, locale: CmsLocale) {
  return document.translations[locale]?.title || document.translations.en?.title ||
    document.translations.ar?.title || document.translations.ru?.title || document.slug;
}

function isTranslationComplete(value: Partial<CmsTranslation> | undefined) {
  return Boolean(value?.title?.trim() && value?.summary?.trim() && value?.body?.trim());
}

function parseTags(value: string) {
  return value.split(/[,\r\n]/u).map((tag) => tag.trim()).filter(Boolean);
}

function validateMetadataDraft(
  slug: string | null,
  tags: string | null,
  coverAlt: string | null,
  hasCoverImage: boolean,
  labels: { invalidSlug: string; invalidTagsCount: string; invalidTag: string; duplicateTags: string; invalidCoverAlt: string }
) {
  const issues: string[] = [];
  if (slug !== null && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug) || slug.length > 120)) issues.push(labels.invalidSlug);
  if (tags !== null) {
    const parsed = parseTags(tags);
    if (parsed.length > 30) issues.push(labels.invalidTagsCount);
    if (parsed.some((tag) => tag.length > 40)) issues.push(labels.invalidTag);
    if (new Set(parsed.map((tag) => tag.toLowerCase())).size !== parsed.length) issues.push(labels.duplicateTags);
  }
  if (hasCoverImage && coverAlt !== null && (!coverAlt.trim() || coverAlt.trim().length > 300)) issues.push(labels.invalidCoverAlt);
  return issues;
}

/**
 * Production-capable CMS UI. It is rendered only when an explicit remote data
 * source is supplied; this component has no preview-data or localStorage fallback.
 */
export function CmsRemoteAdminWorkbench({
  locale,
  dataSource,
  csrfToken = "",
  onOpenMediaLibrary,
  onMediaUsageChange
}: {
  locale: CmsLocale;
  dataSource: CmsWorkbenchDataSource;
  csrfToken?: string;
  onOpenMediaLibrary?: () => void;
  onMediaUsageChange?: (usage: Array<{ assetId?: string; url: string; documentCount: number; placementCount: number; altMissingCount: number; altPresentCount: number; matchType: "verified-id" | "url-only" }>) => void;
}) {
  const t = words[locale];
  const session = useMemo(() => new CmsWorkbenchSession({ dataSource }), [dataSource]);
  const mediaClient = useMemo(() => new MediaUploadApiClient({ getCsrfToken: async () => csrfToken }), [csrfToken]);
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [localeFilter, setLocaleFilter] = useState<CmsLocale | "all">("all");
  const [documentSort, setDocumentSort] = useState<"updated-desc" | "updated-asc" | "title" | "version">("updated-desc");
  const [newDraftType, setNewDraftType] = useState<CmsContentType>("achievement");
  const [activeLocale, setActiveLocale] = useState<CmsLocale>(locale);
  const [qualityFocusField, setQualityFocusField] = useState<string | null>(null);
  const qualityFocusGeneration = useRef(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [form, setForm] = useState<Partial<Record<Field, string>>>({});
  const [tagsDraft, setTagsDraft] = useState<string | null>(null);
  const [coverAltDraft, setCoverAltDraft] = useState<string | null>(null);
  const [slugDraft, setSlugDraft] = useState<string | null>(null);
  const [coverImageDraft, setCoverImageDraft] = useState<CmsAsset | null>(null);
  const recoveryFileInputRef = useRef<HTMLInputElement>(null);
  const preserveRecoveryOnLocaleChange = useRef(false);
  const preserveDraftOnVersionChange = useRef(false);
  const preserveMetadataOnVersionChange = useRef(false);
  const [pendingLocalRecovery, setPendingLocalRecovery] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInlineImage, setUploadingInlineImage] = useState(false);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const draggedInlineImageRef = useRef<number | null>(null);
  const [notice, setNotice] = useState("");
  const [bulkRunReport, setBulkRunReport] = useState<CmsBulkRunReport | null>(null);
  const [bulkReportOutcomeFilter, setBulkReportOutcomeFilter] = useState<"all" | "completed" | "skipped" | "failed">("all");
  const [bulkReportQuery, setBulkReportQuery] = useState("");
  const [remoteSnapshot, setRemoteSnapshot] = useState<{ document: CmsContentDocument; checkedAt: string } | null>(null);
  const [checkingRemote, setCheckingRemote] = useState(false);
  const [remoteMergeChoices, setRemoteMergeChoices] = useState<Partial<Record<Field | "slug" | "tags" | "coverImage", "local" | "server">>>({});
  const [remoteAllLocalesOpen, setRemoteAllLocalesOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [qualityFilter, setQualityFilter] = useState<"all" | "blocked" | "warnings" | "duplicates">("all");
  const [qualityLocaleFilter, setQualityLocaleFilter] = useState<CmsLocale | "all">("all");
  const [qualityIssueFilter, setQualityIssueFilter] = useState<string | null>(null);
  const [qualitySort, setQualitySort] = useState<"priority" | "score" | "updated" | "warnings">("priority");
  const [qualityTypeFilter, setQualityTypeFilter] = useState<string>("all");
  const [qualityStatusFilter, setQualityStatusFilter] = useState<string>("all");
  const [selectedQualityIds, setSelectedQualityIds] = useState<string[]>([]);
  const [bulkActionPreview, setBulkActionPreview] = useState<"review" | "publish" | "withdraw" | "archive" | null>(null);
  const [translationCompareOpen, setTranslationCompareOpen] = useState(false);
  const [translationGapLocale, setTranslationGapLocale] = useState<CmsLocale | "all">("all");
  const [translationGapKind, setTranslationGapKind] = useState<"all" | "required" | "seo">("all");
  const [translationGapQuery, setTranslationGapQuery] = useState("");
  const [translationGapStatusFilter, setTranslationGapStatusFilter] = useState("all");
  const [translationGapSort, setTranslationGapSort] = useState("priority");
  const [translationGapFieldFilter, setTranslationGapFieldFilter] = useState<Field | "all">("all");
  const [translationGapTypeFilter, setTranslationGapTypeFilter] = useState<CmsContentType | "all">("all");
  const [qualityQuery, setQualityQuery] = useState("");
  const [qualityExpandedDocuments, setQualityExpandedDocuments] = useState<string[]>([]);
  const [translationWorkloadLimit, setTranslationWorkloadLimit] = useState(20);
  const [translationGapLimit, setTranslationGapLimit] = useState(60);
  const [qualityQueueLimit, setQualityQueueLimit] = useState(30);
  const [mediaUsageQuery, setMediaUsageQuery] = useState("");
  const [mediaUsageFilter, setMediaUsageFilter] = useState<"all" | "shared" | "verified" | "legacy" | "cover" | "body">("all");
  const mediaUsageSyncRequested = useRef(false);
  const previousMediaSyncAction = useRef<string | null>(null);
  const [importPreview, setImportPreview] = useState<CmsImportPreview | null>(null);
  const [importSelection, setImportSelection] = useState<number[]>([]);
  const [compareVersion, setCompareVersion] = useState<number | null>(null);
  const [restoreVersionCandidate, setRestoreVersionCandidate] = useState<number | null>(null);
  const [versionDiffKind, setVersionDiffKind] = useState<"all" | "added" | "changed" | "removed">("all");
  const [versionDiffLocale, setVersionDiffLocale] = useState<CmsLocale | "all">("all");
  const [versionDiffQuery, setVersionDiffQuery] = useState("");
  const [activityQuery, setActivityQuery] = useState("");
  const [activityLimit, setActivityLimit] = useState(40);
  const [auditLogQuery, setAuditLogQuery] = useState("");
  const [auditLogLimit, setAuditLogLimit] = useState(50);
  const [auditActionFilter, setAuditActionFilter] = useState("all");
  const [activityOutcomeFilter, setActivityOutcomeFilter] = useState<"all" | "activity" | "completed" | "skipped" | "failed">("all");
  const normalizedQuery = query.trim().normalize("NFKC").slice(0, 120);
  const normalizedQualityQuery = qualityQuery.trim().normalize("NFKC");
  const filters = useMemo(() => ({
    ...(status !== "all" ? { status } : {}),
    ...(type !== "all" ? { type } : {}),
    ...(localeFilter !== "all" ? { locale: localeFilter } : {}),
    ...(normalizedQuery ? { search: normalizedQuery } : {})
  }), [status, type, localeFilter, normalizedQuery]);

  useEffect(() => {
    session.load(filters).catch((error) => setNotice(error instanceof Error ? error.message : t.failed));
  }, [session, filters, t.failed]);

  const documents = snapshot.items as unknown as CmsContentDocument[];
  const sortedDocuments = useMemo(() => [...documents].sort((a, b) => {
    if (documentSort === "title") return documentTitle(a, locale).localeCompare(documentTitle(b, locale), locale) || a.id.localeCompare(b.id);
    if (documentSort === "version") return b.version - a.version || documentTitle(a, locale).localeCompare(documentTitle(b, locale), locale);
    const aTime = Date.parse(a.updatedAt);
    const bTime = Date.parse(b.updatedAt);
    const delta = (Number.isFinite(aTime) ? aTime : 0) - (Number.isFinite(bTime) ? bTime : 0);
    return (documentSort === "updated-desc" ? -delta : delta) || a.id.localeCompare(b.id);
  }), [documents, documentSort, locale]);
  const hasActiveFilters = Boolean(normalizedQuery) || status !== "all" || type !== "all" || localeFilter !== "all";
  const selected = snapshot.detail?.document as CmsContentDocument | undefined;
  const selectedListIndex = selected ? sortedDocuments.findIndex((item) => item.id === selected.id) : -1;
  const selectedCompleteLocales = selected ? locales.filter((language) => {
    const translation = selected.translations[language];
    return Boolean(translation?.title?.trim() && translation?.summary?.trim() && translation?.body?.trim());
  }).length : 0;
  const previousListDocument = selectedListIndex > 0 ? sortedDocuments[selectedListIndex - 1] : undefined;
  const nextListDocument = selectedListIndex >= 0 ? sortedDocuments[selectedListIndex + 1] : undefined;
  const translation = selected?.translations[activeLocale];
  const activeTranslationDraft = selected ? { ...(translation ?? {}), ...form } : undefined;
  const coverImage = coverImageDraft ?? selected?.coverImage;
  const previewBody = form.body ?? translation?.body ?? "";
  const inlineImages = useMemo(() => parseCmsBodyImages(previewBody), [previewBody]);
  const previewWordCount = previewBody.trim() ? previewBody.trim().split(/\s+/u).filter(Boolean).length : 0;
  const previewReadingMinutes = Math.max(1, Math.ceil(previewWordCount / 200));
  const dirty = Object.keys(form).length > 0 || tagsDraft !== null || coverAltDraft !== null || slugDraft !== null || coverImageDraft !== null;
  const localRecoveryKey = selected ? "qamariya:cms-draft-recovery:" + selected.id : null;
  useEffect(() => {
    setPendingLocalRecovery(null);
    if (!selected || selected.status !== "draft" || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem("qamariya:cms-draft-recovery:" + selected.id);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const savedAt = typeof parsed.exportedAt === "string" ? Date.parse(parsed.exportedAt) : NaN;
      if (parsed.format !== "qamariya-cms-draft-recovery" || parsed.schemaVersion !== 1 ||
          parsed.documentId !== selected.id || !Number.isSafeInteger(parsed.baseVersion) ||
          !Number.isFinite(savedAt) || Date.now() - savedAt > 7 * 86400000 || Date.now() < savedAt - 60000) {
        window.localStorage.removeItem("qamariya:cms-draft-recovery:" + selected.id);
        return;
      }
      setPendingLocalRecovery(raw);
    } catch {
      try { window.localStorage.removeItem("qamariya:cms-draft-recovery:" + selected.id); } catch { /* storage may be unavailable */ }
    }
  }, [snapshot.selectedId, selected?.id, selected?.version, selected?.status]);
  useEffect(() => {
    if (!selected || selected.status !== "draft" || !dirty || !localRecoveryKey) return;
    const timer = window.setTimeout(() => {
      try {
        const payload = {
          format: "qamariya-cms-draft-recovery",
          schemaVersion: 1,
          documentId: selected.id,
          baseVersion: selected.version,
          locale: activeLocale,
          exportedAt: new Date().toISOString(),
          form,
          slug: slugDraft,
          tags: tagsDraft,
          coverAlt: coverAltDraft,
          coverImage: coverImageDraft
        };
        window.localStorage.setItem(localRecoveryKey, JSON.stringify(payload));
      } catch {
        setNotice(recoveryLabels[locale].recoveryInvalid);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [selected?.id, selected?.version, selected?.status, activeLocale, dirty, form, slugDraft, tagsDraft, coverAltDraft, coverImageDraft, localRecoveryKey, locale]);
  useEffect(() => {
    if (!dirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);
  const metadataIssues = selected ? validateMetadataDraft(slugDraft, tagsDraft, coverAltDraft, Boolean(coverImage), t) : [];
  const qualityQueue = useMemo(() => buildCmsContentQualityQueue(documents, locale), [documents, locale]);
  const qualitySummary = useMemo(() => summarizeCmsContentQualityQueue(qualityQueue), [qualityQueue]);
  const qualityAudit = useMemo(() => buildCmsContentQualityReport(documents, locale), [documents, locale]);
  const mediaUsage = useMemo(() => {
    const scope = selected ? [...documents.filter((document) => document.id !== selected.id), selected] : documents;
    return buildCmsMediaUsage(scope, "all");
  }, [documents, selected]);
  const mediaUsageSummary = useMemo(() => {
    const counts = { ar: 0, en: 0, ru: 0, covers: 0 };
    for (const asset of mediaUsage) for (const document of asset.documents) for (const usage of document.usages) {
      if (usage.position === "cover") counts.covers += 1;
      else if (usage.locale === "ar" || usage.locale === "en" || usage.locale === "ru") counts[usage.locale] += 1;
    }
    return { placements: Object.values(counts).reduce((total, count) => total + count, 0), ...counts };
  }, [mediaUsage]);
  useEffect(() => {
    const mutationFinished = previousMediaSyncAction.current !== null && !snapshot.busyAction;
    previousMediaSyncAction.current = snapshot.busyAction ?? null;
    if (snapshot.status !== "ready" || snapshot.busyAction || !onMediaUsageChange || (mediaUsageSyncRequested.current && !mutationFinished)) return;
    mediaUsageSyncRequested.current = true;
    let active = true;
    session.listAll({}).then((result) => {
      if (!active) return;
      const completeLoadedUsage = buildCmsMediaUsage(result.items as CmsContentDocument[], "all");
      onMediaUsageChange(completeLoadedUsage.map((asset) => ({
        ...("assetId" in asset && asset.assetId ? { assetId: asset.assetId } : {}),
        url: asset.url,
        documentCount: asset.documents.length,
        placementCount: asset.usageCount,
        altMissingCount: asset.documents.reduce((count, document) => count + document.usages.filter((usage) => !usage.alt.trim()).length, 0),
        altPresentCount: asset.documents.reduce((count, document) => count + document.usages.filter((usage) => Boolean(usage.alt.trim())).length, 0),
        matchType: "assetId" in asset && asset.assetId ? "verified-id" : "url-only"
      })));
    }).catch(() => { if (active) onMediaUsageChange([]); });
    return () => { active = false; };
  }, [onMediaUsageChange, session, snapshot.status, snapshot.busyAction]);
  const normalizedMediaUsageQuery = mediaUsageQuery.trim().normalize("NFKC").toLocaleLowerCase();
  const visibleMediaUsage = useMemo(() => mediaUsage.filter((asset) => {
    if (mediaUsageFilter === "shared" && asset.documents.length < 2) return false;
    if (mediaUsageFilter === "verified" && asset.source !== "verified-linked") return false;
    if (mediaUsageFilter === "legacy" && asset.source !== "url-only") return false;
    if (mediaUsageFilter === "cover" && !asset.documents.some((document) => document.usages.some((usage) => usage.position === "cover"))) return false;
    if (mediaUsageFilter === "body" && !asset.documents.some((document) => document.usages.some((usage) => usage.position === "body"))) return false;
    if (!normalizedMediaUsageQuery) return true;
    const searchable = [asset.url, asset.assetId, asset.alt, asset.mimeType, ...asset.documents.flatMap((document) => [
      document.title, document.slug, document.id, document.type, document.status,
      ...document.usages.flatMap((usage) => [usage.locale ?? "", usage.position, usage.fieldPath])
    ])].filter(Boolean).join(" ").normalize("NFKC").toLocaleLowerCase();
    return searchable.includes(normalizedMediaUsageQuery);
  }), [mediaUsage, mediaUsageFilter, normalizedMediaUsageQuery]);
  const hasMediaUsageFilters = Boolean(normalizedMediaUsageQuery) || mediaUsageFilter !== "all";
  const selectedCoverUrl = selected?.coverImage?.url ? (() => {
    try {
      const url = new URL(selected.coverImage.url);
      url.hash = "";
      return url.href;
    } catch { return null; }
  })() : null;
  const selectedCoverUsage = selected?.coverImage ? mediaUsage.find((asset) =>
    selected.coverImage && "assetId" in selected.coverImage && selected.coverImage.assetId
      ? "assetId" in asset && asset.assetId === selected.coverImage.assetId
      : asset.url === selectedCoverUrl
  ) : undefined;
  const visibleBulkReportRows = useMemo(() => {
    if (!bulkRunReport) return [];
    const query = bulkReportQuery.trim().normalize("NFKC").toLocaleLowerCase();
    return bulkRunReport.rows.filter((row) => (bulkReportOutcomeFilter === "all" || row.outcome === bulkReportOutcomeFilter) && (!query || [row.title, row.slug, row.documentId, row.reason, row.statusBefore, row.statusAfter].join(" ").normalize("NFKC").toLocaleLowerCase().includes(query)));
  }, [bulkRunReport, bulkReportOutcomeFilter, bulkReportQuery]);
  const qualityAuditByDocument = useMemo(() => new Map(qualityAudit.items.map((item) => [item.documentId, item])), [qualityAudit]);
  const qualityFindingTotals = useMemo(() => qualityAudit.items.reduce((totals, item) => { for (const finding of item.issues) totals[finding.severity] += 1; return totals; }, { blocker: 0, warning: 0 }), [qualityAudit]);
  const bulkActionPlan = useMemo(() => {
    if (!bulkActionPreview) return null;
    const rows = qualityQueue.filter((item) => selectedQualityIds.includes(item.documentId)).map((item) => {
      const audit = qualityAuditByDocument.get(item.documentId);
      const issues = audit?.issues ?? [];
      const firstBlocker = issues.find((finding) => finding.severity === "blocker") ?? null;
      const statusEligible = bulkActionPreview === "review" ? item.status === "draft" : bulkActionPreview === "publish" ? item.status === "review" : bulkActionPreview === "withdraw" ? item.status === "review" : item.status !== "archived";
      const qualityEligible = bulkActionPreview === "review" || bulkActionPreview === "publish" ? item.blockerCount === 0 : true;
      const reasons: Array<"status" | "blocker" | "audit"> = [];
      if (!statusEligible) reasons.push("status");
      if (!qualityEligible) reasons.push("blocker");
      if (!audit) reasons.push("audit");
      return { item, issues, firstBlocker, statusEligible, qualityEligible, eligible: statusEligible && qualityEligible && Boolean(audit), reasons };
    });
    return { rows, eligible: rows.filter((row) => row.eligible), blocked: rows.filter((row) => !row.eligible) };
  }, [bulkActionPreview, qualityQueue, selectedQualityIds, qualityAuditByDocument]);
  useEffect(() => {
    if (snapshot.status !== "ready") return;
    const availableIds = new Set(qualityQueue.map((item) => item.documentId));
    const next = selectedQualityIds.filter((id) => availableIds.has(id));
    if (next.length !== selectedQualityIds.length) {
      setSelectedQualityIds(next);
      setBulkActionPreview(null);
    }
  }, [snapshot.status, qualityQueue, selectedQualityIds]);
  const visibleQualityQueue = useMemo(() => filterCmsContentQualityQueue(qualityQueue, { filter: qualityFilter, query: normalizedQualityQuery }).filter((item) => (qualityLocaleFilter === "all" || (qualityAuditByDocument.get(item.documentId)?.issues ?? []).some((finding) => finding.locale === qualityLocaleFilter)) && (!qualityIssueFilter || (qualityAuditByDocument.get(item.documentId)?.issues ?? []).some((finding) => finding.code === qualityIssueFilter)) && (qualityTypeFilter === "all" || item.type === qualityTypeFilter) && (qualityStatusFilter === "all" || item.status === qualityStatusFilter)).sort((a, b) => qualitySort === "score" ? a.averageScore - b.averageScore || b.blockerCount - a.blockerCount : qualitySort === "updated" ? b.updatedAt.localeCompare(a.updatedAt) : qualitySort === "warnings" ? b.warningCount - a.warningCount || b.blockerCount - a.blockerCount : b.blockerCount - a.blockerCount || b.warningCount - a.warningCount || a.averageScore - b.averageScore), [qualityQueue, qualityFilter, normalizedQualityQuery, qualityLocaleFilter, qualityIssueFilter, qualitySort, qualityTypeFilter, qualityStatusFilter, qualityAuditByDocument]);
  const displayedQualityQueue = useMemo(() => visibleQualityQueue.slice(0, qualityQueueLimit), [visibleQualityQueue, qualityQueueLimit]);
  const translationGapRows = useMemo(() => documents.flatMap((document) => locales.flatMap((language) => {
    const data: Partial<CmsTranslation> = document.translations?.[language] ?? {};
    const fields: Array<{ key: Field; kind: "required" | "seo" }> = [
      { key: "title", kind: "required" }, { key: "summary", kind: "required" }, { key: "body", kind: "required" },
      { key: "seoTitle", kind: "seo" }, { key: "seoDescription", kind: "seo" }
    ];
    return fields.filter((field) => !String(data[field.key] ?? "").trim()).map((field) => ({ documentId: document.id, slug: document.slug, title: documentTitle(document, locale), type: document.type, status: document.status, language, field: field.key, kind: field.kind }));
  })), [documents, locale]);
  const normalizedTranslationGapQuery = translationGapQuery.trim().normalize("NFKC").toLocaleLowerCase();
  const visibleTranslationGaps = useMemo(() => translationGapRows.filter((item) => (translationGapTypeFilter === "all" || item.type === translationGapTypeFilter) && (translationGapLocale === "all" || item.language === translationGapLocale) && (translationGapKind === "all" || item.kind === translationGapKind) && (translationGapStatusFilter === "all" || item.status === translationGapStatusFilter) && (translationGapFieldFilter === "all" || item.field === translationGapFieldFilter) && (!normalizedTranslationGapQuery || [item.title, item.slug, item.documentId, item.field].join(" ").normalize("NFKC").toLocaleLowerCase().includes(normalizedTranslationGapQuery))).sort((a, b) => translationGapSort === "document" ? a.title.localeCompare(b.title, locale) || a.language.localeCompare(b.language) : translationGapSort === "status" ? ["draft", "review", "published", "archived"].indexOf(a.status) - ["draft", "review", "published", "archived"].indexOf(b.status) || a.title.localeCompare(b.title, locale) : Number(b.kind === "required") - Number(a.kind === "required") || ["ar", "en", "ru"].indexOf(a.language) - ["ar", "en", "ru"].indexOf(b.language) || a.title.localeCompare(b.title, locale)), [translationGapRows, translationGapTypeFilter, translationGapLocale, translationGapKind, translationGapStatusFilter, translationGapFieldFilter, translationGapSort, normalizedTranslationGapQuery, locale]);
  const translationGapSummary = useMemo(() => ({ total: translationGapRows.length, required: translationGapRows.filter((item) => item.kind === "required").length, seo: translationGapRows.filter((item) => item.kind === "seo").length, ar: translationGapRows.filter((item) => item.language === "ar").length, en: translationGapRows.filter((item) => item.language === "en").length, ru: translationGapRows.filter((item) => item.language === "ru").length, documents: new Set(translationGapRows.map((item) => item.documentId)).size }), [translationGapRows]);
  const translationCoreCoverage = useMemo(() => Object.fromEntries(locales.map((language) => {
    const total = documents.length * 3;
    const missing = translationGapRows.filter((item) => item.language === language && item.kind === "required").length;
    const complete = Math.max(0, total - missing);
    return [language, { complete, total, percent: total ? Math.round(complete / total * 100) : 0 }];
  })) as Record<CmsLocale, { complete: number; total: number; percent: number }>, [documents, translationGapRows]);
  const translationWorkflowReadiness = useMemo(() => {
    const active = qualityQueue.filter((item) => item.status === "draft" || item.status === "review");
    const rows = active.map((item) => {
      const issues = qualityAuditByDocument.get(item.documentId)?.issues ?? [];
      const firstBlocker = issues.find((finding) => finding.severity === "blocker") ?? null;
      const localeReadiness = locales.map((language) => {
        const localized = issues.filter((finding) => finding.locale === language);
        return { language, blockerCount: localized.filter((finding) => finding.severity === "blocker").length, warningCount: localized.filter((finding) => finding.severity === "warning").length, firstBlocker: localized.find((finding) => finding.severity === "blocker") ?? null };
      });
      return { item, firstBlocker, localeReadiness, blockerCount: item.blockerCount, warningCount: item.warningCount, canReview: item.status === "draft" && item.blockerCount === 0, canPublish: item.status === "review" && item.blockerCount === 0 };
    }).sort((a, b) => Number(Boolean(b.blockerCount)) - Number(Boolean(a.blockerCount)) || ["review", "draft"].indexOf(a.item.status) - ["review", "draft"].indexOf(b.item.status) || b.blockerCount - a.blockerCount || b.warningCount - a.warningCount);
    return {
      rows,
      draftsReady: rows.filter((row) => row.canReview).length,
      draftsBlocked: rows.filter((row) => row.item.status === "draft" && row.blockerCount > 0).length,
      reviewsReady: rows.filter((row) => row.canPublish).length,
      reviewsBlocked: rows.filter((row) => row.item.status === "review" && row.blockerCount > 0).length
    };
  }, [qualityQueue, qualityAuditByDocument]);
  const translationWorkloadRows = useMemo(() => documents.map((document) => {
    const gaps = translationGapRows.filter((item) => item.documentId === document.id);
    const requiredGaps = gaps.filter((item) => item.kind === "required");
    const completeCoreFields = 9 - requiredGaps.length;
    return { document, gaps, requiredGaps: requiredGaps.length, seoGaps: gaps.length - requiredGaps.length, completeCoreFields, corePercent: Math.round(completeCoreFields / 9 * 100), firstGap: gaps[0] ?? null };
  }).filter((item) => item.gaps.length > 0), [documents, translationGapRows]);
  const visibleTranslationWorkload = useMemo(() => translationWorkloadRows
    .filter((item) => (translationGapTypeFilter === "all" || item.document.type === translationGapTypeFilter) && (translationGapStatusFilter === "all" || item.document.status === translationGapStatusFilter))
    .map((item) => {
      const localeGaps = translationGapLocale === "all" ? item.gaps : item.gaps.filter((gap) => gap.language === translationGapLocale);
      const gaps = localeGaps.filter((gap) => translationGapKind === "all" || gap.kind === translationGapKind);
      const requiredGaps = gaps.filter((gap) => gap.kind === "required").length;
      const seoGaps = gaps.filter((gap) => gap.kind === "seo").length;
      const coreMissing = localeGaps.filter((gap) => gap.kind === "required").length;
      const totalCoreFields = translationGapLocale === "all" ? 9 : 3;
      const completeCoreFields = Math.max(0, totalCoreFields - coreMissing);
      const localeCoverage = locales.map((language) => {
        const localeGaps = item.gaps.filter((gap) => gap.language === language && gap.kind === "required");
        return { language, missing: localeGaps.length, complete: 3 - localeGaps.length, percent: Math.round((3 - localeGaps.length) / 3 * 100), firstGap: localeGaps[0] ?? null };
      });
      return { ...item, gaps, requiredGaps, seoGaps, completeCoreFields, totalCoreFields, corePercent: Math.round(completeCoreFields / totalCoreFields * 100), firstGap: gaps[0] ?? null, localeCoverage };
    })
    .filter((item) => item.gaps.length > 0)
    .sort((a, b) => translationGapSort === "document"
      ? documentTitle(a.document, locale).localeCompare(documentTitle(b.document, locale), locale)
      : translationGapSort === "status"
        ? ["draft","review","published","archived"].indexOf(a.document.status) - ["draft","review","published","archived"].indexOf(b.document.status) || b.requiredGaps - a.requiredGaps
        : b.requiredGaps - a.requiredGaps || b.seoGaps - a.seoGaps || ["draft","review","published","archived"].indexOf(a.document.status) - ["draft","review","published","archived"].indexOf(b.document.status)), [translationWorkloadRows, translationGapTypeFilter, translationGapStatusFilter, translationGapSort, translationGapLocale, translationGapKind, locale]);
  const readyImportIndexes = importPreview?.rows.filter((row) => row.ready).map((row) => row.index) ?? [];
  const qualityDocument = selected && dirty ? {
    ...selected,
    ...(slugDraft !== null ? { slug: slugDraft } : {}),
    ...(tagsDraft !== null ? { tags: parseTags(tagsDraft) } : {}),
    ...(coverImageDraft ? { coverImage: { ...coverImageDraft, alt: coverAltDraft ?? coverImageDraft.alt } } : coverAltDraft !== null && selected.coverImage ? { coverImage: { ...selected.coverImage, alt: coverAltDraft } } : {}),
    translations: { ...selected.translations, [activeLocale]: { ...selected.translations[activeLocale], ...form } }
  } : selected;
  const qualityReport = qualityDocument ? evaluateCmsContentQuality(qualityDocument as unknown as Parameters<typeof evaluateCmsContentQuality>[0]) : null;
  useEffect(() => {
    if (!qualityFocusField) return;
    const generation = ++qualityFocusGeneration.current;
    const frame = window.requestAnimationFrame(() => {
      if (qualityFocusGeneration.current !== generation) return;
      const target = window.document.getElementById(qualityFocusField);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus({ preventScroll: true });
      setQualityFocusField(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [qualityFocusField, activeLocale, selected?.id]);
  const editorTargetByField: Record<Field | "coverImage.alt" | "coverImage" | "tags" | "slug", string> = {
    title: "qam-cms-title", summary: "qam-cms-summary", body: "qam-cms-body",
    seoTitle: "qam-cms-seoTitle", seoDescription: "qam-cms-seoDescription",
    "coverImage.alt": "qam-cms-cover-alt", coverImage: "qam-cms-cover-upload",
    tags: "qam-cms-tags", slug: "qam-cms-slug"
  };
  function openEditorTarget(documentId: string | undefined, language: CmsLocale | null, field: string) {
    const target = editorTargetByField[field as keyof typeof editorTargetByField];
    if (!target) return;
    navigateAway(() => {
      const focus = () => {
        if (language) setActiveLocale(language);
        setQualityFocusField(target);
      };
      if (!documentId || documentId === selected?.id) {
        focus();
        return;
      }
      void run(async () => {
        await session.select(documentId);
        focus();
      });
    });
  }
  function openQualityIssue(issue: { locale: CmsLocale | null; field: string }, documentId?: string) {
    openEditorTarget(documentId, issue.locale, issue.field);
  }
  function openTranslationGap(gap: { documentId: string; language: CmsLocale; field: Field }) {
    openEditorTarget(gap.documentId, gap.language, gap.field);
  }
  function openVersionChange(change: { path: string; locale?: CmsLocale | null }) {
    const segments = change.path.split(".");
    const field = segments.length >= 3 && segments[0] === "translations" ? segments[2] : segments[0];
    if (!Object.prototype.hasOwnProperty.call(editorTargetByField, field)) return false;
    const language = segments.length >= 3 && segments[0] === "translations"
      ? segments[1] as CmsLocale
      : change.locale ?? null;
    openEditorTarget(selected?.id, language, field);
    return true;
  }
  function openAuditDocument(documentId: string) {
    navigateAway(() => {
      if (documentId === selected?.id) return;
      void run(() => session.select(documentId));
    });
  }
  const compareEntry = snapshot.detail?.versions.find((entry) => {
    const value = entry as { version?: number; snapshot?: CmsContentDocument; document?: CmsContentDocument };
    return (value.version ?? value.snapshot?.version ?? value.document?.version) === compareVersion;
  }) as { snapshot?: CmsContentDocument; document?: CmsContentDocument } | undefined;
  const compareDocument = compareEntry?.snapshot ?? compareEntry?.document;
  const restoreEntry = snapshot.detail?.versions.find((entry) => {
    const value = entry as { version?: number; snapshot?: CmsContentDocument; document?: CmsContentDocument };
    return (value.version ?? value.snapshot?.version ?? value.document?.version) === restoreVersionCandidate;
  }) as { snapshot?: CmsContentDocument; document?: CmsContentDocument } | undefined;
  const restoreDocument = restoreEntry?.snapshot ?? restoreEntry?.document;
  const restoreChanges = selected && restoreDocument ? compareCmsVersions(restoreDocument, selected) : [];
  const restoreDiffCounts = restoreChanges.reduce((counts, change) => { counts[change.kind] += 1; return counts; }, { added: 0, changed: 0, removed: 0 });
  function exportRestorePreflight() {
    if (!selected || !restoreDocument || restoreVersionCandidate === null || !restoreChanges.length) return;
    const cell = (value: unknown) => {
      const raw = String(value ?? "");
      const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw;
      return '"' + safe.replace(/"/gu, '""') + '"';
    };
    const columns = ["document_id","current_version","restore_source_version","path","locale","field","change_kind","current_value","restored_value"];
    const rows = restoreChanges.map((change) => [selected.id, selected.version, restoreVersionCandidate, change.path, change.locale ?? "global", change.label, change.kind, change.before, change.after]);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(String.fromCharCode(13, 10)) + String.fromCharCode(13, 10);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-cms-restore-impact.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const versionChanges = selected && compareDocument ? compareCmsVersions(selected, compareDocument) : [];
  const versionDiffCounts = versionChanges.reduce((counts, change) => { counts[change.kind] += 1; return counts; }, { added: 0, changed: 0, removed: 0 });
  const visibleVersionChanges = versionChanges.filter((change) =>
    (versionDiffKind === "all" || change.kind === versionDiffKind) &&
    (versionDiffLocale === "all" || change.locale === versionDiffLocale) &&
    (!versionDiffQuery.trim() || [change.label, change.path, change.before, change.after, change.locale ?? "global"].some((value) => String(value).toLocaleLowerCase().includes(versionDiffQuery.trim().toLocaleLowerCase())))
  );

  const isBusy = busy || uploadingCover || uploadingInlineImage || Boolean(snapshot.busyAction) || snapshot.status === "loading";

  useEffect(() => {
    if (preserveRecoveryOnLocaleChange.current) {
      preserveRecoveryOnLocaleChange.current = false;
      return;
    }
    if (preserveDraftOnVersionChange.current) {
      preserveDraftOnVersionChange.current = false;
      return;
    }
    setForm({});
    setNotice("");
    setCompareVersion(null);
    setRestoreVersionCandidate(null);
    setVersionDiffKind("all");
    setVersionDiffLocale("all");
    setVersionDiffQuery("");
    setAuditLogQuery("");
    setActivityQuery(""); setActivityLimit(40); setAuditLogQuery(""); setAuditLogLimit(50);
    setAuditActionFilter("all");
    setPreviewOpen(false);
  }, [snapshot.selectedId, selected?.version, activeLocale]);

  useEffect(() => {
    setRemoteSnapshot(null);
    setRemoteMergeChoices({});
  }, [snapshot.selectedId]);

  useEffect(() => {
    if (preserveMetadataOnVersionChange.current) {
      preserveMetadataOnVersionChange.current = false;
      return;
    }
    setTagsDraft(null);
    setCoverAltDraft(null);
    setSlugDraft(null);
    setCoverImageDraft(null);
  }, [snapshot.selectedId, selected?.version]);

  function discardDraftEdits() {
    setForm({});
    setTagsDraft(null);
    setCoverAltDraft(null);
    setSlugDraft(null);
    setCoverImageDraft(null);
    if (selected && typeof window !== "undefined") {
      try { window.localStorage.removeItem("qamariya:cms-draft-recovery:" + selected.id); } catch { /* storage may be unavailable */ }
    }
    setPendingLocalRecovery(null);
    setNotice("");
  }

  function navigateAway(action: () => void) {
    if (isBusy) return;
    if (!canNavigateAwayFromCmsDraft({
      dirty,
      confirmDiscard: () => window.confirm(t.confirmDiscard)
    })) return;
    if (dirty) discardDraftEdits();
    action();
  }

  async function run(action: () => Promise<unknown>, success?: string) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await action();
      setForm({});
      setTagsDraft(null);
      setCoverAltDraft(null);
      setSlugDraft(null);
      setCoverImageDraft(null);
      if (selected && typeof window !== "undefined") {
        try { window.localStorage.removeItem("qamariya:cms-draft-recovery:" + selected.id); } catch { /* storage may be unavailable */ }
      }
      setPendingLocalRecovery(null);
      if (success) setNotice(success);
    } catch (error) {
      const failure = error as { status?: number; code?: string };
      if (failure?.status === 409 || failure?.code === "CMS_VERSION_CONFLICT" || failure?.code === "CMS_CONFLICT") {
        setNotice(recoveryLabels[locale].versionConflict);
        if (selected && snapshot.selectedId === selected.id) {
          void session.fetchLatestDetail(selected.id).then((latest) => {
            if (session.getSnapshot().selectedId !== selected.id) return;
            setRemoteSnapshot({ document: latest.document as CmsContentDocument, checkedAt: new Date().toISOString() });
            setRemoteMergeChoices({});
          }).catch(() => {
            setNotice(recoveryLabels[locale].versionConflict);
          });
        }
      } else {
        setNotice(error instanceof Error ? error.message : t.failed);
      }
    } finally {
      setBusy(false);
    }
  }

  function formatBody(kind: "heading" | "subheading" | "bold" | "italic" | "link" | "bullet" | "number" | "quote" | "paragraph" | "code" | "divider") {
    const textarea = bodyTextareaRef.current;
    const body = form.body ?? translation?.body ?? "";
    const start = textarea?.selectionStart ?? body.length;
    const end = textarea?.selectionEnd ?? start;
    const selected = body.slice(start, end);
    const lineStart = body.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
    const lineEndRaw = body.indexOf("\n", end);
    const lineEnd = lineEndRaw < 0 ? body.length : lineEndRaw;
    let before = "";
    let after = "";
    let value = selected;
    let selectionStart = 0;
    let selectionEnd = 0;

    if (kind === "heading" || kind === "subheading" || kind === "bullet" || kind === "number" || kind === "quote" || kind === "paragraph" || kind === "divider" || kind === "code") {
      const prefix = kind === "heading" ? "## " : kind === "subheading" ? "### " : kind === "bullet" ? "- " : kind === "number" ? "1. " : "> ";
      const line = body.slice(lineStart, lineEnd);
      if (kind === "paragraph") value = line.split("\n").map(item => item.replace(/^(#{1,6} |[-*] |\d+\. |> )/, "")).join("\n");
      else if (kind === "divider") value = "---";
      else if (kind === "code") value = "```\n" + line + "\n```";
      else value = line.split("\n").map(item => item ? prefix + item.replace(/^(#{1,6} |[-*] |\d+\. |> )/, "") : prefix.trimEnd()).join("\n");
      before = body.slice(0, lineStart);
      after = body.slice(lineEnd);
      selectionStart = selectionEnd = before.length + value.length;
    } else {
      const placeholder = kind === "link" ? (activeLocale === "ar" ? "رابط" : activeLocale === "ru" ? "ссылка" : "link") : (activeLocale === "ar" ? "نص" : activeLocale === "ru" ? "текст" : "text");
      const content = selected || placeholder;
      before = body.slice(0, start);
      after = body.slice(end);
      if (kind === "bold") {
        value = "**" + content + "**";
        selectionStart = before.length + 2;
        selectionEnd = selectionStart + content.length;
      } else if (kind === "italic") {
        value = "*" + content + "*";
        selectionStart = before.length + 1;
        selectionEnd = selectionStart + content.length;
      } else {
        const url = "https://example.com";
        value = "[" + content + "](" + url + ")";
        selectionStart = before.length + content.length + 3;
        selectionEnd = selectionStart + url.length;
      }
    }

    edit("body", before + value + after);
    requestAnimationFrame(() => {
      if (!bodyTextareaRef.current) return;
      bodyTextareaRef.current.focus();
      bodyTextareaRef.current.setSelectionRange(selectionStart, selectionEnd);
    });
  }

  function handleBodyKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (uploadingInlineImage || isBusy || currentStatus !== "draft") return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    const action = key === "b" ? "bold" : key === "i" ? "italic" : key === "k" ? "link" : null;
    if (!action) return;
    event.preventDefault();
    formatBody(action);
  }

  function edit(field: Field, value: string) {
    if (field === "body" && value.length > 20000) { setNotice(t.bodyLimit); return; }
    const original = translation?.[field] ?? "";
    setForm((current) => {
      const next = { ...current };
      if (value === original) delete next[field];
      else next[field] = value;
      return next;
    });
    setNotice("");
  }

  async function createDraft() {
    await run(async () => {
      if (!globalThis.crypto?.randomUUID) throw new Error("Secure draft IDs are unavailable in this browser.");
      const draft = createCmsPreviewDraft("cms-" + globalThis.crypto.randomUUID(), "cms-editor") as CmsContentDocument;
      draft.type = newDraftType;
      // Seed the active locale with editable starter copy so the new-draft
      // editor is immediately usable; other locales remain independently authored.
      const starterCopy: Record<CmsLocale, Record<Field, string>> = {
        ar: {
          title: "مسودة جديدة",
          summary: "أضف ملخصًا واضحًا يشرح موضوع المحتوى وسياقه للقارئ.",
          body: "ابدأ بكتابة المحتوى هنا، ثم أضف التفاصيل والمعلومات التي يحتاجها القارئ.",
          seoTitle: "",
          seoDescription: ""
        },
        en: {
          title: "Untitled draft",
          summary: "Add a clear summary explaining what this content is about.",
          body: "Start writing the content here, then add the details and context readers need.",
          seoTitle: "",
          seoDescription: ""
        },
        ru: {
          title: "Новый черновик",
          summary: "Добавьте понятное описание темы и контекста материала для читателя.",
          body: "Начните писать материал здесь, затем добавьте необходимые подробности и контекст.",
          seoTitle: "",
          seoDescription: ""
        }
      };
      draft.translations = { [locale]: starterCopy[locale] };
      await session.createDraft(draft);
    }, t.created);
  }

  async function importFile(file?: File) {
    if (!file) return;
    await run(async () => {
      if (file.size > 2 * 1024 * 1024) throw new RangeError("Import files cannot exceed 2 MB.");
      const existing = await session.listAll({});
      const preview = prepareCmsContentImport(await file.text(), [...existing.items]);
      setImportPreview(preview);
      setImportSelection(preview.rows.filter((row) => row.ready).map((row) => row.index));
      setNotice(t.importPreview + ": " + preview.counts.ready + " / " + preview.counts.total);
    });
  }

  async function applyImport() {
    if (!importPreview) return;
    if (!canNavigateAwayFromCmsDraft({ dirty, confirmDiscard: () => window.confirm(t.confirmDiscard) })) return;
    if (dirty) discardDraftEdits();
    await run(async () => {
      const existing = await session.listAll({});
      const additions = applyCmsContentImport(importPreview, [...existing.items], importSelection);
      await session.importDrafts(additions);
      setImportPreview(null);
      setImportSelection([]);
    }, t.importDone);
  }

  async function copyCoverValue(value: string | undefined, kind: "url" | "id") {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setNotice(kind === "url" ? t.coverUrlCopied : t.assetIdCopied);
    } catch {
      setNotice(t.clipboardFailed);
    }
  }

  async function copySeoPreview() {
    const title = (form.seoTitle ?? translation?.seoTitle)?.trim() || (form.title ?? translation?.title)?.trim() || "";
    const description = (form.seoDescription ?? translation?.seoDescription)?.trim() || (form.summary ?? translation?.summary)?.trim() || "";
    const path = "/" + activeLocale + "/" + (slugDraft ?? selected?.slug ?? "");
    try {
      await navigator.clipboard.writeText([title, description, path].filter(Boolean).join("\n"));
      setNotice(t.seoPreviewCopied);
    } catch {
      setNotice(t.clipboardFailed);
    }
  }

  async function uploadCover(file?: File) {
    if (!file || !selected || currentStatus !== "draft" || uploadingCover) return;
    setUploadingCover(true);
    setNotice("");
    try {
      const uploaded = await mediaClient.upload(file);
      if (!isVerifiedCmsImageUpload(uploaded)) throw new Error(t.coverUploadFailed);
      const alt = coverImage?.alt || translation?.title || "";
      setCoverImageDraft({ assetId: uploaded.publicId, url: uploaded.secureUrl, alt, width: uploaded.width, height: uploaded.height, mimeType: uploaded.mimeType } as CmsAsset);
      setCoverAltDraft(alt);
      setNotice(t.coverUploaded);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.coverUploadFailed);
    } finally {
      setUploadingCover(false);
    }
  }

  async function uploadInlineImage(file?: File) {
    if (!file || !selected || currentStatus !== "draft" || uploadingInlineImage) return;
    const textarea = bodyTextareaRef.current;
    const body = form.body ?? translation?.body ?? "";
    const start = textarea?.selectionStart ?? body.length;
    const end = textarea?.selectionEnd ?? start;
    setUploadingInlineImage(true);
    setNotice("");
    try {
      const uploaded = await mediaClient.upload(file);
      if (!isVerifiedCmsImageUpload(uploaded)) throw new Error(t.coverUploadFailed);
      const alt = file.name.replace(/\.[^.]+$/, "").replace(/[\[\]\r\n]/g, " ").trim().slice(0, 180) || "Image";
      const markdown = `![${alt}](${uploaded.secureUrl} "${uploaded.publicId}")`;
      const next = body.slice(0, start) + (start > 0 && body[start - 1] !== "\n" ? "\n\n" : "") + markdown + (end < body.length && body[end] !== "\n" ? "\n\n" : "") + body.slice(end);
      if (next.length > 20000) throw new Error(t.bodyLimit);
      edit("body", next);
      setNotice(t.inlineImageUploaded);
      requestAnimationFrame(() => {
        if (!bodyTextareaRef.current) return;
        const cursor = start + (start > 0 && body[start - 1] !== "\n" ? 2 : 0) + markdown.length;
        bodyTextareaRef.current.focus();
        bodyTextareaRef.current.setSelectionRange(cursor, cursor);
      });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.coverUploadFailed);
    } finally {
      setUploadingInlineImage(false);
    }
  }

  function updateInlineImage(index: number, action: "remove" | "up" | "down") {
    const body = form.body ?? translation?.body ?? "";
    const images = parseCmsBodyImages(body);
    if (!images[index] || (action === "up" && index === 0) || (action === "down" && index === images.length - 1)) return;
    let next = body;
    if (action === "remove") {
      next = replaceCmsBodyImageToken(body, index, "").replace(/\n{3,}/g, "\n\n");
    } else {
      const otherIndex = action === "up" ? index - 1 : index + 1;
      moveInlineImage(index, otherIndex);
      return;
    }
    edit("body", next);
  }
  function moveInlineImage(from: number, to: number) {
    const body = form.body ?? translation?.body ?? "";
    const images = parseCmsBodyImages(body);
    if (from === to || from < 0 || to < 0 || from >= images.length || to >= images.length) return;
    const ordered = [...images];
    const [moving] = ordered.splice(from, 1);
    ordered.splice(to, 0, moving);

    // Rebuild by source positions instead of String.replace: identical Markdown
    // tokens may occur more than once and each placement must remain addressable.
    const positions: Array<{ start: number; end: number }> = [];
    let cursor = 0;
    for (const image of images) {
      const start = body.indexOf(image.token, cursor);
      if (start < 0) return;
      positions.push({ start, end: start + image.token.length });
      cursor = start + image.token.length;
    }
    let next = "";
    cursor = 0;
    for (let index = 0; index < positions.length; index += 1) {
      const position = positions[index];
      next += body.slice(cursor, position.start) + ordered[index].token;
      cursor = position.end;
    }
    next += body.slice(cursor);
    edit("body", next);
  }
  function updateInlineImageAlt(index: number, value: string) {
    const body = form.body ?? translation?.body ?? "";
    const image = parseCmsBodyImages(body)[index];
    if (!image) return;
    const alt = value.replace(/[\]\r\n]/g, " ").slice(0, 300);
    const updated = image.token.replace(`![${image.alt}](`, `![${alt}](`);
    edit("body", replaceCmsBodyImageToken(body, index, updated));
  }


  async function checkForRemoteChanges() {
    if (!selected || checkingRemote) return;
    setCheckingRemote(true);
    setNotice("");
    try {
      const latest = await session.fetchLatestDetail(selected.id);
      if (latest.document.version < selected.version) {
        setNotice(locale === "ar" ? "أعاد الخادم إصداراً أقدم من النسخة المفتوحة؛ لم نغيّر المسودة." : locale === "ru" ? "Сервер вернул более старую версию; черновик не изменён." : "The server returned an older version; your draft was not changed.");
        return;
      }
      if (session.getSnapshot().selectedId !== selected.id) return;
      setRemoteSnapshot({ document: latest.document as CmsContentDocument, checkedAt: new Date().toISOString() });
      setRemoteMergeChoices({});
      if (latest.document.version === selected.version) setNotice(locale === "ar" ? "أنت على أحدث إصدار من الخادم." : locale === "ru" ? "У вас последняя версия на сервере." : "Your editor is already on the latest server version.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.failed);
    } finally {
      setCheckingRemote(false);
    }
  }

  async function rebaseDraftOnLatestServer() {
    if (!selected || !remoteSnapshot || busy || checkingRemote) return;
    setBusy(true);
    setNotice("");
    try {
      const confirmedLatest = await session.fetchLatestDetail(selected.id);
      if (confirmedLatest.document.version !== remoteSnapshot.document.version) {
        setRemoteSnapshot({ document: confirmedLatest.document as CmsContentDocument, checkedAt: new Date().toISOString() });
        setRemoteMergeChoices({});
        setNotice(locale === "ar" ? "تغيّرت نسخة الخادم بعد المقارنة. حدّثنا المقارنة؛ راجع الاختلافات مرة أخرى قبل الدمج." : locale === "ru" ? "Версия сервера изменилась после сравнения. Сверка обновлена; проверьте различия ещё раз." : "The server changed after comparison. The comparison was refreshed; review the differences again before rebasing.");
        return;
      }
      preserveDraftOnVersionChange.current = true;
      preserveMetadataOnVersionChange.current = true;
      await session.select(selected.id);
      const refreshed = session.getSnapshot().detail?.document;
      if (!refreshed || refreshed.version !== confirmedLatest.document.version) {
        preserveDraftOnVersionChange.current = false;
        preserveMetadataOnVersionChange.current = false;
        if (refreshed) setRemoteSnapshot({ document: refreshed as CmsContentDocument, checkedAt: new Date().toISOString() });
        setNotice(locale === "ar" ? "وصل تحديث جديد أثناء إعادة التحميل. لم نطبق اختيارات الدمج؛ افحص النسخة مجدداً." : locale === "ru" ? "Во время перезагрузки поступило новое обновление. Выбор слияния не применён; проверьте версию снова." : "A newer update arrived during reload. No merge choices were applied; check the server again.");
        return;
      }
      const nextForm = { ...form };
      for (const field of ["title", "summary", "body", "seoTitle", "seoDescription"] as Field[]) {
        const choice = remoteMergeChoices[field] ?? (form[field] === undefined ? "server" : "local");
        if (choice === "server") {
          delete nextForm[field];
          continue;
        }
        const localValue = form[field] ?? selected.translations[activeLocale]?.[field];
        if (localValue === undefined || localValue === refreshed.translations[activeLocale]?.[field]) delete nextForm[field];
        else nextForm[field] = localValue;
      }
      setForm(nextForm);
      if (remoteMergeChoices.slug === "server") setSlugDraft(null);
      else if (remoteMergeChoices.slug === "local" && slugDraft === null) setSlugDraft(selected.slug);
      else if (slugDraft !== null && slugDraft === refreshed.slug) setSlugDraft(null);
      if (remoteMergeChoices.tags === "server") setTagsDraft(null);
      else if (remoteMergeChoices.tags === "local" && tagsDraft === null) setTagsDraft((selected.tags ?? []).join(", "));
      else if (tagsDraft !== null && JSON.stringify(parseTags(tagsDraft)) === JSON.stringify(refreshed.tags)) setTagsDraft(null);
      if (remoteMergeChoices.coverImage === "server") {
        setCoverImageDraft(null);
        setCoverAltDraft(null);
      } else {
        if (remoteMergeChoices.coverImage === "local" && coverImageDraft === null) setCoverImageDraft(selected.coverImage ?? null);
        else if (coverImageDraft && JSON.stringify(coverImageDraft) === JSON.stringify(refreshed.coverImage ?? null)) setCoverImageDraft(null);
        if (remoteMergeChoices.coverImage === "local" && coverAltDraft === null) setCoverAltDraft(selected.coverImage?.alt ?? "");
        else if (coverAltDraft !== null && coverAltDraft === refreshed.coverImage?.alt) setCoverAltDraft(null);
      }
      setRemoteSnapshot(null);
      setRemoteMergeChoices({});
      setPendingLocalRecovery(null);
      if (localRecoveryKey && typeof window !== "undefined") { try { window.localStorage.removeItem(localRecoveryKey); } catch { /* recovery storage may be unavailable */ } }
      setNotice(locale === "ar" ? "أُعيد تأسيس المسودة على أحدث إصدار. احتفظنا باختياراتك المحلية؛ راجعها ثم احفظ." : locale === "ru" ? "Черновик перенесён на последнюю версию. Локальные выбранные изменения сохранены; проверьте их и сохраните." : "Your draft is now based on the latest server version. Chosen local edits were preserved; review and save them.");
    } catch (error) {
      preserveDraftOnVersionChange.current = false;
      preserveMetadataOnVersionChange.current = false;
      setNotice(error instanceof Error ? error.message : t.failed);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!selected || !dirty || metadataIssues.length > 0 || isBusy) return;
    const nextTranslation = { ...translation, ...form };
    const patch = {
      ...(Object.keys(form).length > 0 ? { translations: { [activeLocale]: nextTranslation } } : {}),
      ...(slugDraft !== null ? { slug: slugDraft } : {}),
      ...(tagsDraft !== null ? { tags: parseTags(tagsDraft) } : {}),
      ...(coverImageDraft ? { coverImage: { ...coverImageDraft, alt: coverAltDraft ?? coverImageDraft.alt } } : coverAltDraft !== null && selected.coverImage ? { coverImage: { ...selected.coverImage, alt: coverAltDraft } } : {})
    };
    await run(() => session.saveDraft(patch), t.saved);
  }

  function exportDraftRecovery() {
    if (!selected || !dirty) return;
    const payload = {
      format: "qamariya-cms-draft-recovery",
      schemaVersion: 1,
      documentId: selected.id,
      baseVersion: selected.version,
      locale: activeLocale,
      exportedAt: new Date().toISOString(),
      form,
      slug: slugDraft,
      tags: tagsDraft,
      coverAlt: coverAltDraft,
      coverImage: coverImageDraft
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = "qamariya-draft-" + selected.id.replace(/[^a-zA-Z0-9_-]/gu, "_") + "-v" + selected.version + ".json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(recoveryLabels[locale].recoverySaved);
  }

  async function restorePendingLocalRecovery() {
    if (!pendingLocalRecovery) return;
    const file = new File([pendingLocalRecovery], "qamariya-local-recovery.json", { type: "application/json" });
    await restoreDraftRecovery(file);
    setPendingLocalRecovery(null);
  }

  function dismissPendingLocalRecovery() {
    if (selected && typeof window !== "undefined") {
      try { window.localStorage.removeItem("qamariya:cms-draft-recovery:" + selected.id); } catch { /* storage may be unavailable */ }
    }
    setPendingLocalRecovery(null);
  }

  async function restoreDraftRecovery(file?: File) {
    if (!file || !selected || isBusy || currentStatus !== "draft") return;
    try {
      if (file.size > 1024 * 1024) throw new Error("size");
      const value = JSON.parse(await file.text()) as Record<string, unknown>;
      const allowedFields = new Set(["title", "summary", "body", "seoTitle", "seoDescription"]);
      const rawForm = value.form;
      const validForm = rawForm && typeof rawForm === "object" && !Array.isArray(rawForm) &&
        Object.entries(rawForm as Record<string, unknown>).every(([key, item]) =>
          allowedFields.has(key) && typeof item === "string" && item.length <= (key === "body" ? 20000 : 10000));
      const validOptional = (item: unknown, max: number) => item === null || item === undefined || (typeof item === "string" && item.length <= max);
      const rawTags = value.tags;
      const validTags = rawTags === null || rawTags === undefined ||
        (typeof rawTags === "string" && rawTags.length <= 1200);
      const rawCover = value.coverImage;
      const validCover = rawCover === null || rawCover === undefined || isVerifiedCmsImageUpload(rawCover);
      if (value.format !== "qamariya-cms-draft-recovery" || value.schemaVersion !== 1 ||
          typeof value.documentId !== "string" || !Number.isSafeInteger(value.baseVersion) || (value.baseVersion as number) < 1 ||
          !["ar", "en", "ru"].includes(String(value.locale)) || !validForm ||
          !validOptional(value.slug, 120) || !validOptional(value.coverAlt, 300) || !validTags || !validCover) {
        throw new Error("invalid");
      }
      if (value.documentId !== selected.id) {
        setNotice(recoveryLabels[locale].recoveryWrongDocument);
        return;
      }
      if (value.baseVersion !== selected.version && !window.confirm(recoveryLabels[locale].recoveryVersionMismatch)) return;
      if (value.locale !== activeLocale) preserveRecoveryOnLocaleChange.current = true;
      setActiveLocale(value.locale as CmsLocale);
      setForm(rawForm as Partial<Record<Field, string>>);
      setSlugDraft(typeof value.slug === "string" ? value.slug : null);
      setTagsDraft(typeof rawTags === "string" ? rawTags : null);
      setCoverAltDraft(typeof value.coverAlt === "string" ? value.coverAlt : null);
      setCoverImageDraft(isVerifiedCmsImageUpload(rawCover) ? { assetId: rawCover.publicId, url: rawCover.secureUrl, alt: typeof value.coverAlt === "string" ? value.coverAlt : "", width: rawCover.width, height: rawCover.height, mimeType: rawCover.mimeType } : null);
      setNotice(recoveryLabels[locale].recoveryRestored);
    } catch {
      setNotice(recoveryLabels[locale].recoveryInvalid);
    }
  }

  function exportVersionDiff() {
    try {
      const columns = ["path", "field", "locale", "change", "before", "after"];
      const cell = (value: unknown) => {
        const raw = String(value ?? "");
        const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw;
        return '"' + safe.replace(/"/gu, '""') + '"';
      };
      const rows = visibleVersionChanges.map((change) => [change.path, change.label, change.locale ?? "global", change.kind, change.before, change.after]);
    const newline = String.fromCharCode(13, 10);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(newline) + newline;
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = "qamariya-version-diff-v" + String(compareVersion ?? "history") + ".csv";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(locale === "ar" ? "تم تصدير مقارنة الإصدارات المعروضة." : locale === "ru" ? "Сравнение версий экспортировано." : "Visible version comparison exported.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.failed);
    }
  }

  function exportContent() {
    try {
      const serialized = serializeCmsContentExport([...snapshot.items]);
      const blob = new Blob([serialized], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = "qamariya-cms-export.json";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t.exported);
    } catch (error) {
      setNotice(error instanceof RangeError ? t.exportLimit : error instanceof Error ? error.message : t.failed);
    }
  }

  function exportMediaUsage(assets = mediaUsage, filename = "qamariya-cms-media-usage.csv") {
    try {
      const serialized = serializeCmsMediaUsageCsv(assets);
      const blob = new Blob([serialized], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t.mediaUsageExported);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.failed);
    }
  }

  async function runQualityBulkAction(action: "review" | "publish" | "withdraw" | "archive") {
    if (isBusy || selectedQualityIds.length === 0) return;
    const selectedRows = qualityQueue.filter((item) => selectedQualityIds.includes(item.documentId));
    const eligibleRows = selectedRows.filter((item) =>
      action === "review" ? item.status === "draft" && item.blockerCount === 0 :
      action === "publish" ? item.status === "review" && item.blockerCount === 0 :
      action === "withdraw" ? item.status === "review" :
      item.status !== "archived"
    ).filter((item) => qualityAuditByDocument.has(item.documentId));
    if (!eligibleRows.length) return;
    const actionLabel = action === "review" ? t.bulkReview : action === "publish" ? t.bulkPublish : action === "withdraw" ? t.bulkWithdraw : t.bulkArchive;
    if (!window.confirm(t.bulkConfirm.replace("{action}", actionLabel).replace("{count}", String(eligibleRows.length)))) return;
    if (dirty) {
      if (!window.confirm(t.confirmDiscard)) return;
      discardDraftEdits();
    }
    await run(async () => {
      const reportRows: CmsBulkRunRow[] = (bulkActionPlan?.rows ?? []).filter((row) => !row.eligible).map(({ item, reasons, firstBlocker }) => ({
        documentId: item.documentId, title: item.title, slug: item.slug, outcome: "skipped",
        reason: reasons.map((reason) => reason === "status" ? t.bulkReasonStatus : reason === "blocker" ? t.bulkReasonBlocker : t.bulkReasonAudit).join(" · ") || (firstBlocker?.code ?? t.bulkSkipped)
      }));
      for (const item of eligibleRows) {
        try {
          await session.select(item.documentId);
          const latestDocument = session.getSnapshot().detail?.document as CmsContentDocument | undefined;
          if (!latestDocument) throw new Error("The latest CMS document could not be loaded.");
          const latestQuality = evaluateCmsContentQuality(latestDocument);
          const versionBefore = latestDocument.version;
          const statusBefore = latestDocument.status;
          const statusStillEligible = action === "review" ? latestDocument.status === "draft" : action === "publish" || action === "withdraw" ? latestDocument.status === "review" : latestDocument.status !== "archived";
          const qualityStillEligible = action !== "review" && action !== "publish" || latestQuality.blockerCount === 0;
          if (!statusStillEligible || !qualityStillEligible) {
            const blocker = latestQuality.issues.find((finding) => finding.severity === "blocker");
            reportRows.push({ documentId: item.documentId, title: item.title, slug: item.slug, outcome: "skipped", reason: !statusStillEligible ? t.bulkReasonStatus : blocker ? (issueLabels[blocker.code] ?? blocker.code) + (blocker.locale ? " · " + blocker.locale.toUpperCase() : "") : t.bulkReasonBlocker });
            continue;
          }
          if (action === "review") await session.submitForReview();
          else if (action === "publish") await session.publish();
          else if (action === "withdraw") await session.withdrawFromReview();
          else await session.archive();
          const afterDocument = session.getSnapshot().detail?.document as CmsContentDocument | undefined;
          reportRows.push({ documentId: item.documentId, title: item.title, slug: item.slug, outcome: "completed", reason: actionLabel, versionBefore, versionAfter: afterDocument?.version, statusBefore, statusAfter: afterDocument?.status });
        } catch (error) {
          reportRows.push({ documentId: item.documentId, title: item.title, slug: item.slug, outcome: "failed", reason: error instanceof Error ? error.message.slice(0, 300) : t.failed });
        }
      }
      const succeeded = reportRows.filter((row) => row.outcome === "completed").length;
      const skipped = reportRows.filter((row) => row.outcome === "skipped").length;
      const failures = reportRows.filter((row) => row.outcome === "failed").length;
      setBulkRunReport({ action, completedAt: new Date().toISOString(), rows: reportRows });
      setSelectedQualityIds([]);
      setBulkActionPreview(null);
      setNotice(t.bulkResult.replace("{done}", String(succeeded)).replace("{skipped}", String(skipped)).replace("{failed}", String(failures)));
    });
  }

  function exportBulkRunReport() {
    if (!bulkRunReport) return;
    const columns = ["completed_at","action","document_id","slug","title","outcome","reason","version_before","version_after","status_before","status_after"];
    const cell = (value: unknown) => { const raw = String(value ?? ""); const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/gu, '""') + '"'; };
    const rows = bulkRunReport.rows.map((row) => [bulkRunReport.completedAt, bulkRunReport.action, row.documentId, row.slug, row.title, row.outcome, row.reason, row.versionBefore, row.versionAfter, row.statusBefore, row.statusAfter]);
    const newline = String.fromCharCode(13, 10);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(newline) + newline;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-bulk-" + bulkRunReport.action + "-execution-report.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportQualityQueue(rows = qualityQueue) {
    const blob = new Blob([serializeCmsContentQualityQueueCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = rows === qualityQueue ? "qamariya-editorial-quality-queue.csv" : "qamariya-editorial-quality-queue-filtered.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const issueLabels: Record<string, string> = {
    missing_title: t.qualityMissingTitle, missing_summary: t.qualityMissingSummary, missing_body: t.qualityMissingBody, duplicate_title: t.qualityDuplicateTitles, duplicate_slug: t.qualityDuplicateSlugs,
    missing_seo_title: t.qualityMissingSeoTitle, missing_seo_description: t.qualityMissingSeoDescription,
    title_too_long: t.qualityTitleTooLong, summary_too_short: t.qualitySummaryTooShort, body_too_short: t.qualityBodyTooShort,
    cover_alt_missing: t.qualityCoverAlt, inline_image_alt_missing: t.qualityInlineImageAlt, inline_image_url_invalid: t.qualityInlineImageUrlInvalid, inline_link_url_invalid: t.qualityInlineLinkUrlInvalid, tags_missing: t.qualityTags
  };
  function exportQualityAudit() {
    const blob = new Blob([serializeCmsContentQualityReport(qualityAudit)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = "qamariya-cms-quality-audit.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const auditEntries = (snapshot.detail?.audit ?? []) as CmsAuditEntry[];
  const auditActions = [...new Set(auditEntries.map((entry) => entry.action).filter((value): value is string => Boolean(value)))].sort();
  const unifiedCmsActivity = useMemo(() => {
    const documentEvents = auditEntries.map((entry, index) => ({
      id: entry.id ?? "audit-" + String(entry.resourceId ?? "document") + "-" + String(entry.nextVersion ?? index),
      occurredAt: entry.occurredAt ?? "",
      documentId: entry.resourceId ?? "",
      title: auditActionLabels[locale][entry.action ?? ""] ?? t.auditUnknownAction,
      detail: [entry.actorId || t.auditUnknownActor, entry.previousVersion === null ? t.auditInitial : entry.previousVersion ? "v" + entry.previousVersion : "", entry.nextVersion ? "v" + entry.nextVersion : "", typeof entry.metadata?.source === "string" ? entry.metadata.source : "", typeof entry.metadata?.importedAt === "string" ? "imported " + entry.metadata.importedAt : "", entry.requestId ? "request " + entry.requestId : ""].filter(Boolean).join(" · "),
      outcome: "activity" as const,
      compareVersion: Number.isSafeInteger(entry.nextVersion) && (entry.nextVersion ?? 0) > 0 ? entry.nextVersion : undefined
    }));
    const bulkEvents = (bulkRunReport?.rows ?? []).map((row) => ({
      id: "bulk-" + bulkRunReport!.completedAt + "-" + row.documentId,
      occurredAt: bulkRunReport!.completedAt,
      documentId: row.documentId,
      title: (locale === "ar" ? "عملية جماعية" : locale === "ru" ? "Массовая операция" : "Bulk operation") + " · " + bulkRunReport!.action,
      detail: [row.outcome, row.reason, row.statusBefore && row.statusAfter ? row.statusBefore + " → " + row.statusAfter : "", row.versionBefore !== undefined ? "v" + row.versionBefore + " → v" + (row.versionAfter ?? "—") : ""].filter(Boolean).join(" · "),
      outcome: row.outcome,
      compareVersion: undefined
    }));
    const needle = activityQuery.trim().normalize("NFKC").toLocaleLowerCase();
    return [...documentEvents, ...bulkEvents]
      .filter((entry) => activityOutcomeFilter === "all" || entry.outcome === activityOutcomeFilter)
      .filter((entry) => !needle || [entry.title, entry.detail, entry.documentId, entry.occurredAt].join(" ").normalize("NFKC").toLocaleLowerCase().includes(needle))
      .sort((a, b) => {
        const aTime = Date.parse(a.occurredAt || "");
        const bTime = Date.parse(b.occurredAt || "");
        return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
      });
  }, [auditEntries, bulkRunReport, locale, activityQuery, activityOutcomeFilter, t.auditUnknownAction, t.auditUnknownActor, t.auditInitial]);
  const comparableActivityCount = unifiedCmsActivity.filter((entry) =>
    entry.outcome === "activity" && entry.documentId === selected?.id && entry.compareVersion !== undefined &&
    snapshot.detail?.versions.some((versionEntry) => {
      const value = versionEntry as { version?: number; snapshot?: CmsContentDocument; document?: CmsContentDocument };
      return (value.version ?? value.snapshot?.version ?? value.document?.version) === entry.compareVersion && Boolean(value.snapshot || value.document);
    })
  ).length;
  function exportUnifiedCmsActivity() {
    const cell = (value: unknown) => { const raw = String(value ?? ""); const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/gu, '""') + '"'; };
    const columns = ["event_id","occurred_at","document_id","event","details","outcome","related_version"];
    const rows = unifiedCmsActivity.map((entry) => [entry.id, entry.occurredAt, entry.documentId, entry.title, entry.detail, entry.outcome, entry.compareVersion ?? ""]);
    const newline = String.fromCharCode(13, 10);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(newline) + newline;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-cms-unified-activity.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const visibleAuditEntries = auditEntries.filter((entry) => {
    if (auditActionFilter !== "all" && entry.action !== auditActionFilter) return false;
    const needle = auditLogQuery.trim().normalize("NFKC").toLocaleLowerCase();
    return !needle || [entry.actorId, entry.action, entry.resourceId, entry.occurredAt, entry.metadata?.source, entry.metadata?.importedAt].some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
  });
  function exportAuditEntries() {
    const cell = (value: unknown) => {
      const raw = String(value ?? "");
      const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw;
      return '"' + safe.replace(/"/gu, '""') + '"';
    };
    const rows = visibleAuditEntries.map((entry) => [entry.id, entry.occurredAt, entry.action, entry.actorId, entry.previousVersion, entry.nextVersion, entry.resourceId, entry.requestId, entry.metadata?.source, entry.metadata?.importedAt]);
    const csv = "\uFEFF" + [["id","occurred_at","action","actor_id","previous_version","next_version","resource_id","request_id","source","imported_at"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-cms-activity.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const currentStatus = selected?.status;
  const statusLabel = (value: CmsStatus) => value === "draft" ? t.draft :
    value === "review" ? t.reviewStatus : value === "published" ? t.published : t.archived;
  const lifecycleNow = Date.now();
  const lifecycleCounts = {
    draft: documents.filter((item) => item.status === "draft").length,
    review: documents.filter((item) => item.status === "review").length,
    published: documents.filter((item) => item.status === "published").length,
    archived: documents.filter((item) => item.status === "archived").length
  };
  const lifecycleQualityById = new Map(qualityQueue.map((item) => [item.documentId, item]));
  const lifecycleAttention = documents
    .filter((item) => item.status === "draft" || item.status === "review")
    .map((item) => {
      const updated = Date.parse(item.updatedAt ?? "");
      const ageDays = Number.isFinite(updated) ? Math.max(0, Math.floor((lifecycleNow - updated) / 86400000)) : null;
      const quality = lifecycleQualityById.get(item.id);
      return { item, ageDays, quality, priority: (item.status === "review" ? 100 : 0) + (quality?.blockerCount ?? 0) * 20 + (ageDays ?? 0) };
    })
    .sort((a, b) => b.priority - a.priority || (b.ageDays ?? -1) - (a.ageDays ?? -1))
    .slice(0, 5);
  function exportBulkPreflight() {
    if (!bulkActionPlan || !bulkActionPreview) return;
    const columns = ["document_id","slug","title","status","action","eligible","blocker_count","warning_count","skip_reasons","first_blocker_locale","first_blocker_field","first_blocker_code"];
    const rows = bulkActionPlan.rows.map(({ item, firstBlocker, eligible, reasons }) => [item.documentId, item.slug, item.title, item.status, bulkActionPreview, eligible, item.blockerCount, item.warningCount, reasons.map((reason) => reason === "status" ? t.bulkReasonStatus : reason === "blocker" ? t.bulkReasonBlocker : t.bulkReasonAudit).join(" | "), firstBlocker?.locale ?? "", firstBlocker?.field ?? "", firstBlocker?.code ?? ""]);
    const cell = (value: unknown) => { const raw = String(value ?? ""); const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/gu, '""') + '"' ; };
    const newline = String.fromCharCode(13, 10);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(newline) + newline;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-bulk-" + bulkActionPreview + "-preflight.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(locale === "ar" ? "تم تصدير خطة العملية الجماعية." : locale === "ru" ? "План массовой операции экспортирован." : "Bulk action preflight exported.");
  }

  function exportTranslationReadiness() {
    const columns = ["document_id","slug","title","status","blocker_count","warning_count","can_submit_for_review","can_publish","blocked_locales","first_blocker_locale","first_blocker_field","first_blocker_code"];
    const rows = translationWorkflowReadiness.rows.map(({ item, firstBlocker, blockerCount, warningCount, canReview, canPublish, localeReadiness }) => [item.documentId, item.slug, item.title, item.status, blockerCount, warningCount, canReview, canPublish, localeReadiness.filter((entry) => entry.blockerCount > 0).map((entry) => entry.language).join("|"), firstBlocker?.locale ?? "", firstBlocker?.field ?? "", firstBlocker?.code ?? ""]);
    const cell = (value: unknown) => { const raw = String(value ?? ""); const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/gu, '""') + '"'; };
    const newline = String.fromCharCode(13, 10);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(newline) + newline;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-review-publish-readiness.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(locale === "ar" ? "تم تصدير تقرير جاهزية المراجعة والنشر." : locale === "ru" ? "Отчёт о готовности к проверке и публикации экспортирован." : "Review and publishing readiness report exported.");
  }

  function exportTranslationWorkload() {
    const columns = ["document_id","slug","title","status","locale_filter","missing_required_fields","missing_seo_fields","core_fields_complete","core_fields_total","next_locale","next_field"];
    const rows = visibleTranslationWorkload.map((item) => [item.document.id, item.document.slug, documentTitle(item.document, locale), item.document.status, translationGapLocale, item.requiredGaps, item.seoGaps, item.completeCoreFields, translationGapLocale === "all" ? 9 : 3, item.firstGap?.language ?? "", item.firstGap?.field ?? ""]);
    const cell = (value: unknown) => { const raw = String(value ?? ""); const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/gu, '""') + '"'; };
    const newline = String.fromCharCode(13, 10);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(newline) + newline;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-translation-work-queue.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(locale === "ar" ? "تم تصدير قائمة أولوية الترجمات الحالية." : locale === "ru" ? "Текущая очередь переводов экспортирована." : "Current translation work queue exported.");
  }

  function exportTranslationGaps() {
    const columns = ["document_id","slug","title","status","content_type","locale","missing_field","severity"];
    const rows = visibleTranslationGaps.map((item) => [item.documentId, item.slug, item.title, item.status, item.type, item.language, item.field, item.kind === "required" ? "required" : "seo"]);
    const cell = (value: unknown) => { const raw = String(value ?? ""); const safe = /^\s*[=+\-@]/u.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/gu, '""') + '"'; };
    const newline = String.fromCharCode(13, 10);
    const csv = String.fromCharCode(0xfeff) + [columns, ...rows].map((row) => row.map(cell).join(",")).join(newline) + newline;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = "qamariya-translation-gaps.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(locale === "ar" ? "تم تصدير قائمة نواقص الترجمات الظاهرة." : locale === "ru" ? "Список видимых пробелов переводов экспортирован." : "Visible translation gaps exported.");
  }

  const lifecycleSelectStatus = (nextStatus: StatusFilter) => navigateAway(() => {
    setStatus(nextStatus); setQuery(""); setType("all"); setLocaleFilter("all");
  });

  return <main className="qam-cms qam-cms-remote" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} onKeyDownCapture={(event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "s" && !event.shiftKey && selected && currentStatus === "draft" && dirty && !isBusy && metadataIssues.length === 0) {
      event.preventDefault();
      void save();
    } else if (key === "p" && event.shiftKey && selected) {
      event.preventDefault();
      setPreviewOpen((value) => !value);
    }
  }}>
    <header className="qam-cms-header">
      <div><p>QAMARIYA / CMS</p><h1>{t.title}</h1><span>{t.subtitle}</span></div>
      <div className="qam-cms-header-actions">
        <button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => navigateAway(() => { void run(() => session.load(filters)); })}>{t.reload}</button>
        <button type="button" className="qam-cms-secondary" disabled={!snapshot.items.length} onClick={exportContent}>{t.export}</button>
        <label className="qam-cms-secondary" aria-disabled={isBusy}>{t.import}<input type="file" accept="application/json,.json" disabled={isBusy} hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void importFile(file); }} /></label>
        <div className="qam-cms-create-flow">
          <div className="qam-cms-create-picker" role="group" aria-label={locale === "ar" ? "اختر نوع المحتوى الجديد" : locale === "ru" ? "Выберите тип материала" : "Choose new content type"}>
            {types.filter((value): value is CmsContentType => value !== "all").map((value) =>
              <button type="button" key={value} className={newDraftType === value ? "is-selected" : ""} aria-pressed={newDraftType === value} onClick={() => setNewDraftType(value)} disabled={isBusy}>{newContentTypeLabels[locale][value]}</button>
            )}
          </div>
          <aside className="qam-cms-create-guidance" aria-live="polite">
            <strong>{newContentTypeLabels[locale][newDraftType]}</strong>
            <p>{newDraftGuidance[locale][newDraftType].purpose}</p>
            <small>{newDraftGuidance[locale][newDraftType].outline}</small>
          </aside>
          <button type="button" className="qam-cms-primary" disabled={isBusy} onClick={() => navigateAway(() => { void createDraft(); })}>＋ {t.create}</button>
        </div>
      </div>
    </header>

    <section className="qam-cms-stats" aria-label={t.title}>
      {(["draft", "review", "published", "archived"] as const).map((value) =>
        <article className="qam-cms-stat" key={value}><span>{statusLabel(value)}</span><strong>{snapshot.items.filter((item) => item.status === value).length}</strong></article>)}
      <article className="qam-cms-stat"><span>{t.selected}</span><strong>{snapshot.items.length}</strong></article>
    </section>

    <section className="qam-cms-lifecycle" aria-label={locale === "ar" ? "متابعة دورة حياة المحتوى" : locale === "ru" ? "Обзор жизненного цикла контента" : "Content lifecycle overview"}>
      <header className="qam-cms-lifecycle-heading"><div><h2>{locale === "ar" ? "متابعة دورة المحتوى" : locale === "ru" ? "Жизненный цикл контента" : "Content lifecycle"}</h2><p>{locale === "ar" ? "نظرة تشغيلية على المسودات والمراجعات والمنشور؛ الأرقام تخص السجلات المحمّلة." : locale === "ru" ? "Операционная сводка черновиков, проверки и публикаций; учитываются только загруженные записи." : "Operational view of drafts, reviews and published content; counts cover loaded records only."}</p></div><span>{documents.length} {locale === "ar" ? "سجل محمّل" : locale === "ru" ? "загруженных записей" : "loaded records"}</span></header>
      <div className="qam-cms-lifecycle-stages">
        {(["draft", "review", "published", "archived"] as const).map((value) => <button type="button" key={value} className={status === value ? "is-active" : ""} aria-pressed={status === value} onClick={() => lifecycleSelectStatus(value)} disabled={isBusy}>
          <span>{statusLabel(value)}</span><strong>{lifecycleCounts[value].toLocaleString(locale)}</strong><small>{value === "draft" ? (locale === "ar" ? "قيد الإعداد" : locale === "ru" ? "Подготовка" : "In preparation") : value === "review" ? (locale === "ar" ? "بانتظار القرار" : locale === "ru" ? "Ожидает решения" : "Awaiting decision") : value === "published" ? (locale === "ar" ? "متاح للزوار" : locale === "ru" ? "Доступно посетителям" : "Live for visitors") : (locale === "ar" ? "محفوظة" : locale === "ru" ? "В архиве" : "Stored")}</small>
        </button>)}
      </div>
      <div className="qam-cms-lifecycle-attention"><div className="qam-cms-lifecycle-attention-title"><strong>{locale === "ar" ? "أولوية المتابعة" : locale === "ru" ? "Приоритет внимания" : "Needs attention"}</strong><small>{locale === "ar" ? "أعلى 5 سجلات نشطة حسب الحالة والنواقص وعمر التحديث." : locale === "ru" ? "До 5 активных записей по статусу, проблемам и давности обновления." : "Top 5 active records ranked by workflow, blockers and update age."}</small></div>
        {lifecycleAttention.length ? <ol>{lifecycleAttention.map(({ item, ageDays, quality }) => <li key={item.id}>
          <button type="button" onClick={() => navigateAway(() => { setActiveLocale(locale); void run(() => session.select(item.id)); })} disabled={isBusy}><strong>{item.translations?.[locale]?.title || item.translations?.en?.title || item.slug || item.id}</strong><span>{statusLabel(item.status)} · {contentTypeLabel(item.type, locale)}</span></button>
          <small>{ageDays === null ? (locale === "ar" ? "تاريخ التحديث غير متاح" : locale === "ru" ? "Дата обновления неизвестна" : "Update date unavailable") : (locale === "ar" ? "منذ " + ageDays + " يوم" : locale === "ru" ? ageDays + " дн. назад" : ageDays + " days since update")} · {quality?.blockerCount ?? 0} {t.qualityBlockers} · {quality?.warningCount ?? 0} {t.qualityWarningsCount}</small>
        </li>)}</ol> : <p>{locale === "ar" ? "لا توجد مسودات أو مراجعات نشطة." : locale === "ru" ? "Нет активных черновиков или проверок." : "No active drafts or reviews."}</p>}
      </div>
    </section>

    <section className="qam-cms-translation-gaps" aria-label={locale === "ar" ? "متابعة نواقص الترجمات" : locale === "ru" ? "Контроль пробелов переводов" : "Translation gap tracker"}>
      <header className="qam-cms-translation-gaps-heading">
        <div><h2>{locale === "ar" ? "متابعة اكتمال الترجمات" : locale === "ru" ? "Контроль полноты переводов" : "Translation coverage tracker"}</h2>
          <p>{locale === "ar" ? "قائمة عملية بكل حقل ناقص في اللغات الثلاث ضمن السجلات المحمّلة حالياً. لا يتم إنشاء نصوص تلقائياً أو تعديل المحتوى." : locale === "ru" ? "Список незаполненных полей на трёх языках в текущем наборе загруженных записей. Тексты не генерируются и материалы не изменяются автоматически." : "Actionable list of missing fields across all three locales in the currently loaded records. No text is generated and no content is changed automatically."}</p></div>
        <div className="qam-cms-translation-gaps-summary"><strong>{translationGapSummary.total}</strong><span>{locale === "ar" ? "حقل ناقص" : locale === "ru" ? "незаполненных полей" : "missing fields"}</span><small>{translationGapSummary.documents} {locale === "ar" ? "سجل متأثر" : locale === "ru" ? "затронутых записей" : "affected records"}</small></div>
      </header>
      <div className="qam-cms-translation-gap-stats">
        <article><span>{locale === "ar" ? "العربية" : locale === "ru" ? "Арабский" : "Arabic"}</span><strong>{translationGapSummary.ar}</strong></article>
        <article><span>English</span><strong>{translationGapSummary.en}</strong></article>
        <article><span>{locale === "ar" ? "الروسية" : locale === "ru" ? "Русский" : "Russian"}</span><strong>{translationGapSummary.ru}</strong></article>
        <article><span>{locale === "ar" ? "حقول أساسية" : locale === "ru" ? "Обязательные поля" : "Required fields"}</span><strong>{translationGapSummary.required}</strong></article>
        <article><span>SEO</span><strong>{translationGapSummary.seo}</strong></article>
      </div>
      <div className="qam-cms-translation-language-coverage">
        {locales.map((language) => {
          const coverage = translationCoreCoverage[language];
          const languageName = language === "ar" ? (locale === "ar" ? "العربية" : locale === "ru" ? "Арабский" : "Arabic") : language === "en" ? "English" : (locale === "ar" ? "الروسية" : locale === "ru" ? "Русский" : "Russian");
          return <article key={language}>
            <header><strong>{languageName}</strong><span>{coverage.complete}/{coverage.total}</span></header>
            <div role="progressbar" aria-label={languageName} aria-valuemin={0} aria-valuemax={100} aria-valuenow={coverage.percent}><span style={{ width: coverage.percent + "%" }} /></div>
            <small>{coverage.percent}% · {locale === "ar" ? "اكتمال الحقول الأساسية" : locale === "ru" ? "заполнение обязательных полей" : "core fields complete"}</small>
          </article>;
        })}
      </div>
      <div className="qam-cms-translation-gates">
        <header><div><strong>{locale === "ar" ? "جاهزية المراجعة والنشر" : locale === "ru" ? "Готовность к проверке и публикации" : "Review & publishing readiness"}</strong><button type="button" className="qam-cms-secondary" onClick={exportTranslationReadiness} disabled={!translationWorkflowReadiness.rows.length}>{locale === "ar" ? "تصدير تقرير الجاهزية" : locale === "ru" ? "Экспорт отчёта" : "Export readiness CSV"}</button><small>{locale === "ar" ? "بوابة الجودة تمنع الانتقال عند وجود مانع في أي لغة. لا يتم النشر تلقائياً." : locale === "ru" ? "Переход блокируется при наличии критической проблемы на любом языке. Автопубликации нет." : "The quality gate blocks transitions while any locale has a blocker. Nothing is published automatically."}</small></div><span>{translationWorkflowReadiness.rows.length}</span></header>
        <div className="qam-cms-translation-gate-stats">
          <article><span>{locale === "ar" ? "مسودات جاهزة للمراجعة" : locale === "ru" ? "Готово к проверке" : "Ready for review"}</span><strong>{translationWorkflowReadiness.draftsReady}</strong></article>
          <article><span>{locale === "ar" ? "مسودات معطّلة" : locale === "ru" ? "Черновики заблокированы" : "Drafts blocked"}</span><strong>{translationWorkflowReadiness.draftsBlocked}</strong></article>
          <article><span>{locale === "ar" ? "مراجعات جاهزة للنشر" : locale === "ru" ? "Готово к публикации" : "Ready to publish"}</span><strong>{translationWorkflowReadiness.reviewsReady}</strong></article>
          <article><span>{locale === "ar" ? "مراجعات معطّلة" : locale === "ru" ? "Проверки заблокированы" : "Reviews blocked"}</span><strong>{translationWorkflowReadiness.reviewsBlocked}</strong></article>
        </div>
        {translationWorkflowReadiness.rows.length ? <div className="qam-cms-translation-gate-list">{translationWorkflowReadiness.rows.slice(0, 10).map(({ item, firstBlocker, localeReadiness, blockerCount, warningCount, canReview, canPublish }) => <article key={item.documentId}>
          <div><strong>{item.title}</strong><small>{item.slug} · {statusLabel(item.status as CmsStatus)}</small></div>
          <span className={blockerCount ? "is-blocked" : "is-ready"}>{blockerCount ? (locale === "ar" ? "يتطلب معالجة" : locale === "ru" ? "Требует исправления" : "Needs fixes") : canReview ? (locale === "ar" ? "جاهز للمراجعة" : locale === "ru" ? "Готово к проверке" : "Review ready") : canPublish ? (locale === "ar" ? "جاهز للنشر" : locale === "ru" ? "Готово к публикации" : "Publish ready") : (locale === "ar" ? "جاهز" : locale === "ru" ? "Готово" : "Ready")}</span>
          <small>{blockerCount} {t.qualityBlockers} · {warningCount} {t.qualityWarningsCount}</small>
          <div className="qam-cms-translation-gate-locales">{localeReadiness.map((entry) => <button type="button" key={entry.language} disabled={isBusy} className={entry.blockerCount ? "is-blocked" : "is-ready"} title={entry.blockerCount + " " + t.qualityBlockers + " · " + entry.warningCount + " " + t.qualityWarningsCount} onClick={() => entry.firstBlocker ? openQualityIssue(entry.firstBlocker, item.documentId) : navigateAway(() => { setActiveLocale(entry.language); void run(() => session.select(item.documentId)); })}><strong>{entry.language.toUpperCase()}</strong><span>{entry.blockerCount ? entry.blockerCount : "OK"}</span></button>)}</div>
          {firstBlocker ? <button type="button" disabled={isBusy} onClick={() => openQualityIssue(firstBlocker, item.documentId)}>{locale === "ar" ? "معالجة أول مانع" : locale === "ru" ? "Исправить проблему" : "Fix first blocker"}</button> : <button type="button" disabled={isBusy} onClick={() => navigateAway(() => { setActiveLocale(locale); void run(() => session.select(item.documentId)); })}>{locale === "ar" ? "فتح السجل" : locale === "ru" ? "Открыть запись" : "Open record"}</button>}
        </article>)}</div> : <p>{locale === "ar" ? "لا توجد مسودات أو مراجعات ضمن السجلات المحمّلة." : locale === "ru" ? "Среди загруженных записей нет черновиков или проверок." : "No drafts or reviews in the currently loaded records."}</p>}
        {translationWorkflowReadiness.rows.length > 10 && <small>{locale === "ar" ? "تُعرض أعلى 10 سجلات حسب الحاجة للمعالجة." : locale === "ru" ? "Показаны 10 записей с наивысшим приоритетом." : "Showing the 10 highest-priority records."}</small>}
      </div>
      <div className="qam-cms-translation-workload">
        <header><strong>{locale === "ar" ? "أولوية استكمال المحتوى" : locale === "ru" ? "Приоритет заполнения материалов" : "Translation work queue"}</strong><span>{visibleTranslationWorkload.length} / {translationWorkloadRows.length} {locale === "ar" ? "سجل ناقص" : locale === "ru" ? "неполных записей" : "incomplete records"}</span><button type="button" className="qam-cms-secondary" onClick={exportTranslationWorkload} disabled={!visibleTranslationWorkload.length}>{locale === "ar" ? "تصدير خطة العمل" : locale === "ru" ? "Экспорт очереди" : "Export work queue"}</button></header>
        <div className="qam-cms-translation-workload-controls">
          <label><span>{locale === "ar" ? "حالة المحتوى" : locale === "ru" ? "Статус материала" : "Content status"}</span><select value={translationGapStatusFilter} onChange={(event) => setTranslationGapStatusFilter(event.target.value)}><option value="all">{locale === "ar" ? "كل الحالات" : locale === "ru" ? "Все статусы" : "All statuses"}</option><option value="draft">{t.draft}</option><option value="review">{t.reviewStatus}</option><option value="published">{t.published}</option><option value="archived">{t.archived}</option></select></label>
          <label><span>{locale === "ar" ? "ترتيب الأولوية" : locale === "ru" ? "Сортировка" : "Sort order"}</span><select value={translationGapSort} onChange={(event) => setTranslationGapSort(event.target.value)}><option value="priority">{locale === "ar" ? "الحقول الأساسية أولاً" : locale === "ru" ? "Сначала обязательные поля" : "Core gaps first"}</option><option value="status">{locale === "ar" ? "حسب حالة المحتوى" : locale === "ru" ? "По статусу" : "By content status"}</option><option value="document">{locale === "ar" ? "حسب اسم المحتوى" : locale === "ru" ? "По названию" : "By document title"}</option></select></label>
        </div>
        {visibleTranslationWorkload.length ? <div className="qam-cms-translation-workload-list">{visibleTranslationWorkload.slice(0, translationWorkloadLimit).map((item) => <article key={item.document.id}>
          <div className="qam-cms-translation-workload-title"><strong>{documentTitle(item.document, locale) || item.document.slug || item.document.id}</strong><small>{item.document.slug} · {statusLabel(item.document.status)} · {item.gaps.length} {locale === "ar" ? "نقص" : locale === "ru" ? "пробелов" : "gaps"}</small></div>
          <div className="qam-cms-translation-workload-progress"><div role="progressbar" aria-label={translationGapLocale === "all" ? (locale === "ar" ? "اكتمال الحقول الأساسية عبر اللغات" : locale === "ru" ? "Заполнение обязательных полей на всех языках" : "Core field completion across locales") : (locale === "ar" ? "اكتمال الحقول الأساسية للغة المحددة" : locale === "ru" ? "Заполнение обязательных полей выбранного языка" : "Core field completion for selected language")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.corePercent}><span style={{ width: item.corePercent + "%" }} /></div><small>{item.completeCoreFields}/{item.totalCoreFields} · {item.corePercent}%</small></div>
          <div className="qam-cms-translation-workload-counts"><span>{item.requiredGaps} {locale === "ar" ? "أساسي" : locale === "ru" ? "обяз." : "core"}</span><span>{item.seoGaps} SEO</span></div>
          <div className="qam-cms-translation-workload-locales">{item.localeCoverage.map((coverage) => <button type="button" key={coverage.language} disabled={isBusy || translationGapKind === "seo" || !coverage.firstGap} aria-label={coverage.language.toUpperCase() + " · " + coverage.complete + "/3"} title={coverage.firstGap ? (locale === "ar" ? "فتح أول حقل ناقص" : locale === "ru" ? "Открыть первое незаполненное поле" : "Open first missing field") : (locale === "ar" ? "مكتمل" : locale === "ru" ? "Заполнено" : "Complete")} onClick={() => { const gap = coverage.firstGap; if (gap) openTranslationGap({ documentId: item.document.id, language: coverage.language, field: gap.field }); }}><strong>{coverage.language.toUpperCase()}</strong><span>{coverage.complete}/3</span><i><span style={{ width: coverage.percent + "%" }} /></i></button>)}</div>
          <div className="qam-cms-translation-workload-fields" aria-label={locale === "ar" ? "الحقول الناقصة — فتح مباشر" : locale === "ru" ? "Незаполненные поля — быстрый переход" : "Missing fields — direct editing"}>
            {item.gaps.slice(0, 8).map((gap) => <button type="button" key={gap.language + "-" + gap.field} disabled={isBusy} onClick={() => openTranslationGap({ documentId: item.document.id, language: gap.language, field: gap.field })}><strong>{gap.language.toUpperCase()}</strong><span>{gap.field === "seoTitle" ? "SEO title" : gap.field === "seoDescription" ? "SEO description" : gap.field === "title" ? (locale === "ar" ? "العنوان" : locale === "ru" ? "Заголовок" : "Title") : gap.field === "summary" ? (locale === "ar" ? "الملخص" : locale === "ru" ? "Описание" : "Summary") : (locale === "ar" ? "المحتوى" : locale === "ru" ? "Текст" : "Body")}</span></button>)}
            {item.gaps.length > 8 && <small>+{item.gaps.length - 8} · {locale === "ar" ? "استخدم لوحة النواقص لعرض البقية" : locale === "ru" ? "Остальные — в списке пробелов" : "More gaps in the full tracker"}</small>}
          </div>
          <button type="button" disabled={isBusy || !item.firstGap} onClick={() => { const gap = item.firstGap; if (gap) openTranslationGap({ documentId: item.document.id, language: gap.language, field: gap.field }); }}>{locale === "ar" ? "ابدأ الاستكمال" : locale === "ru" ? "Продолжить" : "Work on gaps"}</button>
        </article>)}</div> : <p className="qam-cms-translation-gap-empty">{locale === "ar" ? "لا توجد سجلات ناقصة ضمن الحالة المحددة." : locale === "ru" ? "Нет неполных записей с выбранным статусом." : "No incomplete records for this status."}</p>}
        {visibleTranslationWorkload.length > translationWorkloadLimit && <div className="qam-cms-translation-workload-more"><span>{locale === "ar" ? `المعروض ${translationWorkloadLimit} من ${visibleTranslationWorkload.length}` : locale === "ru" ? `Показано ${translationWorkloadLimit} из ${visibleTranslationWorkload.length}` : `Showing ${translationWorkloadLimit} of ${visibleTranslationWorkload.length}`}</span><button type="button" onClick={() => setTranslationWorkloadLimit((current) => Math.min(current + 20, visibleTranslationWorkload.length))}>{locale === "ar" ? "عرض 20 سجلاً إضافياً" : locale === "ru" ? "Показать ещё 20" : "Show 20 more"}</button><button type="button" onClick={() => setTranslationWorkloadLimit(visibleTranslationWorkload.length)}>{locale === "ar" ? "عرض الكل" : locale === "ru" ? "Показать все" : "Show all"}</button></div>}
      </div>
      <div className="qam-cms-translation-gap-controls">
        <label><span className="qam-cms-visually-hidden">{locale === "ar" ? "البحث في نواقص الترجمات" : locale === "ru" ? "Поиск пробелов переводов" : "Search translation gaps"}</span><input type="search" maxLength={160} value={translationGapQuery} onChange={(event) => setTranslationGapQuery(event.target.value)} placeholder={locale === "ar" ? "ابحث بالعنوان أو الرابط أو المعرّف…" : locale === "ru" ? "Поиск по заголовку, адресу или ID…" : "Search title, slug or ID…"} /></label>
        <label><span>{locale === "ar" ? "نوع المحتوى" : locale === "ru" ? "Тип материала" : "Content type"}</span><select value={translationGapTypeFilter} onChange={(event) => setTranslationGapTypeFilter(event.target.value as CmsContentType | "all")}><option value="all">{locale === "ar" ? "كل الأنواع" : locale === "ru" ? "Все типы" : "All types"}</option>{types.filter((value): value is CmsContentType => value !== "all").map((value) => <option key={value} value={value}>{contentTypeLabel(value, locale)}</option>)}</select></label>
        <label><span>{locale === "ar" ? "اللغة" : locale === "ru" ? "Язык" : "Language"}</span><select value={translationGapLocale} onChange={(event) => setTranslationGapLocale(event.target.value as CmsLocale | "all")}><option value="all">{locale === "ar" ? "كل اللغات" : locale === "ru" ? "Все языки" : "All languages"}</option><option value="ar">العربية</option><option value="en">English</option><option value="ru">Русский</option></select></label>
        <label><span>{locale === "ar" ? "نوع النقص" : locale === "ru" ? "Тип пробела" : "Gap type"}</span><select value={translationGapKind} onChange={(event) => setTranslationGapKind(event.target.value as typeof translationGapKind)}><option value="all">{locale === "ar" ? "الكل" : locale === "ru" ? "Все" : "All"}</option><option value="required">{locale === "ar" ? "حقول أساسية" : locale === "ru" ? "Обязательные поля" : "Required fields"}</option><option value="seo">SEO</option></select></label>
        <label><span>{locale === "ar" ? "الحقل" : locale === "ru" ? "Поле" : "Field"}</span><select value={translationGapFieldFilter} onChange={(event) => setTranslationGapFieldFilter(event.target.value as Field | "all")}><option value="all">{locale === "ar" ? "كل الحقول" : locale === "ru" ? "Все поля" : "All fields"}</option><option value="title">{locale === "ar" ? "العنوان" : locale === "ru" ? "Заголовок" : "Title"}</option><option value="summary">{locale === "ar" ? "الملخص" : locale === "ru" ? "Описание" : "Summary"}</option><option value="body">{locale === "ar" ? "المحتوى" : locale === "ru" ? "Текст" : "Body"}</option><option value="seoTitle">SEO title</option><option value="seoDescription">SEO description</option></select></label>
        <span role="status" aria-live="polite">{visibleTranslationGaps.length} / {translationGapRows.length}</span>
        <button type="button" className="qam-cms-secondary" onClick={exportTranslationGaps} disabled={!visibleTranslationGaps.length}>{locale === "ar" ? "تصدير CSV" : locale === "ru" ? "Экспорт CSV" : "Export CSV"}</button>
        <button type="button" className="qam-cms-secondary" onClick={() => { setTranslationGapQuery(""); setTranslationGapTypeFilter("all"); setTranslationGapLocale("all"); setTranslationGapKind("all"); setTranslationGapStatusFilter("all"); setTranslationGapSort("priority"); setTranslationGapFieldFilter("all"); }} disabled={!translationGapQuery && translationGapTypeFilter === "all" && translationGapLocale === "all" && translationGapKind === "all" && translationGapStatusFilter === "all" && translationGapSort === "priority" && translationGapFieldFilter === "all"}>{locale === "ar" ? "مسح الفلاتر" : locale === "ru" ? "Сбросить фильтры" : "Clear filters"}</button>
      </div>
      {visibleTranslationGaps.length ? <div className="qam-cms-translation-gap-list">{visibleTranslationGaps.slice(0, translationGapLimit).map((item) => <article key={item.documentId + "-" + item.language + "-" + item.field}>
        <div><strong>{item.title || item.slug || item.documentId}</strong><small>{item.slug} · {contentTypeLabel(item.type, locale)} · {statusLabel(item.status)}</small></div>
        <span className="qam-cms-translation-gap-locale">{item.language.toUpperCase()}</span>
        <span className={item.kind === "required" ? "is-required" : "is-seo"}>{item.field === "seoTitle" ? "SEO title" : item.field === "seoDescription" ? "SEO description" : item.field === "title" ? (locale === "ar" ? "العنوان" : locale === "ru" ? "Заголовок" : "Title") : item.field === "summary" ? (locale === "ar" ? "الملخص" : locale === "ru" ? "Описание" : "Summary") : (locale === "ar" ? "المحتوى" : locale === "ru" ? "Текст" : "Body")}</span>
        <button type="button" disabled={isBusy} onClick={() => openTranslationGap({ documentId: item.documentId, language: item.language, field: item.field })}>{locale === "ar" ? "فتح الحقل" : locale === "ru" ? "Открыть поле" : "Open field"}</button>
      </article>)}</div> : <p className="qam-cms-translation-gap-empty">{locale === "ar" ? "لا توجد نواقص تطابق عوامل التصفية. هذا لا يعني بالضرورة اكتمال السجلات غير المحمّلة." : locale === "ru" ? "Нет пробелов по выбранным фильтрам. Это не означает, что незагруженные записи заполнены." : "No gaps match these filters. This does not imply that unloaded records are complete."}</p>}
      {visibleTranslationGaps.length > translationGapLimit && <div className="qam-cms-translation-workload-more"><span>{locale === "ar" ? "المعروض " + translationGapLimit + " من " + visibleTranslationGaps.length : locale === "ru" ? "Показано " + translationGapLimit + " из " + visibleTranslationGaps.length : "Showing " + translationGapLimit + " of " + visibleTranslationGaps.length}</span><button type="button" onClick={() => setTranslationGapLimit((current) => Math.min(current + 60, visibleTranslationGaps.length))}>{locale === "ar" ? "عرض 60 نتيجة إضافية" : locale === "ru" ? "Показать ещё 60" : "Show 60 more"}</button><button type="button" onClick={() => setTranslationGapLimit(visibleTranslationGaps.length)}>{locale === "ar" ? "عرض الكل" : locale === "ru" ? "Показать все" : "Show all"}</button></div>}
    </section>
    <section className="qam-cms-media-usage" aria-label={t.mediaUsageTitle}>
      <div className="qam-cms-media-usage-controls"><label><span className="qam-cms-visually-hidden">{t.mediaUsageSearch}</span><input type="search" autoComplete="off" maxLength={180} value={mediaUsageQuery} onChange={(event) => setMediaUsageQuery(event.target.value)} placeholder={t.mediaUsageSearch} /></label><label><span>{t.mediaUsageFilter}</span><select value={mediaUsageFilter} onChange={(event) => setMediaUsageFilter(event.target.value as typeof mediaUsageFilter)}><option value="all">{t.mediaUsageAll}</option><option value="shared">{t.mediaUsageSharedOnly}</option><option value="verified">{t.mediaUsageVerifiedOnly}</option><option value="legacy">{t.mediaUsageLegacyOnly}</option><option value="cover">{t.mediaUsageCoverOnly}</option><option value="body">{t.mediaUsageBodyOnly}</option></select></label><span role="status" aria-live="polite">{visibleMediaUsage.length} / {mediaUsage.length} {t.mediaUsageFiltered}</span><button type="button" className="qam-cms-secondary" onClick={() => { setMediaUsageQuery(""); setMediaUsageFilter("all"); }} disabled={!hasMediaUsageFilters}>{t.mediaUsageClear}</button></div>
      <header><div><h2>{t.mediaUsageTitle}</h2><p>{t.mediaUsageIntro}</p></div><div className="qam-cms-media-usage-summary"><strong>{mediaUsage.length}</strong><span>{t.mediaUsageCount}</span><small>{t.mediaUsageScope}</small><small>{t.mediaUsagePlacements}: {mediaUsageSummary.placements} · {t.mediaUsageByLocale}: AR {mediaUsageSummary.ar} / EN {mediaUsageSummary.en} / RU {mediaUsageSummary.ru} · {t.mediaUsageCovers}: {mediaUsageSummary.covers}</small><button type="button" className="qam-cms-secondary" onClick={() => exportMediaUsage()} disabled={isBusy || mediaUsage.length === 0}>{t.mediaUsageExport}</button>{hasMediaUsageFilters ? <button type="button" className="qam-cms-secondary" onClick={() => exportMediaUsage(visibleMediaUsage, "qamariya-cms-media-usage-filtered.csv")} disabled={isBusy || visibleMediaUsage.length === 0}>{t.mediaUsageExportFiltered}</button> : null}{onOpenMediaLibrary ? <button type="button" className="qam-cms-secondary" onClick={() => onOpenMediaLibrary && navigateAway(onOpenMediaLibrary)} disabled={isBusy}>{locale === "ar" ? "فتح مكتبة الوسائط" : locale === "ru" ? "Открыть медиатеку" : "Open media library"} ↗</button> : null}</div></header>
      {visibleMediaUsage.length ? <div className="qam-cms-media-usage-grid">{visibleMediaUsage.map((asset) => <article className="qam-cms-media-usage-card" key={asset.key}>
        <Image src={asset.url} alt={asset.alt} width={asset.width ?? 480} height={asset.height ?? 320} unoptimized />
        <div className="qam-cms-media-usage-card-copy"><div className="qam-cms-media-usage-card-heading"><strong>{asset.documents.length > 1 ? t.mediaUsageShared : t.mediaUsageSingle}</strong><span>{asset.documents.length} {t.mediaUsageDocuments} · {asset.usageCount} {t.mediaUsageOccurrences}</span></div>
          <p>{asset.alt || "—"}</p><small>{asset.source === "verified-linked" ? t.mediaUsageVerified : t.mediaUsageLegacy}</small><small>{asset.width && asset.height ? `${asset.width} × ${asset.height} px` : "—"} · {asset.mimeType || "—"}</small>
          <div className="qam-cms-media-inspector-actions"><button type="button" className="qam-cms-secondary" onClick={() => void copyCoverValue(asset.url, "url")} disabled={isBusy}>{t.copyCoverUrl}</button>{"assetId" in asset && asset.assetId ? <button type="button" className="qam-cms-secondary" onClick={() => void copyCoverValue(asset.assetId, "id")} disabled={isBusy}>{t.copyAssetId}</button> : null}</div>
          <ul>{asset.documents.map((document) => <li key={document.id}><span>{document.title}</span><small>{contentTypeLabel(document.type, locale)} · {document.slug} · {statusLabel(document.status)} · {document.usages.map((usage) => `${usage.locale ? usage.locale.toUpperCase() + " · " : ""}${usage.position === "cover" ? t.mediaUsageCover : t.mediaUsageBody}${usage.fieldPath.match(/#image-(\d+)$/)?.[1] ? " · #" + usage.fieldPath.match(/#image-(\d+)$/)?.[1] : ""}`).join("، ")}</small><div className="qam-cms-media-usage-placement-actions">{document.usages.map((usage) => <button key={`${usage.locale ?? "global"}:${usage.position}:${usage.fieldPath}`} type="button" disabled={isBusy} onClick={() => openEditorTarget(document.id, usage.locale ?? null, usage.position === "cover" ? "coverImage" : "body")}>{t.mediaUsageOpenPlacement} · {usage.locale ? usage.locale.toUpperCase() + " · " : ""}{usage.position === "cover" ? t.mediaUsageCover : t.mediaUsageBody}{usage.fieldPath.match(/#image-(\d+)$/)?.[1] ? " #" + usage.fieldPath.match(/#image-(\d+)$/)?.[1] : ""}</button>)}</div></li>)}</ul>
        </div>
      </article>)}</div> : <p className="qam-cms-media-usage-empty">{hasMediaUsageFilters ? (locale === "ar" ? "لا توجد صور تطابق البحث أو عوامل التصفية." : locale === "ru" ? "Нет изображений, соответствующих поиску или фильтрам." : "No images match this search or filter.") : t.mediaUsageEmpty}</p>}
    </section>

    {importPreview && <section className="qam-cms-import-preview" aria-label={t.importPreview} aria-busy={isBusy}>
      <header><div><h2>{t.importPreview}</h2><p>{t.importTotal}: {importPreview.counts.total} · {t.importReady}: {importPreview.counts.ready} · {t.importInvalid}: {importPreview.counts.invalid} · {t.importConflicts}: {importPreview.counts.conflicts}</p></div>
        <div className="qam-cms-import-actions"><button type="button" className="qam-cms-secondary" disabled={isBusy || readyImportIndexes.length === 0 || importSelection.length === readyImportIndexes.length} onClick={() => setImportSelection(readyImportIndexes)}>{t.importSelectReady}</button><button type="button" className="qam-cms-secondary" disabled={isBusy || importSelection.length === 0} onClick={() => setImportSelection([])}>{t.importSelectNone}</button><button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => { setImportPreview(null); setImportSelection([]); }}>{t.importCancel}</button><button type="button" className="qam-cms-primary" disabled={isBusy || importSelection.length === 0} onClick={() => void applyImport()}>{t.importApply} · {importSelection.length}</button></div>
      </header>
      <ul>{importPreview.rows.map((row) => <li key={row.index}>
        <label><input type="checkbox" checked={importSelection.includes(row.index)} disabled={!row.ready || isBusy} onChange={(event) => setImportSelection((current) => event.target.checked ? [...current, row.index] : current.filter((value) => value !== row.index))} />
          <span>{row.document?.translations?.[locale]?.title || row.document?.slug || `#${row.index + 1}`}</span>
          <small>{row.ready ? t.importReady : row.issues.map((issue) => formatImportIssue(issue, locale)).join(" · ") || row.conflict || t.importIssues}</small>
        </label>
      </li>)}</ul>
      {importSelection.length === 0 && <p role="status">{t.importEmpty}</p>}
    </section>}

    <section className="qam-cms-quality-queue" aria-label={t.qualityTitle}>
      <header><div><h2>{t.qualityTitle}</h2><p>{t.qualitySubtitle}</p></div><strong>{qualitySummary.total}</strong></header>
      <div className="qam-cms-quality-queue-summary">
        <article><span>{t.qualityAttention}</span><strong>{qualitySummary.total}</strong></article>
        <article><span>{t.qualityBlockers}</span><strong>{qualityFindingTotals.blocker}</strong><small>{qualitySummary.blocked} {t.qualityAttention.toLocaleLowerCase()}</small></article>
        <article><span>{t.qualityWarningsCount}</span><strong>{qualityFindingTotals.warning}</strong><small>{qualitySummary.warningsOnly} {t.qualityAttention.toLocaleLowerCase()}</small></article>
        <article><span>{t.qualityAverage}</span><strong>{qualitySummary.averageScore}%</strong></article>
        <article><span>{t.qualityReadiness}</span><strong>{qualityAudit.summary.readinessRate}%</strong></article>
        <article><span>{t.qualityDuplicateTitles}</span><strong>{qualityAudit.summary.duplicateTitleGroups}</strong></article>
        <article><span>{t.qualityDuplicateSlugs}</span><strong>{qualityAudit.duplicateSlugGroups.length}</strong></article>
      </div>
      <details className="qam-cms-quality-duplicates">
        <summary>{t.qualityDuplicateTitles} · {qualityAudit.duplicateTitleGroups.length} / {t.qualityDuplicateSlugs} · {qualityAudit.duplicateSlugGroups.length}</summary>
        {qualityAudit.duplicateTitleGroups.length > 0 && <div><strong>{t.qualityDuplicateTitles}</strong>{qualityAudit.duplicateTitleGroups.map((group, index) => <button type="button" key={"title-" + group.locale + "-" + group.title + "-" + index} disabled={isBusy} onClick={() => navigateAway(() => { setActiveLocale(group.locale); void run(() => session.select(group.documentIds[0])); })}><span>{group.locale.toUpperCase()} · {group.title}</span><small>{group.documentIds.length} · {group.documentIds.join(", ")}</small></button>)}</div>}
        {qualityAudit.duplicateSlugGroups.length > 0 && <div><strong>{t.qualityDuplicateSlugs}</strong>{qualityAudit.duplicateSlugGroups.map((group, index) => <button type="button" key={"slug-" + group.slug + "-" + index} disabled={isBusy} onClick={() => navigateAway(() => void run(() => session.select(group.documentIds[0])))}><span>{group.slug}</span><small>{group.documentIds.length} · {group.documentIds.join(", ")}</small></button>)}</div>}
        {qualityAudit.duplicateTitleGroups.length === 0 && qualityAudit.duplicateSlugGroups.length === 0 && <p>{t.qualityNoQueue}</p>}
      </details>
      <div className="qam-cms-quality-top-issues" aria-label={t.qualityIssues}>
        <strong>{t.qualityIssues}</strong>
        {qualityAudit.topIssues.slice(0, 8).map((finding) => <button type="button" key={finding.code} aria-pressed={qualityIssueFilter === finding.code} onClick={() => setQualityIssueFilter((current) => current === finding.code ? null : finding.code)}>{issueLabels[finding.code] ?? finding.code}<span>{finding.count}</span></button>)}
        {qualityIssueFilter && <button type="button" className="qam-cms-quality-clear-issue" onClick={() => setQualityIssueFilter(null)}>{t.clearFilters}</button>}
      </div>
      <div className="qam-cms-quality-queue-locales" aria-label={t.qualityGaps}>
        <span>{t.qualityGaps}</span><strong>AR {qualitySummary.missingByLocale.ar}</strong><strong>EN {qualitySummary.missingByLocale.en}</strong><strong>RU {qualitySummary.missingByLocale.ru}</strong>
      </div>
      <div className="qam-cms-quality-queue-controls">
        <label><span className="qam-cms-visually-hidden">{t.qualitySearch}</span><input type="search" autoComplete="off" maxLength={160} value={qualityQuery} onChange={(event) => setQualityQuery(event.target.value)} placeholder={t.qualitySearch} /></label>
        <div role="group" aria-label={t.qualityTitle} aria-disabled={isBusy}>
          <button type="button" disabled={isBusy} aria-pressed={qualityFilter === "all"} onClick={() => setQualityFilter("all")}>{t.qualityAll}</button>
          <button type="button" disabled={isBusy} aria-pressed={qualityFilter === "blocked"} onClick={() => setQualityFilter("blocked")}>{t.qualityBlocked}</button>
          <button type="button" disabled={isBusy} aria-pressed={qualityFilter === "warnings"} onClick={() => setQualityFilter("warnings")}>{t.qualityWarnings}</button>
          <button type="button" disabled={isBusy} aria-pressed={qualityFilter === "duplicates"} onClick={() => setQualityFilter("duplicates")}>{t.qualityDuplicatesOnly}</button>
        </div>
        <div className="qam-cms-quality-structured-filters"><label><span>{t.type}</span><select aria-label={t.type} value={qualityTypeFilter} onChange={(event) => setQualityTypeFilter(event.target.value)}><option value="all">{t.qualityAll}</option>{Object.keys(qualityAudit.summary.byType).map((value) => <option key={value} value={value}>{contentTypeLabel(value as CmsContentType, locale)} · {qualityAudit.summary.byType[value]}</option>)}</select></label><label><span>{t.status}</span><select aria-label={t.status} value={qualityStatusFilter} onChange={(event) => setQualityStatusFilter(event.target.value)}><option value="all">{t.qualityAll}</option>{Object.keys(qualityAudit.summary.byStatus).map((value) => <option key={value} value={value}>{statusLabel(value as CmsStatus)} · {qualityAudit.summary.byStatus[value]}</option>)}</select></label></div>
        <div className="qam-cms-quality-locale-filters" role="group" aria-label={t.locale}>
          <button type="button" aria-pressed={qualityLocaleFilter === "all"} onClick={() => setQualityLocaleFilter("all")}>{t.qualityAll}</button>
          {locales.map((value) => <button type="button" key={value} aria-pressed={qualityLocaleFilter === value} onClick={() => setQualityLocaleFilter(value)}>{value.toUpperCase()} · {qualityAudit.items.reduce((count, item) => count + item.issues.filter((finding) => finding.locale === value).length, 0)}</button>)}
        </div>
        <button type="button" className="qam-cms-quality-queue-export" onClick={() => exportQualityQueue(visibleQualityQueue)} disabled={!visibleQualityQueue.length}>{t.qualityExport} · {visibleQualityQueue.length}</button>
        <button type="button" className="qam-cms-quality-queue-export" onClick={() => exportQualityQueue()} disabled={!qualityQueue.length}>{t.qualityAll} · CSV</button><button type="button" className="qam-cms-quality-queue-export" onClick={() => { setQualityQuery(""); setQualityFilter("all"); setQualityLocaleFilter("all"); setQualityIssueFilter(null); setQualitySort("priority"); setQualityTypeFilter("all"); setQualityStatusFilter("all"); }}>{t.clearFilters}</button>
        <button type="button" className="qam-cms-quality-queue-export" onClick={exportQualityAudit} disabled={!qualityAudit.summary.total}>{t.qualityAuditExport}</button>
      </div>
      <div className="qam-cms-quality-expansion-tools"><span>{locale === "ar" ? "تفاصيل المشكلات" : locale === "ru" ? "Детали проблем" : "Finding details"}</span><button type="button" disabled={!displayedQualityQueue.length} onClick={() => setQualityExpandedDocuments((current) => [...new Set([...current, ...displayedQualityQueue.filter((item) => (qualityAuditByDocument.get(item.documentId)?.issues.length ?? 0) > 5).map((item) => item.documentId)])])}>{locale === "ar" ? "توسيع الكل الظاهر" : locale === "ru" ? "Развернуть видимые" : "Expand visible"}</button><button type="button" disabled={!qualityExpandedDocuments.length} onClick={() => setQualityExpandedDocuments([])}>{locale === "ar" ? "طيّ الكل" : locale === "ru" ? "Свернуть все" : "Collapse all"}</button></div>
      <label className="qam-cms-quality-sort"><span>{t.qualityTitle}</span><select aria-label={t.qualityTitle} value={qualitySort} onChange={(event) => setQualitySort(event.target.value as typeof qualitySort)}><option value="priority">{t.qualityBlockers}</option><option value="score">{t.qualityAverage}</option><option value="updated">{t.reload}</option><option value="warnings">{t.qualityWarningsCount}</option></select></label>
      <div className="qam-cms-quality-bulk-toolbar">
        <label><input type="checkbox" checked={displayedQualityQueue.length > 0 && displayedQualityQueue.every((item) => selectedQualityIds.includes(item.documentId))} disabled={isBusy || !displayedQualityQueue.length} onChange={(event) => setSelectedQualityIds((current) => event.target.checked ? [...new Set([...current, ...displayedQualityQueue.map((item) => item.documentId)])] : current.filter((id) => !displayedQualityQueue.some((item) => item.documentId === id)))} /><span>{t.bulkSelectVisible} · {displayedQualityQueue.filter((item) => selectedQualityIds.includes(item.documentId)).length}/{displayedQualityQueue.length}</span></label>
        <span className="qam-cms-quality-bulk-count">{t.bulkSelected}: {selectedQualityIds.length}</span>
        {(["review", "publish", "withdraw", "archive"] as const).map((action) => {
          const eligible = qualityQueue.filter((item) => selectedQualityIds.includes(item.documentId) && (action === "review" ? item.status === "draft" && item.blockerCount === 0 : action === "publish" ? item.status === "review" && item.blockerCount === 0 : action === "withdraw" ? item.status === "review" : item.status !== "archived") && qualityAuditByDocument.has(item.documentId)).length;
          const label = action === "review" ? t.bulkReview : action === "publish" ? t.bulkPublish : action === "withdraw" ? t.bulkWithdraw : t.bulkArchive;
          return <button type="button" key={action} aria-pressed={bulkActionPreview === action} disabled={isBusy || !selectedQualityIds.length} onClick={() => setBulkActionPreview((current) => current === action ? null : action)}>{label} · {eligible}</button>;
        })}
        <button type="button" disabled={isBusy || !selectedQualityIds.length} onClick={() => { setSelectedQualityIds([]); setBulkActionPreview(null); }}>{t.bulkClear}</button>
      </div>
      {bulkActionPlan && <section className="qam-cms-bulk-preflight" aria-live="polite">
        <header><div><strong>{t.bulkPreviewTitle} · {bulkActionPreview === "review" ? t.bulkReview : bulkActionPreview === "publish" ? t.bulkPublish : bulkActionPreview === "withdraw" ? t.bulkWithdraw : t.bulkArchive}</strong><small>{t.bulkPreviewHint}</small></div><button type="button" onClick={() => setBulkActionPreview(null)}>{t.bulkClear}</button></header>
        <div className="qam-cms-bulk-preflight-stats"><article><span>{t.bulkEligible}</span><strong>{bulkActionPlan.eligible.length}</strong></article><article><span>{t.bulkSkipped}</span><strong>{bulkActionPlan.blocked.length}</strong></article><article><span>{t.bulkSelected}</span><strong>{bulkActionPlan.rows.length}</strong></article></div>
        <div className="qam-cms-bulk-preflight-tools"><button type="button" disabled={!bulkActionPlan.eligible.length} onClick={() => setSelectedQualityIds(bulkActionPlan.eligible.map((row) => row.item.documentId))}>{t.bulkSelectEligible}</button><button type="button" disabled={!bulkActionPlan.blocked.length} onClick={() => setSelectedQualityIds(bulkActionPlan.blocked.map((row) => row.item.documentId))}>{t.bulkSelectSkipped}</button><button type="button" disabled={!bulkActionPlan.rows.length} onClick={exportBulkPreflight}>{t.bulkExportPlan}</button></div>
        <div className="qam-cms-bulk-preflight-list">{bulkActionPlan.rows.slice(0, 12).map(({ item, issues, firstBlocker, eligible, reasons }) => <article key={item.documentId} className={eligible ? "is-eligible" : "is-skipped"}>
          <div><strong>{item.title}</strong><small>{item.slug} · {statusLabel(item.status as CmsStatus)}</small></div>
          <span>{eligible ? t.bulkEligible : t.bulkSkipped}</span>
          {!eligible && <ul>{reasons.map((reason) => <li key={reason}>{reason === "status" ? t.bulkReasonStatus : reason === "blocker" ? t.bulkReasonBlocker : t.bulkReasonAudit}</li>)}</ul>}
          {reasons.includes("blocker") && <div className="qam-cms-bulk-preflight-findings">{issues.filter((finding) => finding.severity === "blocker").slice(0, 4).map((finding, index) => <button type="button" key={`${finding.code}-${finding.locale ?? "global"}-${finding.field}-${index}`} onClick={() => openQualityIssue(finding, item.documentId)}>{finding.locale ? finding.locale.toUpperCase() + " · " : ""}{issueLabels[finding.code] ?? finding.code} · {finding.field}</button>)}{issues.filter((finding) => finding.severity === "blocker").length > 4 && <small>+{issues.filter((finding) => finding.severity === "blocker").length - 4} {t.qualityMoreFindings}</small>}</div>}
        </article>)}</div>
        {bulkActionPlan.rows.length > 12 && <small>{bulkActionPlan.rows.length - 12} · {t.bulkSelected}</small>}
        <footer><button type="button" className="qam-cms-primary" disabled={isBusy || !bulkActionPlan.eligible.length} onClick={() => void runQualityBulkAction(bulkActionPreview!)}>{t.bulkExecute} · {bulkActionPlan.eligible.length}</button><button type="button" onClick={() => setBulkActionPreview(null)}>{t.bulkClear}</button></footer>
      </section>}
      <p className="qam-cms-quality-queue-count" role="status" aria-live="polite">{visibleQualityQueue.length} / {qualityQueue.length}{qualityIssueFilter ? ` · ${issueLabels[qualityIssueFilter] ?? qualityIssueFilter}` : ""}</p>
      {visibleQualityQueue.length ? <div className="qam-cms-quality-queue-list">{displayedQualityQueue.map((item) => <article key={item.documentId} className="qam-cms-quality-queue-item">
        <div className="qam-cms-quality-queue-main"><label className="qam-cms-quality-row-select"><input type="checkbox" checked={selectedQualityIds.includes(item.documentId)} disabled={isBusy} onChange={(event) => setSelectedQualityIds((current) => event.target.checked ? [...current, item.documentId] : current.filter((id) => id !== item.documentId))} /><span>{t.bulkSelect}</span></label>
          <strong>{item.title}</strong>
          <span>{t.type}: {contentTypeLabel(item.type as CmsContentType, locale)} · {item.slug} · {statusLabel(item.status as CmsStatus)}</span>
          <small>{t.qualityGaps}: {item.missingLocales.map((value) => value.toUpperCase()).join(" · ") || "—"}</small>
          <div className="qam-cms-quality-queue-findings" aria-label={t.qualityIssues}>
            {(qualityAuditByDocument.get(item.documentId)?.issues ?? []).filter((_, index) => qualityExpandedDocuments.includes(item.documentId) || index < 5).map((finding, index) => <button type="button" key={`${finding.code}-${finding.locale ?? "global"}-${finding.field}-${index}`} data-issue-code={finding.code} className={"qam-cms-quality-queue-finding is-" + finding.severity} disabled={isBusy} onClick={() => openQualityIssue(finding, item.documentId)} title={`${finding.locale ? finding.locale.toUpperCase() + " · " : ""}${finding.field}`}>
              {finding.locale ? <strong>{finding.locale.toUpperCase()}</strong> : null}<span>{issueLabels[finding.code] ?? finding.code}</span><small>{finding.severity === "blocker" ? t.qualityBlockers : t.qualityWarningsCount} · {finding.field}</small>
            </button>)}
            {(qualityAuditByDocument.get(item.documentId)?.issues.length ?? 0) > 5 && <button type="button" className="qam-cms-quality-expand-findings" aria-expanded={qualityExpandedDocuments.includes(item.documentId)} onClick={() => setQualityExpandedDocuments((current) => current.includes(item.documentId) ? current.filter((id) => id !== item.documentId) : [...current, item.documentId])}>{qualityExpandedDocuments.includes(item.documentId) ? (locale === "ar" ? "عرض أقل" : locale === "ru" ? "Свернуть" : "Show less") : (locale === "ar" ? `عرض كل المشكلات (${(qualityAuditByDocument.get(item.documentId)?.issues.length ?? 0)})` : locale === "ru" ? `Показать все проблемы (${(qualityAuditByDocument.get(item.documentId)?.issues.length ?? 0)})` : `Show all findings (${qualityAuditByDocument.get(item.documentId)?.issues.length ?? 0})`)}</button>}
          </div>
        </div>
        <div className="qam-cms-quality-queue-metrics"><span className={item.blockerCount ? "has-blockers" : ""}>{item.blockerCount} {t.qualityBlockers}</span><span>{item.warningCount} {t.qualityWarningsCount}</span><span>{item.averageScore}% {t.qualityScore}</span></div>
        <button type="button" disabled={isBusy} onClick={() => navigateAway(() => { setActiveLocale(locale); void run(() => session.select(item.documentId)); })}>{t.qualityOpen}</button>
      </article>)}</div> : <p className="qam-cms-quality-queue-empty">{qualityQueue.length ? t.qualityEmpty : t.qualityNoQueue}</p>}
      {visibleQualityQueue.length > qualityQueueLimit && <div className="qam-cms-translation-workload-more"><span>{locale === "ar" ? "المعروض " + qualityQueueLimit + " من " + visibleQualityQueue.length : locale === "ru" ? "Показано " + qualityQueueLimit + " из " + visibleQualityQueue.length : "Showing " + qualityQueueLimit + " of " + visibleQualityQueue.length}</span><button type="button" onClick={() => setQualityQueueLimit((current) => Math.min(current + 30, visibleQualityQueue.length))}>{locale === "ar" ? "عرض 30 مشكلة إضافية" : locale === "ru" ? "Показать ещё 30" : "Show 30 more"}</button><button type="button" onClick={() => setQualityQueueLimit(visibleQualityQueue.length)}>{locale === "ar" ? "عرض الكل" : locale === "ru" ? "Показать все" : "Show all"}</button></div>}
    </section>

    <section className="qam-cms-toolbar" aria-label={t.list}>
      <label className="qam-cms-search"><span className="qam-cms-visually-hidden">{t.search}</span><input type="search" autoComplete="off" maxLength={120} value={query} onChange={(event) => navigateAway(() => setQuery(event.target.value))} placeholder={t.search} /></label>
      <label><span>{locale === "ar" ? "الترتيب" : locale === "ru" ? "Сортировка" : "Sort"}</span><select value={documentSort} onChange={(event) => setDocumentSort(event.target.value as typeof documentSort)}><option value="updated-desc">{locale === "ar" ? "الأحدث تحديثاً" : locale === "ru" ? "Сначала обновлённые" : "Recently updated"}</option><option value="updated-asc">{locale === "ar" ? "الأقدم تحديثاً" : locale === "ru" ? "Сначала старые" : "Least recently updated"}</option><option value="title">{locale === "ar" ? "العنوان" : locale === "ru" ? "По названию" : "Title"}</option><option value="version">{locale === "ar" ? "رقم الإصدار" : locale === "ru" ? "По версии" : "Version"}</option></select></label>
            <label><span>{t.status}</span><select value={status} onChange={(event) => setStatus(event.target.value as StatusFilter)}>{statuses.map((value) => <option key={value} value={value}>{value === "all" ? t.all : statusLabel(value)}</option>)}</select></label>
      <label><span>{t.type}</span><select value={type} onChange={(event) => setType(event.target.value as TypeFilter)}>{types.map((value) => <option key={value} value={value}>{value === "all" ? t.all : contentTypeLabel(value, locale)}</option>)}</select></label>
      <label><span>{t.locale}</span><select value={localeFilter} onChange={(event) => setLocaleFilter(event.target.value as CmsLocale | "all")}><option value="all">{t.all}</option><option value="ar">العربية</option><option value="en">English</option><option value="ru">Русский</option></select></label>
      <button type="button" disabled={!hasActiveFilters || isBusy} onClick={() => navigateAway(() => { setQuery(""); setStatus("all"); setType("all"); setLocaleFilter("all"); })} style={{ minHeight: 44, alignSelf: "end", padding: "9px 14px", border: "1px solid #d6dbe2", borderRadius: 10, background: "#fff", color: "#344054", font: "inherit", fontSize: 12, cursor: hasActiveFilters && !isBusy ? "pointer" : "not-allowed", opacity: hasActiveFilters ? 1 : .55 }}>{t.clearFilters}</button>
    </section>
    <p className="qam-cms-filter-count" role="status" aria-live="polite">{snapshot.items.length} {t.resultsCount}</p>
    <div className="qam-cms-status-breakdown" role="group" aria-label={locale === "ar" ? "توزيع حالات المحتوى — اضغط للتصفية" : locale === "ru" ? "Распределение статусов — нажмите для фильтрации" : "Content status breakdown — select to filter"}>{statuses.filter((value): value is CmsStatus => value !== "all").map((value) => { const count = documents.filter((item) => item.status === value).length; return count ? <button type="button" key={value} className={status === value ? "is-active" : ""} aria-pressed={status === value} onClick={() => navigateAway(() => setStatus(status === value ? "all" : value))} disabled={isBusy}><i className={"is-" + value}/>{statusLabel(value)} <strong>{count}</strong></button> : null; })}</div>

    {notice && <p className="qam-cms-notice" role="status" aria-live="polite">{notice}</p>}
    {bulkRunReport && <section className="qam-cms-bulk-run-report" aria-live="polite">
      <header><div><strong>{locale === "ar" ? "سجل نتيجة العملية الجماعية" : locale === "ru" ? "Отчёт о массовой операции" : "Bulk execution report"}</strong><small>{new Date(bulkRunReport.completedAt).toLocaleString(locale === "ar" ? "ar" : locale === "ru" ? "ru" : "en")} · {bulkRunReport.action}</small></div><div className="qam-cms-bulk-run-report-actions"><button type="button" onClick={() => { const ids = bulkRunReport.rows.filter((row) => row.outcome === "failed").map((row) => row.documentId); setSelectedQualityIds(ids); setBulkActionPreview(bulkRunReport.action); }}>{locale === "ar" ? "تحديد الفاشل لإعادة المحاولة" : locale === "ru" ? "Выбрать ошибки для повтора" : "Select failed to retry"} · {bulkRunReport.rows.filter((row) => row.outcome === "failed").length}</button><button type="button" onClick={() => { const ids = bulkRunReport.rows.filter((row) => row.outcome === "skipped").map((row) => row.documentId); setSelectedQualityIds(ids); setBulkActionPreview(bulkRunReport.action); }}>{locale === "ar" ? "تحديد المتخطى للمراجعة" : locale === "ru" ? "Выбрать пропущенные" : "Select skipped to review"} · {bulkRunReport.rows.filter((row) => row.outcome === "skipped").length}</button><button type="button" onClick={exportBulkRunReport}>{locale === "ar" ? "تصدير CSV" : locale === "ru" ? "Экспорт CSV" : "Export CSV"}</button></div></header>
      <div className="qam-cms-bulk-run-report-stats"><article><span>{locale === "ar" ? "نجحت" : locale === "ru" ? "Успешно" : "Completed"}</span><strong>{bulkRunReport.rows.filter((row) => row.outcome === "completed").length}</strong></article><article><span>{locale === "ar" ? "تم تخطيها" : locale === "ru" ? "Пропущено" : "Skipped"}</span><strong>{bulkRunReport.rows.filter((row) => row.outcome === "skipped").length}</strong></article><article><span>{locale === "ar" ? "فشلت" : locale === "ru" ? "Ошибки" : "Failed"}</span><strong>{bulkRunReport.rows.filter((row) => row.outcome === "failed").length}</strong></article></div>
      <div className="qam-cms-bulk-run-report-filters"><input type="search" value={bulkReportQuery} onChange={(event) => setBulkReportQuery(event.target.value)} placeholder={locale === "ar" ? "ابحث بالعنوان أو المعرّف أو السبب" : locale === "ru" ? "Поиск по названию, ID или причине" : "Search title, ID or reason"} aria-label={locale === "ar" ? "بحث في التقرير" : locale === "ru" ? "Поиск в отчёте" : "Search report"}/><select value={bulkReportOutcomeFilter} onChange={(event) => setBulkReportOutcomeFilter(event.target.value as "all" | "completed" | "skipped" | "failed")} aria-label={locale === "ar" ? "تصفية النتائج" : locale === "ru" ? "Фильтр результатов" : "Filter results"}><option value="all">{locale === "ar" ? "كل النتائج" : locale === "ru" ? "Все результаты" : "All outcomes"}</option><option value="completed">{locale === "ar" ? "الناجحة" : locale === "ru" ? "Успешные" : "Completed"}</option><option value="skipped">{locale === "ar" ? "المتخطاة" : locale === "ru" ? "Пропущенные" : "Skipped"}</option><option value="failed">{locale === "ar" ? "الفاشلة" : locale === "ru" ? "Ошибки" : "Failed"}</option></select><span>{visibleBulkReportRows.length} / {bulkRunReport.rows.length}</span></div><div className="qam-cms-bulk-run-report-list">{visibleBulkReportRows.map((row) => <article key={row.documentId} className={"is-" + row.outcome}><div><strong>{row.title}</strong><small>{row.slug} · {row.documentId}</small>{(row.versionBefore !== undefined || row.versionAfter !== undefined || row.statusBefore || row.statusAfter) && <small>{row.statusBefore ?? "—"} → {row.statusAfter ?? "—"} · v{row.versionBefore ?? "—"} → v{row.versionAfter ?? "—"}</small>}</div><span>{row.outcome === "completed" ? (locale === "ar" ? "نجحت" : locale === "ru" ? "Успешно" : "Completed") : row.outcome === "skipped" ? t.bulkSkipped : (locale === "ar" ? "فشلت" : locale === "ru" ? "Ошибка" : "Failed")}</span><p>{row.reason}</p></article>)}</div>
    </section>}
    {snapshot.error !== null && snapshot.error !== undefined && <p className="qam-cms-notice" role="alert">{t.error}: {snapshot.error instanceof Error ? snapshot.error.message : t.failed}</p>}
    {snapshot.status === "loading" && <p role="status">{t.loading}</p>}

    <div className="qam-cms-layout">
      <section className="qam-cms-list-panel" aria-label={t.list}>
        <h2>{t.list} · {snapshot.items.length}</h2>
        {snapshot.items.length ? <ul className="qam-cms-list">
          {sortedDocuments.map((item) => <li key={item.id}>
            <button type="button" className={snapshot.selectedId === item.id ? "is-selected" : ""} aria-current={snapshot.selectedId === item.id ? "true" : undefined} onClick={() => navigateAway(() => { void run(() => session.select(item.id)); })}>
              <strong>{documentTitle(item, locale)}</strong>
              <span>{item.slug} · {statusLabel(item.status as CmsStatus)}</span>
              <small>v{item.version} · {contentTypeLabel(item.type, locale)} · {locale === "ar" ? "تحديث" : locale === "ru" ? "Обновлено" : "Updated"} {formatAuditDate(item.updatedAt, locale)}</small>
              <span className="qam-cms-list-locales" aria-label={editorSectionLabels[locale].translationProgress}>{locales.map((code) => { const entry = item.translations[code]; const complete = Boolean(entry?.title?.trim() && entry?.summary?.trim() && entry?.body?.trim()); return <i key={code} className={complete ? "is-complete" : "is-incomplete"} title={code.toUpperCase() + (complete ? " · " + editorSectionLabels[locale].fieldsReady : " · " + (locale === "ar" ? "تحتاج استكمال" : locale === "ru" ? "Требует заполнения" : "Needs completion"))}>{code.toUpperCase()}</i>; })}</span>
            </button>
          </li>)}
        </ul> : snapshot.status === "ready" ? <p>{t.noItems}</p> : null}
      </section>

      <section className="qam-cms-editor-panel" aria-label={t.edit}>
        {selected ? <>
          <nav className="qam-cms-document-navigator" aria-label={locale === "ar" ? "التنقل بين المستندات" : locale === "ru" ? "Навигация по документам" : "Document navigation"}>
            <div className="qam-cms-document-navigator-context">
              <strong>{locale === "ar" ? "المستند الحالي" : locale === "ru" ? "Текущий документ" : "Current document"}</strong>
              <span>{selectedListIndex >= 0 ? (selectedListIndex + 1).toLocaleString(locale) + " / " + sortedDocuments.length.toLocaleString(locale) : "—"} · {contentTypeLabel(selected.type, locale)} · v{selected.version} · {selectedCompleteLocales}/3 {locale === "ar" ? "لغات مكتملة" : locale === "ru" ? "языка заполнено" : "locales complete"}</span>
            </div>
            <label>
              <span className="qam-cms-visually-hidden">{locale === "ar" ? "الانتقال إلى مستند" : locale === "ru" ? "Перейти к документу" : "Jump to document"}</span>
              <select value={selected.id} disabled={isBusy || !documents.length} onChange={(event) => {
                const targetId = event.target.value;
                if (targetId && targetId !== selected.id) navigateAway(() => { void run(() => session.select(targetId)); });
              }}>
                {sortedDocuments.map((item) => <option key={item.id} value={item.id}>{documentTitle(item, locale)} · {item.slug}</option>)}
              </select>
            </label>
            <div className="qam-cms-document-navigator-actions">
              <button type="button" disabled={isBusy || !previousListDocument} onClick={() => previousListDocument && navigateAway(() => { void run(() => session.select(previousListDocument.id)); })}>{locale === "ar" ? "السابق" : locale === "ru" ? "Назад" : "Previous"}</button>
              <button type="button" disabled={isBusy || !nextListDocument} onClick={() => nextListDocument && navigateAway(() => { void run(() => session.select(nextListDocument.id)); })}>{locale === "ar" ? "التالي" : locale === "ru" ? "Далее" : "Next"}</button>
            </div>
          </nav>
          {pendingLocalRecovery && !dirty && <aside className="qam-cms-local-recovery" role="status" aria-live="polite">
            <div><strong>{recoveryLabels[locale].localFound}</strong><small>{recoveryLabels[locale].localSaved}</small></div>
            <div><button type="button" className="qam-cms-primary" disabled={isBusy} onClick={() => void restorePendingLocalRecovery()}>{recoveryLabels[locale].restoreLocal}</button><button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={dismissPendingLocalRecovery}>{recoveryLabels[locale].dismissLocal}</button></div>
          </aside>}
          <section className="qam-cms-remote-check" aria-label={locale === "ar" ? "مقارنة النسخة بالخادم" : locale === "ru" ? "Сверка с сервером" : "Server version check"}>
            <div className="qam-cms-remote-check-top">
              <div><strong>{locale === "ar" ? "مزامنة مع الخادم" : locale === "ru" ? "Сверка с сервером" : "Server sync check"}</strong><small>{locale === "ar" ? "يفحص آخر نسخة دون استبدال تعديلاتك المحلية." : locale === "ru" ? "Проверяет последнюю версию, не заменяя локальные изменения." : "Checks the latest server version without replacing your local edits."}</small></div>
              <button type="button" className="qam-cms-secondary" disabled={isBusy || checkingRemote} onClick={() => void checkForRemoteChanges()}>{checkingRemote ? (locale === "ar" ? "جارٍ الفحص…" : locale === "ru" ? "Проверка…" : "Checking…") : (locale === "ar" ? "فحص تحديثات الخادم" : locale === "ru" ? "Проверить сервер" : "Check server updates")}</button>
            </div>
            {remoteSnapshot && remoteSnapshot.document.version > selected.version && <div className="qam-cms-remote-check-result" role="status" aria-live="polite">
              <strong>{locale === "ar" ? "توجد نسخة أحدث على الخادم" : locale === "ru" ? "На сервере есть более новая версия" : "A newer server version is available"} · v{remoteSnapshot.document.version}</strong>
              <p>{locale === "ar" ? "نسختك المفتوحة v" + selected.version + "؛ لم ندمج النسختين ولم نغيّر أي حقل. قارن القيم ثم نزّل نسخة احتياطية قبل إعادة تحميل المستند." : locale === "ru" ? "Открыта версия v" + selected.version + "; версии не объединялись и поля не менялись. Сравните значения и сохраните резервную копию перед перезагрузкой документа." : "Your open version is v" + selected.version + ". Nothing was merged or changed. Compare the values and export a backup before reloading the document."}</p>
              <section className="qam-cms-remote-locales">
                <button type="button" className="qam-cms-remote-locales-toggle" aria-expanded={remoteAllLocalesOpen} onClick={() => setRemoteAllLocalesOpen((value) => !value)}>
                  <strong>{locale === "ar" ? "مقارنة الترجمات الثلاث" : locale === "ru" ? "Сравнение всех переводов" : "Compare all three languages"}</strong>
                  <span>{remoteAllLocalesOpen ? (locale === "ar" ? "إخفاء" : locale === "ru" ? "Свернуть" : "Collapse") : (locale === "ar" ? "عرض" : locale === "ru" ? "Развернуть" : "Expand")}</span>
                </button>
                {remoteAllLocalesOpen && <div className="qam-cms-remote-locale-grid">
                  {locales.map((language) => {
                    const localTranslation: Partial<CmsTranslation> = { ...(selected.translations[language] ?? {}), ...(language === activeLocale ? form : {}) };
                    const serverTranslation: Partial<CmsTranslation> = remoteSnapshot.document.translations[language] ?? {};
                    const changed = (["title","summary","body","seoTitle","seoDescription"] as Field[]).filter((field) => String(localTranslation[field] ?? "") !== String(serverTranslation[field] ?? ""));
                    const languageName = language === "ar" ? "العربية" : language === "en" ? "English" : "Русский";
                    const complete = isTranslationComplete(serverTranslation);
                    return <article className={"qam-cms-remote-locale-card" + (language === activeLocale ? " is-active" : "")} key={language}>
                      <header><div><strong>{languageName}</strong><small>{language === activeLocale ? (locale === "ar" ? "لغة المحرر الحالية" : locale === "ru" ? "Текущий язык редактора" : "Current editor language") : (locale === "ar" ? "نسخة محفوظة" : locale === "ru" ? "Сохранённая версия" : "Saved version")}</small></div><span className={changed.length ? "has-differences" : "is-current"}>{changed.length ? (locale === "ar" ? changed.length + " اختلاف" : locale === "ru" ? changed.length + " различий" : changed.length + " differences") : (locale === "ar" ? "متطابقة" : locale === "ru" ? "Совпадает" : "In sync")}</span></header>
                      <small className="qam-cms-remote-locale-status">{complete ? (locale === "ar" ? "الترجمة على الخادم مكتملة" : locale === "ru" ? "Перевод на сервере заполнен" : "Server translation is complete") : (locale === "ar" ? "الترجمة على الخادم غير مكتملة" : locale === "ru" ? "Перевод на сервере неполный" : "Server translation is incomplete")}</small>
                      {changed.length > 0 ? <div className="qam-cms-remote-locale-fields">{changed.map((field) => <details key={field}><summary>{({title:locale === "ar" ? "العنوان" : locale === "ru" ? "Заголовок" : "Title",summary:locale === "ar" ? "الملخص" : locale === "ru" ? "Описание" : "Summary",body:locale === "ar" ? "المحتوى" : locale === "ru" ? "Текст" : "Body",seoTitle:"SEO title",seoDescription:"SEO description"} as Record<Field,string>)[field]}</summary><div className="qam-cms-remote-diff-columns"><section><strong>{locale === "ar" ? "المحلي" : locale === "ru" ? "Локально" : "Current"}</strong><p>{String(localTranslation[field] ?? "").slice(0,500) || "—"}</p></section><section><strong>{locale === "ar" ? "الخادم" : locale === "ru" ? "Сервер" : "Server"}</strong><p>{String(serverTranslation[field] ?? "").slice(0,500) || "—"}</p></section></div></details>)}</div> : <p className="qam-cms-remote-locale-empty">{locale === "ar" ? "لا توجد اختلافات في حقول الترجمة." : locale === "ru" ? "Различий в полях перевода нет." : "No translation field differences."}</p>}
                      {language !== activeLocale && <button type="button" className="qam-cms-secondary" disabled={dirty || isBusy} onClick={() => navigateAway(() => setActiveLocale(language))}>{locale === "ar" ? "فتح في المحرر" : locale === "ru" ? "Открыть в редакторе" : "Open in editor"}</button>}
                    </article>;
                  })}
                </div>}
              </section>
              <div className="qam-cms-remote-diff-list">
                {(["title","summary","body","seoTitle","seoDescription"] as Field[]).filter((field) => JSON.stringify((activeTranslationDraft as Record<string, unknown> | undefined)?.[field] ?? "") !== JSON.stringify(remoteSnapshot.document.translations[activeLocale]?.[field] ?? "")).map((field) => {
                  const localValue = String((activeTranslationDraft as Record<string, unknown> | undefined)?.[field] ?? "");
                  const serverValue = String(remoteSnapshot.document.translations[activeLocale]?.[field] ?? "");
                  const fieldLabel = ({ title: locale === "ar" ? "العنوان" : locale === "ru" ? "Заголовок" : "Title", summary: locale === "ar" ? "الملخص" : locale === "ru" ? "Описание" : "Summary", body: locale === "ar" ? "المحتوى" : locale === "ru" ? "Текст" : "Body", seoTitle: "SEO title", seoDescription: "SEO description" } as Record<Field, string>)[field];
                  const choice = remoteMergeChoices[field] ?? (form[field] === undefined ? "server" : "local");
                  return <details key={field}><summary>{fieldLabel}</summary><div className="qam-cms-remote-diff-columns"><section><strong>{locale === "ar" ? "نسختك المحلية" : locale === "ru" ? "Локальная версия" : "Your local draft"}</strong><p>{localValue.slice(0, 700) || "—"}{localValue.length > 700 ? "…" : ""}</p></section><section><strong>{locale === "ar" ? "نسخة الخادم" : locale === "ru" ? "Версия сервера" : "Server version"}</strong><p>{serverValue.slice(0, 700) || "—"}{serverValue.length > 700 ? "…" : ""}</p></section></div><div className="qam-cms-remote-choice" role="group" aria-label={fieldLabel}><button type="button" aria-pressed={choice === "local"} className={choice === "local" ? "is-selected" : ""} onClick={() => setRemoteMergeChoices((current) => ({ ...current, [field]: "local" }))}>{locale === "ar" ? "احتفظ بالمحلي" : locale === "ru" ? "Оставить локальное" : "Keep local"}</button><button type="button" aria-pressed={choice === "server"} className={choice === "server" ? "is-selected" : ""} onClick={() => setRemoteMergeChoices((current) => ({ ...current, [field]: "server" }))}>{locale === "ar" ? "استخدم الخادم" : locale === "ru" ? "Использовать сервер" : "Use server"}</button></div></details>;
                })}
                {JSON.stringify(slugDraft ?? selected.slug) !== JSON.stringify(remoteSnapshot.document.slug) && <details><summary>{locale === "ar" ? "الرابط المختصر" : locale === "ru" ? "Адрес страницы" : "Slug"}</summary><div className="qam-cms-remote-diff-columns"><section><strong>{locale === "ar" ? "محلي" : locale === "ru" ? "Локально" : "Local"}</strong><p>{slugDraft ?? selected.slug}</p></section><section><strong>{locale === "ar" ? "الخادم" : locale === "ru" ? "Сервер" : "Server"}</strong><p>{remoteSnapshot.document.slug}</p></section></div><div className="qam-cms-remote-choice"><button type="button" aria-pressed={(remoteMergeChoices.slug ?? (slugDraft === null ? "server" : "local")) === "local"} onClick={() => setRemoteMergeChoices((current) => ({ ...current, slug: "local" }))}>{locale === "ar" ? "احتفظ بالمحلي" : locale === "ru" ? "Оставить локальное" : "Keep local"}</button><button type="button" aria-pressed={(remoteMergeChoices.slug ?? (slugDraft === null ? "server" : "local")) === "server"} onClick={() => setRemoteMergeChoices((current) => ({ ...current, slug: "server" }))}>{locale === "ar" ? "استخدم الخادم" : locale === "ru" ? "Использовать сервер" : "Use server"}</button></div></details>}
                {JSON.stringify(tagsDraft === null ? selected.tags : parseTags(tagsDraft)) !== JSON.stringify(remoteSnapshot.document.tags) && <details><summary>{locale === "ar" ? "الوسوم" : locale === "ru" ? "Теги" : "Tags"}</summary><div className="qam-cms-remote-diff-columns"><section><strong>{locale === "ar" ? "محلي" : locale === "ru" ? "Локально" : "Local"}</strong><p>{JSON.stringify(tagsDraft === null ? selected.tags : parseTags(tagsDraft))}</p></section><section><strong>{locale === "ar" ? "الخادم" : locale === "ru" ? "Сервер" : "Server"}</strong><p>{JSON.stringify(remoteSnapshot.document.tags)}</p></section></div><div className="qam-cms-remote-choice"><button type="button" aria-pressed={(remoteMergeChoices.tags ?? (tagsDraft === null ? "server" : "local")) === "local"} onClick={() => setRemoteMergeChoices((current) => ({ ...current, tags: "local" }))}>{locale === "ar" ? "احتفظ بالمحلي" : locale === "ru" ? "Оставить локальное" : "Keep local"}</button><button type="button" aria-pressed={(remoteMergeChoices.tags ?? (tagsDraft === null ? "server" : "local")) === "server"} onClick={() => setRemoteMergeChoices((current) => ({ ...current, tags: "server" }))}>{locale === "ar" ? "استخدم الخادم" : locale === "ru" ? "Использовать сервер" : "Use server"}</button></div></details>}
                {(JSON.stringify(coverImageDraft ?? selected.coverImage ?? null) !== JSON.stringify(remoteSnapshot.document.coverImage ?? null) || (coverAltDraft !== null && coverAltDraft !== remoteSnapshot.document.coverImage?.alt)) && <details><summary>{locale === "ar" ? "صورة الغلاف والنص البديل" : locale === "ru" ? "Обложка и альтернативный текст" : "Cover image and alt text"}</summary><div className="qam-cms-remote-diff-columns"><section><strong>{locale === "ar" ? "محلي" : locale === "ru" ? "Локально" : "Local"}</strong><p>{coverImageDraft?.url ?? selected.coverImage?.url ?? "—"}<br />{coverAltDraft ?? coverImageDraft?.alt ?? selected.coverImage?.alt ?? ""}</p></section><section><strong>{locale === "ar" ? "الخادم" : locale === "ru" ? "Сервер" : "Server"}</strong><p>{remoteSnapshot.document.coverImage?.url ?? "—"}<br />{remoteSnapshot.document.coverImage?.alt ?? ""}</p></section></div><div className="qam-cms-remote-choice"><button type="button" aria-pressed={(remoteMergeChoices.coverImage ?? (coverImageDraft !== null || coverAltDraft !== null ? "local" : "server")) === "local"} onClick={() => setRemoteMergeChoices((current) => ({ ...current, coverImage: "local" }))}>{locale === "ar" ? "احتفظ بالمحلي" : locale === "ru" ? "Оставить локальное" : "Keep local"}</button><button type="button" aria-pressed={(remoteMergeChoices.coverImage ?? (coverImageDraft !== null || coverAltDraft !== null ? "local" : "server")) === "server"} onClick={() => setRemoteMergeChoices((current) => ({ ...current, coverImage: "server" }))}>{locale === "ar" ? "استخدم الخادم" : locale === "ru" ? "Использовать сервер" : "Use server"}</button></div></details>}
              </div>
              <ul>
                {(["title","summary","body","seoTitle","seoDescription"] as Field[]).filter((field) => JSON.stringify((activeTranslationDraft as Record<string, unknown> | undefined)?.[field] ?? "") !== JSON.stringify(remoteSnapshot.document.translations[activeLocale]?.[field] ?? "")).map((field) => <li key={field}>{field}</li>)}
                {JSON.stringify(slugDraft ?? selected.slug) !== JSON.stringify(remoteSnapshot.document.slug) && <li>{locale === "ar" ? "الرابط المختصر" : locale === "ru" ? "Адрес страницы" : "Slug"}</li>}
                {JSON.stringify(tagsDraft === null ? selected.tags : parseTags(tagsDraft)) !== JSON.stringify(remoteSnapshot.document.tags) && <li>{locale === "ar" ? "الوسوم" : locale === "ru" ? "Теги" : "Tags"}</li>}
                {JSON.stringify(coverImageDraft ?? selected.coverImage ?? null) !== JSON.stringify(remoteSnapshot.document.coverImage ?? null) && <li>{locale === "ar" ? "صورة الغلاف" : locale === "ru" ? "Обложка" : "Cover image"}</li>}
              </ul>
              <small>{locale === "ar" ? "وقت الفحص: " : locale === "ru" ? "Проверено: " : "Checked: "}{new Date(remoteSnapshot.checkedAt).toLocaleString(locale)}</small>
              <div className="qam-cms-remote-actions"><button type="button" className="qam-cms-primary" disabled={isBusy || !dirty} onClick={() => void rebaseDraftOnLatestServer()}>{locale === "ar" ? "إعادة تأسيس المسودة مع حفظ الاختيارات" : locale === "ru" ? "Перенести черновик с выбранными изменениями" : "Rebase draft with chosen changes"}</button><button type="button" className="qam-cms-secondary" disabled={isBusy || dirty} onClick={() => void run(() => session.select(selected.id))}>{locale === "ar" ? "تحميل نسخة الخادم" : locale === "ru" ? "Загрузить версию сервера" : "Load server version"}</button><button type="button" className="qam-cms-secondary" onClick={() => { setRemoteSnapshot(null); setRemoteMergeChoices({}); }}>{locale === "ar" ? "إغلاق المقارنة" : locale === "ru" ? "Закрыть сравнение" : "Dismiss comparison"}</button></div>
            </div>}
            {remoteSnapshot && remoteSnapshot.document.version === selected.version && <p className="qam-cms-remote-check-current" role="status">{locale === "ar" ? "لا توجد نسخة أحدث. تعديلاتك المحلية محفوظة كما هي." : locale === "ru" ? "Новой версии нет. Локальные изменения сохранены без изменений." : "No newer version found. Your local edits remain untouched."}</p>}
          </section>
          <header className="qam-cms-editor-heading">
            <div><h2>{(form.title ?? translation?.title)?.trim() || documentTitle(selected, activeLocale)}</h2><p>{slugDraft ?? selected.slug} · {statusLabel(currentStatus!)} · v{selected.version}</p><span className={"qam-cms-save-state " + (dirty ? "is-dirty" : "is-clean")} role="status" aria-live="polite">{dirty ? (locale === "ar" ? "توجد تعديلات غير محفوظة" : locale === "ru" ? "Есть несохранённые изменения" : "Unsaved changes") : (locale === "ar" ? "لا توجد تعديلات معلّقة" : locale === "ru" ? "Нет несохранённых изменений" : "All changes saved")}</span></div>
            <div className="qam-cms-locale-tabs" role="group" aria-label={t.locale}>
              {locales.map((value) => {
                const complete = isTranslationComplete(selected.translations[value]);
                return <button key={value} type="button" className={activeLocale === value ? "is-active" : ""} aria-pressed={activeLocale === value}
                  onClick={() => navigateAway(() => setActiveLocale(value))}>
                  <span>{value === "ar" ? "العربية" : value === "en" ? "English" : "Русский"}</span>
                  <small className={complete ? "is-complete" : "is-incomplete"}>{complete ? (locale === "ar" ? "مكتملة" : locale === "ru" ? "Готово" : "Complete") : (locale === "ar" ? "تحتاج محتوى" : locale === "ru" ? "Не заполнено" : "Needs content")}</small>
                </button>;
              })}
            </div>
          </header>
          <label className="qam-cms-field">
            <span>{t.slugField}</span>
            <input id="qam-cms-slug" aria-label={t.slugField} value={slugDraft ?? selected.slug} maxLength={120} onChange={(event) => setSlugDraft(event.target.value === selected.slug ? null : event.target.value)} disabled={isBusy || currentStatus !== "draft"} />
            <small>{t.slugHint}</small><small className="qam-cms-character-count">{(slugDraft ?? selected.slug).length}/120</small>
          </label>
          <section className="qam-cms-editor-section" aria-label={editorSectionLabels[locale].translationProgress}>
            <div className="qam-cms-editor-section-heading"><h3>{editorSectionLabels[locale].translationProgress}</h3><span>{locales.filter((value) => isTranslationComplete(selected.translations[value])).length} / 3</span></div>
            <div className="qam-cms-translation-coverage">
              {locales.map((value) => {
                const translationValue = value === activeLocale ? activeTranslationDraft : selected.translations[value];
                const completed = [translationValue?.title, translationValue?.summary, translationValue?.body].filter((entry) => Boolean(entry?.trim())).length;
                return <div key={value} className="qam-cms-translation-coverage-item">
                  <div><strong>{value.toUpperCase()}</strong><span>{completed}/3 {editorSectionLabels[locale].fieldsReady}</span></div>
                  <div className="qam-cms-translation-coverage-track"><span style={{ width: (completed / 3 * 100) + "%" }} /></div>
                </div>;
              })}
            </div>
          </section>
          <section className="qam-cms-translation-compare" aria-label={locale === "ar" ? "مقارنة الترجمات" : locale === "ru" ? "Сравнение переводов" : "Translation comparison"}>
            <button type="button" className="qam-cms-translation-compare-toggle" aria-expanded={translationCompareOpen} onClick={() => setTranslationCompareOpen((open) => !open)}>
              <span>{locale === "ar" ? "مقارنة الترجمات جنباً إلى جنب" : locale === "ru" ? "Сравнить переводы рядом" : "Compare translations side by side"}</span>
              <span aria-hidden="true">{translationCompareOpen ? "−" : "+"}</span>
            </button>
            {translationCompareOpen && <div className="qam-cms-translation-compare-grid">
              {locales.map((value) => {
                const data = value === activeLocale ? activeTranslationDraft : selected.translations[value];
                const fields = [
                  { key: "title", label: locale === "ar" ? "العنوان" : locale === "ru" ? "Заголовок" : "Title", value: data?.title },
                  { key: "summary", label: locale === "ar" ? "الملخص" : locale === "ru" ? "Описание" : "Summary", value: data?.summary },
                  { key: "seoTitle", label: "SEO title", value: data?.seoTitle },
                  { key: "seoDescription", label: "SEO description", value: data?.seoDescription },
                  { key: "body", label: locale === "ar" ? "المحتوى" : locale === "ru" ? "Текст" : "Body", value: data?.body }
                ];
                return <article key={value} className={value === activeLocale ? "is-current" : ""} dir={value === "ar" ? "rtl" : "ltr"}>
                  <header><strong>{value.toUpperCase()}</strong><span>{isTranslationComplete(data) ? (locale === "ar" ? "مكتملة" : locale === "ru" ? "Готово" : "Complete") : (locale === "ar" ? "ناقصة" : locale === "ru" ? "Не заполнено" : "Incomplete")}</span></header>
                  {fields.map((field) => <div key={field.key} className="qam-cms-translation-compare-field"><small>{field.label}</small><p>{field.value?.trim() ? field.key === "body" ? field.value.slice(0, 360) + (field.value.length > 360 ? "…" : "") : field.value : "—"}</p><button type="button" disabled={isBusy} onClick={() => openEditorTarget(selected.id, value, field.key)}>{locale === "ar" ? "فتح هذا الحقل" : locale === "ru" ? "Открыть поле" : "Open this field"}</button></div>)}
                  <button type="button" disabled={isBusy || value === activeLocale} onClick={() => navigateAway(() => setActiveLocale(value))}>{locale === "ar" ? "فتح في المحرر" : locale === "ru" ? "Открыть редактор" : "Open in editor"}</button>
                </article>;
              })}
            </div>}
          </section>
          <section className="qam-cms-editor-section" aria-label={editorSectionLabels[locale].editorial}>
            <div className="qam-cms-editor-section-heading"><h3>{editorSectionLabels[locale].editorial}</h3><span>{contentTypeLabel(selected.type, locale)}</span></div>
            {editorialFields.map((field) => <div className="qam-cms-field" key={field}>
              <label id={`qam-cms-${field}-label`} htmlFor={`qam-cms-${field}`}>{t[field === "title" ? "titleField" : field]}</label>
                {field === "body" ? <><div className="qam-cms-body-toolbar" role="group" aria-label={editorSectionLabels[locale].editorial} aria-busy={uploadingInlineImage}><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatHeading} aria-label={t.bodyFormatHeading} onClick={() => formatBody("heading")}>H2</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatSubheading} aria-label={t.bodyFormatSubheading} onClick={() => formatBody("subheading")}>H3</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatBold} aria-label={t.bodyFormatBold} onClick={() => formatBody("bold")}><strong>B</strong></button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatItalic} aria-label={t.bodyFormatItalic} onClick={() => formatBody("italic")}><em>I</em></button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatLink} aria-label={t.bodyFormatLink} onClick={() => formatBody("link")}>↗</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatBullet} aria-label={t.bodyFormatBullet} onClick={() => formatBody("bullet")}>•</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatNumber} aria-label={t.bodyFormatNumber} onClick={() => formatBody("number")}>1.</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatQuote} aria-label={t.bodyFormatQuote} onClick={() => formatBody("quote")}>❝</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatParagraph} aria-label={t.bodyFormatParagraph} onClick={() => formatBody("paragraph")}>¶</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatCode} aria-label={t.bodyFormatCode} onClick={() => formatBody("code")}>{"</>"}</button><button type="button" className="qam-cms-secondary" disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} title={t.bodyFormatDivider} aria-label={t.bodyFormatDivider} onClick={() => formatBody("divider")}>—</button></div><small className="qam-cms-body-shortcuts">{t.bodyShortcutHint}</small><textarea id="qam-cms-body" aria-labelledby="qam-cms-body-label" ref={bodyTextareaRef} rows={9} maxLength={20000} onKeyDown={handleBodyKeyDown} value={form[field] ?? translation?.[field] ?? ""} onChange={(event) => edit(field, event.target.value)} disabled={isBusy || uploadingInlineImage || currentStatus !== "draft"} /><small className="qam-cms-character-count">{previewBody.length.toLocaleString(activeLocale)}/20,000</small>{inlineImages.length > 0 ? <div className="qam-cms-inline-image-library"><strong>{t.inlineImagesLabel} · {inlineImages.length}</strong>{inlineImages.some((image) => !image.alt.trim()) && <small className="qam-cms-inline-image-alt-warning" role="status">{locale === "ar" ? "توجد صور بلا وصف بديل" : locale === "ru" ? "Есть изображения без alt-текста" : "Some images are missing alt text"} · {inlineImages.filter((image) => !image.alt.trim()).length}</small>}<small>{t.inlineImageDragHint}</small><div>{inlineImages.map((image, imageIndex, allImages) => <figure key={`${image.assetId ?? image.url}-${imageIndex}`} draggable={!isBusy} onDragStart={() => { draggedInlineImageRef.current = imageIndex; }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const from = draggedInlineImageRef.current; draggedInlineImageRef.current = null; if (from !== null) moveInlineImage(from, imageIndex); }} onDragEnd={() => { draggedInlineImageRef.current = null; }}><Image src={image.url} alt={image.alt} width={120} height={84} unoptimized/><input aria-label={`${t.inlineImageAlt} ${imageIndex + 1}`} aria-invalid={!image.alt.trim()} className={!image.alt.trim() ? "is-missing-alt" : undefined} value={image.alt} maxLength={300} disabled={isBusy || uploadingInlineImage} onChange={(event) => updateInlineImageAlt(imageIndex, event.target.value)} /><small className="qam-cms-inline-image-alt-count">{image.alt.length}/300</small><div className="qam-cms-inline-image-actions"><button type="button" className="qam-cms-secondary" disabled={isBusy || imageIndex === 0} aria-label={t.inlineImageMoveUp} title={t.inlineImageMoveUp} onClick={() => updateInlineImage(imageIndex, "up")}>↑</button><button type="button" className="qam-cms-secondary" disabled={isBusy || imageIndex === allImages.length - 1} aria-label={t.inlineImageMoveDown} title={t.inlineImageMoveDown} onClick={() => updateInlineImage(imageIndex, "down")}>↓</button><button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => updateInlineImage(imageIndex, "remove")}>{t.inlineImageRemove}</button></div></figure>)}</div></div> : null}<small>{t.inlineImageHint}</small><label className="qam-cms-secondary qam-cms-inline-image-upload" aria-disabled={isBusy || uploadingInlineImage || currentStatus !== "draft" || !csrfToken}>{uploadingInlineImage ? t.inlineImageUploading : t.inlineImageUpload}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden disabled={isBusy || uploadingInlineImage || currentStatus !== "draft" || !csrfToken} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void uploadInlineImage(file); }} /></label></> : <input id={`qam-cms-${field}`} value={form[field] ?? translation?.[field] ?? ""} onChange={(event) => edit(field, event.target.value)} disabled={isBusy || currentStatus !== "draft"} />}
              <small className="qam-cms-character-count">{(form[field] ?? translation?.[field] ?? "").length.toLocaleString(locale)} {locale === "ar" ? "حرف" : locale === "ru" ? "симв." : "characters"}</small>
            </div>)}
          </section>
          <section className="qam-cms-editor-section" aria-label={editorSectionLabels[locale].discovery}>
            <div className="qam-cms-editor-section-heading"><h3>{editorSectionLabels[locale].discovery}</h3><span>SEO</span></div>
            {seoFields.map((field) => <label className="qam-cms-field" key={field}>
              <span>{t[field]}</span>
              <input id={`qam-cms-${field}`} maxLength={field === "seoTitle" ? 70 : 180} value={form[field] ?? translation?.[field] ?? ""} onChange={(event) => edit(field, event.target.value)} disabled={isBusy || currentStatus !== "draft"} />
              <small className="qam-cms-character-count">{(form[field] ?? translation?.[field] ?? "").length}/ {field === "seoTitle" ? 70 : 180} {locale === "ar" ? "حرف" : locale === "ru" ? "симв." : "characters"}</small>
            </label>)}
          </section>
          <label className="qam-cms-field">
            <span>{t.tags}</span>
            <textarea id="qam-cms-tags" aria-label={t.tags} aria-describedby="qam-cms-tags-hint" rows={2} maxLength={1300} value={tagsDraft ?? (selected.tags ?? []).join(", ")} onChange={(event) => { const value = event.target.value; setTagsDraft(JSON.stringify(parseTags(value)) === JSON.stringify(selected.tags ?? []) ? null : value); }} disabled={isBusy || currentStatus !== "draft"} />
            <small id="qam-cms-tags-hint">{t.tagsHint}</small><small className="qam-cms-character-count">{(tagsDraft ?? (selected.tags ?? []).join(", ")).length}/1300 · {parseTags(tagsDraft ?? (selected.tags ?? []).join(", ")).length} {locale === "ar" ? "وسم" : locale === "ru" ? "тегов" : "tags"}</small>
          </label>
          <label className="qam-cms-field">
            <span>{t.coverImage}</span>
            <input id="qam-cms-cover-upload" type="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label={t.uploadCover} disabled={isBusy || currentStatus !== "draft" || !csrfToken} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void uploadCover(file); }} />
            <small>{uploadingCover ? t.uploadingCover : t.uploadCover + " · JPEG, PNG, WebP, AVIF · 10 MB"}</small>
            {selectedCoverUsage && selectedCoverUsage.documents.length > 1 && <p className="qam-cms-cover-usage-notice" role="note">{t.coverUsageNotice.replace("{count}", String(selectedCoverUsage.documents.length))}</p>}
            {coverImage ? <>
              <div className="qam-cms-media-inspector">
                <Image src={coverImage.url} alt={coverAltDraft ?? coverImage.alt} width={coverImage.width ?? 960} height={coverImage.height ?? 640} unoptimized className="qam-cms-cover-preview" />
                <div className="qam-cms-media-inspector-details">
                  <strong>{mediaLabels[locale].details}</strong>
                  <span>{mediaLabels[locale].dimensions}: {coverImage.width && coverImage.height ? `${coverImage.width} × ${coverImage.height} px` : "—"}</span>
                  <span>{mediaLabels[locale].format}: {coverImage.mimeType || "—"}</span>
                  <span className={Boolean((coverAltDraft ?? coverImage.alt).trim()) ? "is-ready" : "is-missing"}>{Boolean((coverAltDraft ?? coverImage.alt).trim()) ? mediaLabels[locale].altReady : mediaLabels[locale].altMissing}</span>
                  <a href={coverImage.url} target="_blank" rel="noreferrer">{coverImage.url}</a>
                  <div className="qam-cms-media-inspector-actions">
                    <button type="button" className="qam-cms-secondary" onClick={() => void copyCoverValue(coverImage.url, "url")} disabled={isBusy}>{t.copyCoverUrl}</button>
                    {"assetId" in coverImage && typeof coverImage.assetId === "string" && coverImage.assetId ? <button type="button" className="qam-cms-secondary" onClick={() => void copyCoverValue(coverImage.assetId as string, "id")} disabled={isBusy}>{t.copyAssetId}</button> : null}
                  </div>
                </div>
              </div>
            </> : <p className="qam-cms-media-empty">{mediaLabels[locale].noImage}</p>}
          </label>
          {coverImage && <label className="qam-cms-field">
            <span>{t.coverAlt}</span>
            <textarea id="qam-cms-cover-alt" aria-label={t.coverAlt} aria-describedby="qam-cms-cover-alt-hint" rows={2} maxLength={300} value={coverAltDraft ?? coverImage.alt} onChange={(event) => setCoverAltDraft(event.target.value === coverImage.alt ? null : event.target.value)} disabled={isBusy || currentStatus !== "draft"} />
            <small id="qam-cms-cover-alt-hint">{t.coverAltHint}</small><small className="qam-cms-character-count">{(coverAltDraft ?? coverImage.alt).length}/300</small>
          </label>}
          <section className="qam-cms-live-preview-section" aria-label={previewLabels[locale].eyebrow}>
            <div className="qam-cms-live-preview-toolbar">
              <div><strong>{previewLabels[locale].eyebrow}</strong><small>{activeLocale.toUpperCase()} · {contentTypeLabel(selected.type, locale)}</small></div>
              <button type="button" className="qam-cms-secondary" aria-keyshortcuts="Control+Shift+P Meta+Shift+P" title="Ctrl / ⌘ + Shift + P" aria-expanded={previewOpen} onClick={() => setPreviewOpen((value) => !value)}>{previewOpen ? previewLabels[locale].hide : previewLabels[locale].show}</button>
            </div>
            {previewOpen && <>
              <div className="qam-cms-preview-viewport" role="group" aria-label={locale === "ar" ? "حجم شاشة المعاينة" : locale === "ru" ? "Размер экрана предпросмотра" : "Preview viewport"}>
                <button type="button" aria-pressed={previewViewport === "desktop"} className={previewViewport === "desktop" ? "is-active" : ""} onClick={() => setPreviewViewport("desktop")}>{previewLabels[locale].desktop}</button>
                <button type="button" aria-pressed={previewViewport === "tablet"} className={previewViewport === "tablet" ? "is-active" : ""} onClick={() => setPreviewViewport("tablet")}>{previewLabels[locale].tablet}</button>
                <button type="button" aria-pressed={previewViewport === "mobile"} className={previewViewport === "mobile" ? "is-active" : ""} onClick={() => setPreviewViewport("mobile")}>{previewLabels[locale].mobile}</button>
              </div>
              <article className={"qam-cms-live-preview is-" + previewViewport} lang={activeLocale} dir={activeLocale === "ar" ? "rtl" : "ltr"}>
              {coverImage ? <Image src={coverImage.url} alt={coverAltDraft ?? coverImage.alt} width={coverImage.width ?? 1200} height={coverImage.height ?? 720} unoptimized className="qam-cms-live-preview-cover" /> :
                <div className="qam-cms-live-preview-placeholder"><span>{previewLabels[locale].imageHint}</span><small>{previewLabels[locale].noImage}</small></div>}
              <div className="qam-cms-live-preview-copy">
                <p className="qam-cms-live-preview-meta">{contentTypeLabel(selected.type, locale)} · {slugDraft ?? selected.slug}</p>
                <h2>{(form.title ?? translation?.title)?.trim() || previewLabels[locale].missingTitle}</h2>
                <p className="qam-cms-live-preview-summary">{(form.summary ?? translation?.summary)?.trim() || previewLabels[locale].missingSummary}</p>
                <aside className="qam-cms-search-preview" aria-label={locale === "ar" ? "معاينة نتيجة البحث" : locale === "ru" ? "Предпросмотр результата поиска" : "Search result preview"}><small>SEARCH PREVIEW</small><strong>{(form.seoTitle ?? translation?.seoTitle)?.trim() || (form.title ?? translation?.title)?.trim() || previewLabels[locale].missingTitle}</strong><p>{(form.seoDescription ?? translation?.seoDescription)?.trim() || (form.summary ?? translation?.summary)?.trim() || previewLabels[locale].missingSummary}</p><span>/{slugDraft ?? selected.slug}</span><button type="button" className="qam-cms-secondary" onClick={() => void copySeoPreview()}>{t.copySeoPreview}</button></aside>
                <div className="qam-cms-preview-reading-meta" aria-live="polite"><span>{previewWordCount.toLocaleString(activeLocale)} {activeLocale === "ar" ? "كلمة تقريباً" : activeLocale === "ru" ? "слов примерно" : "approx. words"}</span><span>{previewReadingMinutes} {activeLocale === "ar" ? "دقيقة قراءة" : activeLocale === "ru" ? "мин. чтения" : "min read"}</span></div>
                <div className="qam-cms-live-preview-body">{previewBody.trim() ? splitCmsBodyImages(previewBody).map((block, index) => block.type === "image" ? <figure className="qam-cms-preview-inline-image" key={index}><Image src={block.value} alt={block.alt ?? ""} width={900} height={620} unoptimized/><figcaption>{block.alt}</figcaption></figure> : <section key={index} className="qam-cms-preview-text">{renderCmsMarkdown(block.value)}</section>) : previewLabels[locale].missingBody}</div>
              </div>
              </article>
            </>}
          </section>
          {metadataIssues.length > 0 && <ul className="qam-cms-metadata-errors" role="alert">{metadataIssues.map((message) => <li key={message}>{message}</li>)}</ul>}
          {dirty && <p className="qam-cms-workspace-status is-saving">{t.dirty}</p>}
          {qualityReport && <section className="qam-cms-quality" aria-label={t.qualityTitle}>
            <div className="qam-cms-quality-heading"><h3>{t.qualityTitle}</h3><span className={qualityReport.ready ? "is-ready" : "is-warning"}>{qualityReport.ready ? t.qualityReady : t.qualityNeedsWork}</span></div>
            {!qualityReport.ready && <p className="qam-cms-publish-blocker" role="alert"><strong>{mediaLabels[locale].blockers}: {qualityReport.blockerCount}</strong><span>{mediaLabels[locale].reviewBlocked}</span></p>}
            <div className="qam-cms-quality-locales">{qualityReport.locales.map((item) => <button type="button" key={item.locale} className={"qam-cms-quality-locale qam-cms-quality-locale-action" + (activeLocale === item.locale ? " is-active" : "")} aria-pressed={activeLocale === item.locale} aria-label={(locale === "ar" ? "فتح ترجمة " : locale === "ru" ? "Открыть перевод " : "Open translation ") + item.locale.toUpperCase() + " · " + item.score + "%"} disabled={isBusy} onClick={() => navigateAway(() => setActiveLocale(item.locale))}>
              <strong>{item.locale.toUpperCase()}</strong><span>{item.score}%</span><span className={item.ready ? "is-ready" : "is-warning"}>{item.ready ? t.qualityReady : t.qualityNeedsWork}</span><small>{item.issues.filter((finding) => finding.severity === "blocker").length} {t.qualityBlockers} · {item.issues.filter((finding) => finding.severity === "warning").length} {t.qualityWarningsCount}</small>
              <span className="qam-cms-quality-track"><span style={{ width: item.score + "%" }} /></span>
            </button>)}</div>
            {qualityReport.issues.length > 0 && <div className="qam-cms-quality-issues"><strong>{t.qualityIssues}</strong><ul>{qualityReport.issues.map((issue) => <li key={issue.code + String(issue.locale) + issue.field} className={"is-" + issue.severity}><button type="button" className="qam-cms-quality-issue-link" onClick={() => openQualityIssue(issue)} title={(issueLabels[issue.code] ?? issue.code) + " · " + issue.field}>{issue.locale ? issue.locale.toUpperCase() + " · " : ""}{issueLabels[issue.code] ?? issue.code} <span aria-hidden="true">↗</span></button></li>)}</ul></div>}
          </section>}
          <div className="qam-cms-editor-actions">
            {currentStatus === "draft" && dirty && <button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={exportDraftRecovery}>{recoveryLabels[locale].exportDraft}</button>}
            {currentStatus === "draft" && <><input ref={recoveryFileInputRef} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void restoreDraftRecovery(file); }} /><button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => recoveryFileInputRef.current?.click()}>{recoveryLabels[locale].restoreDraft}</button></>}
            {currentStatus === "draft" && <button type="button" className="qam-cms-primary" aria-keyshortcuts="Control+S Meta+S" title="Ctrl / ⌘ + S" disabled={isBusy || !dirty || metadataIssues.length > 0} onClick={() => void save()}>{t.save}</button>}
            {currentStatus === "draft" && dirty && <button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => { if (window.confirm(t.confirmDiscard)) discardDraftEdits(); }}>{t.discard}</button>}
            {currentStatus === "draft" && <button type="button" className="qam-cms-secondary" disabled={isBusy || dirty || qualityReport?.ready === false} onClick={() => { if (window.confirm(t.confirmSubmitReview)) void run(() => session.submitForReview()); }}>{t.review}</button>}
            {currentStatus === "review" && <button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => { if (window.confirm(t.confirmWithdraw)) void run(() => session.withdrawFromReview()); }}>{t.withdraw}</button>}
            {currentStatus === "review" && <button type="button" className="qam-cms-primary" disabled={isBusy || qualityReport?.ready === false} onClick={() => { if (window.confirm(t.confirmPublish)) void run(() => session.publish()); }}>{t.publish}</button>}
            {currentStatus !== "archived" && <button type="button" className="qam-cms-secondary" disabled={isBusy || dirty} onClick={() => { if (window.confirm(t.confirmArchive)) void run(() => session.archive()); }}>{t.archive}</button>}
            {currentStatus === "archived" && <button type="button" className="qam-cms-primary" disabled={isBusy} onClick={() => { if (window.confirm(t.confirmRestoreArchived)) void run(() => session.restoreArchived()); }}>{t.restore}</button>}
          </div>
          <div className="qam-cms-remote-history">
            <section><h3>{t.versions}</h3>
              {restoreVersionCandidate !== null && <div className="qam-cms-restore-preflight" role="region" aria-label={locale === "ar" ? "معاينة استعادة الإصدار" : locale === "ru" ? "Предпросмотр восстановления версии" : "Version restore preflight"}>
                <div className="qam-cms-restore-preflight-heading"><div><strong>{locale === "ar" ? `مراجعة استعادة الإصدار v${restoreVersionCandidate}` : locale === "ru" ? `Проверка восстановления версии v${restoreVersionCandidate}` : `Review restore of version v${restoreVersionCandidate}`}</strong><p>{locale === "ar" ? `الإصدار الحالي v${selected?.version ?? "—"} سيُستبدل بمحتوى الإصدار المختار. ستُنشأ نسخة جديدة؛ لن يُحذف سجل الإصدارات السابق.` : locale === "ru" ? `Текущая версия v${selected?.version ?? "—"} будет заменена выбранным содержимым. Будет создана новая версия; предыдущая история сохранится.` : `Current version v${selected?.version ?? "—"} will be replaced by the selected snapshot. A new version will be created; prior history remains intact.`}</p></div><span>{restoreChanges.length} {locale === "ar" ? "تغيير" : locale === "ru" ? "изменений" : "changes"}</span></div>
                {restoreDocument ? <><div className="qam-cms-restore-preflight-counts"><span>{locale === "ar" ? "مضاف" : locale === "ru" ? "Добавлено" : "Added"} <b>{restoreDiffCounts.added}</b></span><span>{locale === "ar" ? "معدّل" : locale === "ru" ? "Изменено" : "Changed"} <b>{restoreDiffCounts.changed}</b></span><span>{locale === "ar" ? "محذوف" : locale === "ru" ? "Удалено" : "Removed"} <b>{restoreDiffCounts.removed}</b></span></div>{restoreChanges.length ? <ul>{restoreChanges.slice(0, 8).map((change) => <li key={change.path}><strong>{change.label}</strong><small>{change.path}</small><div><del>{change.before.slice(0, 180) || "—"}</del><ins>{change.after.slice(0, 180) || "—"}</ins></div></li>)}</ul> : <p>{locale === "ar" ? "لا توجد اختلافات بين الإصدارين." : locale === "ru" ? "Между версиями нет различий." : "No differences were found between these versions."}</p>}{restoreChanges.length > 8 && <small>{locale === "ar" ? `يعرض 8 من ${restoreChanges.length} تغييرات.` : locale === "ru" ? `Показано 8 из ${restoreChanges.length} изменений.` : `Showing 8 of ${restoreChanges.length} changes.`}</small>}</> : <p>{locale === "ar" ? "لا تتوفر لقطة الإصدار في بيانات المعاينة. سيظل الخادم يتحقق من وجود الإصدار وصحة النسخة ورقم الإصدار الحالي قبل تنفيذ الاستعادة." : locale === "ru" ? "Снимок версии недоступен для предварительного просмотра. Сервер всё равно проверит наличие версии, целостность снимка и актуальный номер версии перед восстановлением." : "The snapshot is unavailable for preview. The server will still validate the source version, snapshot integrity, and current version before restoring."}</p>}
                <div className="qam-cms-restore-preflight-actions"><button type="button" disabled={isBusy || !restoreDocument || restoreChanges.length === 0} onClick={exportRestorePreflight}>{locale === "ar" ? "تصدير تقرير الفروقات" : locale === "ru" ? "Экспорт отчёта различий" : "Export impact report"}</button><button type="button" disabled={isBusy || dirty || currentStatus === "archived"} onClick={() => { const version = restoreVersionCandidate; if (version === null) return; void run(async () => { await session.restoreVersion(version); setRestoreVersionCandidate(null); }); }}>{locale === "ar" ? "تأكيد الاستعادة" : locale === "ru" ? "Подтвердить восстановление" : "Confirm restore"}</button><button type="button" disabled={isBusy} onClick={() => setRestoreVersionCandidate(null)}>{locale === "ar" ? "إلغاء" : locale === "ru" ? "Отмена" : "Cancel"}</button></div>
              </div>}
              {snapshot.detail?.versions.length ? <ol>{snapshot.detail.versions.map((entry, index) => {
                const value = entry as { version?: number; createdAt?: string; created_at?: string; createdBy?: string; snapshot?: CmsContentDocument; document?: CmsContentDocument };
                const version = value.version ?? value.snapshot?.version ?? value.document?.version;
                const versionDate = value.createdAt ?? value.created_at;
                const versionStatus = value.snapshot?.status ?? value.document?.status;
                return <li key={version ?? index}><div className="qam-cms-history-entry-meta"><strong>v{version ?? "—"}</strong><time>{versionDate ? formatAuditDate(versionDate, locale) : "—"}</time><small>{value.createdBy ? (locale === "ar" ? "بواسطة " : locale === "ru" ? "Автор: " : "By ") + value.createdBy : ""}{versionStatus ? " · " + statusLabel(versionStatus) : ""}</small></div>
                  {version && <div className="qam-cms-history-actions">
                    <button type="button" disabled={isBusy || dirty || currentStatus === "archived"} aria-pressed={restoreVersionCandidate === version} onClick={() => setRestoreVersionCandidate(restoreVersionCandidate === version ? null : version)}>{t.restoreVersion}</button>
                    {(value.snapshot || value.document) && <button type="button" aria-pressed={compareVersion === version} disabled={isBusy} onClick={() => setCompareVersion(compareVersion === version ? null : version)}>{t.compare}</button>}
                  </div>}</li>;
              })}</ol> : <p>{locale === "ar" ? "لا توجد لقطات إصدارات محفوظة لهذا المستند." : locale === "ru" ? "Для этого документа нет сохранённых снимков версий." : "No saved version snapshots are available for this document."}</p>}
            </section>
            <section className="qam-cms-unified-activity">
              <div className="qam-cms-unified-activity-heading"><div><h3>{locale === "ar" ? "مركز النشاط الموحد" : locale === "ru" ? "Единая лента активности" : "Unified activity center"}</h3><p>{locale === "ar" ? "يجمع سجل المستند الحالي مع نتائج آخر عملية جماعية." : locale === "ru" ? "Объединяет историю документа и результаты последней массовой операции." : "Combines this document’s audit trail with the latest bulk execution report."}</p></div><button type="button" onClick={exportUnifiedCmsActivity} disabled={!unifiedCmsActivity.length}>{locale === "ar" ? "تصدير السجل" : locale === "ru" ? "Экспорт ленты" : "Export activity"}</button></div>
              <div className="qam-cms-unified-activity-summary" aria-live="polite">
                <span>{locale === "ar" ? "المعروض" : locale === "ru" ? "Показано" : "Visible"} <strong>{Math.min(activityLimit, unifiedCmsActivity.length)}</strong> / {unifiedCmsActivity.length}</span>
                <span>{locale === "ar" ? "سجل المستند" : locale === "ru" ? "История" : "Audit"} <strong>{auditEntries.length}</strong></span>
                <span>{locale === "ar" ? "إصدارات قابلة للمقارنة" : locale === "ru" ? "Версии для сравнения" : "Comparable versions"} <strong>{comparableActivityCount}</strong></span>
                <span>{locale === "ar" ? "ناجحة" : locale === "ru" ? "Успешно" : "Completed"} <strong>{bulkRunReport?.rows.filter((row) => row.outcome === "completed").length ?? 0}</strong></span>
                <span>{locale === "ar" ? "متخطاة" : locale === "ru" ? "Пропущено" : "Skipped"} <strong>{bulkRunReport?.rows.filter((row) => row.outcome === "skipped").length ?? 0}</strong></span>
                <span>{locale === "ar" ? "فاشلة" : locale === "ru" ? "Ошибки" : "Failed"} <strong>{bulkRunReport?.rows.filter((row) => row.outcome === "failed").length ?? 0}</strong></span>
              </div>
              <div className="qam-cms-unified-activity-filters">
                <input type="search" value={activityQuery} onChange={(event) => setActivityQuery(event.target.value)} placeholder={locale === "ar" ? "ابحث بالحدث أو المستند أو التفاصيل…" : locale === "ru" ? "Поиск по событию, документу или деталям…" : "Search event, document or details…"} aria-label={locale === "ar" ? "بحث النشاط الموحد" : locale === "ru" ? "Поиск активности" : "Search unified activity"}/>
                <select value={activityOutcomeFilter} onChange={(event) => setActivityOutcomeFilter(event.target.value as typeof activityOutcomeFilter)} aria-label={locale === "ar" ? "نوع الحدث" : locale === "ru" ? "Тип события" : "Event type"}>
                  <option value="all">{locale === "ar" ? "كل الأحداث" : locale === "ru" ? "Все события" : "All events"}</option>
                  <option value="activity">{locale === "ar" ? "سجل المستند" : locale === "ru" ? "История документа" : "Document audit"}</option>
                  <option value="completed">{locale === "ar" ? "عمليات ناجحة" : locale === "ru" ? "Успешные" : "Completed"}</option>
                  <option value="skipped">{locale === "ar" ? "عمليات متخطاة" : locale === "ru" ? "Пропущенные" : "Skipped"}</option>
                  <option value="failed">{locale === "ar" ? "عمليات فاشلة" : locale === "ru" ? "Ошибки" : "Failed"}</option>
                </select>
                <button type="button" onClick={() => { setActivityQuery(""); setActivityOutcomeFilter("all"); setActivityLimit(40); }}>{locale === "ar" ? "مسح المرشحات" : locale === "ru" ? "Сбросить фильтры" : "Clear filters"}</button>
              </div>
              {unifiedCmsActivity.length ? <ol>{unifiedCmsActivity.slice(0, activityLimit).map((entry) => {
                const hasComparableVersion = entry.outcome === "activity" && entry.documentId === selected?.id && entry.compareVersion !== undefined && snapshot.detail?.versions.some((versionEntry) => {
                  const value = versionEntry as { version?: number; snapshot?: CmsContentDocument; document?: CmsContentDocument };
                  return (value.version ?? value.snapshot?.version ?? value.document?.version) === entry.compareVersion && Boolean(value.snapshot || value.document);
                });
                return <li key={entry.id}><div><strong>{entry.title}</strong><small>{entry.documentId || "—"} · {entry.detail}</small></div><time>{entry.occurredAt ? formatAuditDate(entry.occurredAt, locale) : "—"}</time>{hasComparableVersion && <button type="button" disabled={isBusy} onClick={() => setCompareVersion(compareVersion === entry.compareVersion ? null : entry.compareVersion!)} aria-pressed={compareVersion === entry.compareVersion}>{locale === "ar" ? "مقارنة الإصدار" : locale === "ru" ? "Сравнить версию" : "Compare version"} · v{entry.compareVersion}</button>}{entry.documentId && entry.documentId !== selected?.id && <button type="button" onClick={() => navigateAway(() => { void run(() => session.select(entry.documentId)); })}>{locale === "ar" ? "فتح المستند" : locale === "ru" ? "Открыть" : "Open document"}</button>}</li>;
              })}</ol> : <p>{t.noHistory}</p>}
              {unifiedCmsActivity.length > activityLimit && <div className="qam-cms-translation-workload-more"><span>{locale === "ar" ? "المعروض " + activityLimit + " من " + unifiedCmsActivity.length : locale === "ru" ? "Показано " + activityLimit + " из " + unifiedCmsActivity.length : "Showing " + activityLimit + " of " + unifiedCmsActivity.length}</span><button type="button" onClick={() => setActivityLimit((current) => Math.min(current + 40, unifiedCmsActivity.length))}>{locale === "ar" ? "عرض 40 حدثاً إضافياً" : locale === "ru" ? "Показать ещё 40" : "Show 40 more"}</button><button type="button" onClick={() => setActivityLimit(unifiedCmsActivity.length)}>{locale === "ar" ? "عرض الكل" : locale === "ru" ? "Показать все" : "Show all"}</button></div>}
            </section>
            <section><h3>{t.audit}</h3>
              {auditEntries.length > 0 && <div className="qam-cms-audit-controls">
                <input type="search" value={auditLogQuery} onChange={(event) => setAuditLogQuery(event.target.value)} placeholder={locale === "ar" ? "ابحث في النشاط…" : locale === "ru" ? "Поиск по активности…" : "Search activity…"} aria-label={locale === "ar" ? "بحث سجل النشاط" : locale === "ru" ? "Поиск журнала активности" : "Search activity log"} />
                <select value={auditActionFilter} onChange={(event) => setAuditActionFilter(event.target.value)} aria-label={locale === "ar" ? "تصفية نوع النشاط" : locale === "ru" ? "Фильтр действий" : "Filter activity type"}>
                  <option value="all">{t.all} ({auditEntries.length})</option>{auditActions.map((value) => <option key={value} value={value}>{auditActionLabels[locale][value] ?? value}</option>)}
                </select>
                <span>{visibleAuditEntries.length} / {auditEntries.length}</span>
                <button type="button" className="qam-cms-secondary" onClick={exportAuditEntries} disabled={!visibleAuditEntries.length}>{locale === "ar" ? "تصدير CSV" : locale === "ru" ? "Экспорт CSV" : "Export CSV"}</button><button type="button" className="qam-cms-secondary" onClick={() => { setAuditLogQuery(""); setAuditActionFilter("all"); setAuditLogLimit(50); }} disabled={!auditLogQuery && auditActionFilter === "all" && auditLogLimit === 50}>{locale === "ar" ? "مسح الفلاتر" : locale === "ru" ? "Сбросить фильтры" : "Clear filters"}</button>
              </div>}
              {visibleAuditEntries.length ? <ol className="qam-cms-audit-list">{visibleAuditEntries.slice(0, auditLogLimit).map((entry, index) => {
                const action = auditActionLabels[locale][entry.action ?? ""] ?? t.auditUnknownAction;
                const fromVersion = entry.previousVersion === null ? t.auditInitial : "v" + (entry.previousVersion ?? "—");
                const toVersion = "v" + (entry.nextVersion ?? "—");
                const importedAt = typeof entry.metadata?.importedAt === "string" ? entry.metadata.importedAt : undefined;
                return <li key={entry.id ?? (entry.resourceId ?? "audit") + "-" + String(entry.nextVersion ?? index)} className="qam-cms-audit-item">
                  <div className="qam-cms-audit-item-heading"><strong>{action}</strong><span>{t.auditVersion}: {fromVersion} → {toVersion}</span></div>
                  <time dateTime={entry.occurredAt}>{formatAuditDate(entry.occurredAt, locale)}</time>
                  <small>{t.auditActor}: {entry.actorId || t.auditUnknownActor}</small>
                  {entry.metadata?.source === "bulk_import" && <small>{t.auditSource}: {t.auditBulkImport}</small>}
                  {importedAt && <small>{t.auditImportedAt}: {formatAuditDate(importedAt, locale)}</small>}
                  {entry.requestId && <small title={entry.requestId}>{locale === "ar" ? "معرّف الطلب" : locale === "ru" ? "ID запроса" : "Request ID"}: {entry.requestId.length > 24 ? entry.requestId.slice(0, 24) + "…" : entry.requestId}</small>}
                  {entry.resourceId && <button type="button" className="qam-cms-audit-open-document" disabled={isBusy} onClick={() => openAuditDocument(entry.resourceId!)}>{locale === "ar" ? "فتح السجل" : locale === "ru" ? "Открыть запись" : "Open record"}</button>}
                </li>;
              })}</ol> : <p>{t.noHistory}</p>}
              {visibleAuditEntries.length > auditLogLimit && <div className="qam-cms-translation-workload-more"><span>{locale === "ar" ? "المعروض " + auditLogLimit + " من " + visibleAuditEntries.length : locale === "ru" ? "Показано " + auditLogLimit + " из " + visibleAuditEntries.length : "Showing " + auditLogLimit + " of " + visibleAuditEntries.length}</span><button type="button" onClick={() => setAuditLogLimit((current) => Math.min(current + 50, visibleAuditEntries.length))}>{locale === "ar" ? "عرض 50 سجلاً إضافياً" : locale === "ru" ? "Показать ещё 50" : "Show 50 more"}</button><button type="button" onClick={() => setAuditLogLimit(visibleAuditEntries.length)}>{locale === "ar" ? "عرض الكل" : locale === "ru" ? "Показать все" : "Show all"}</button></div>}
            </section>
          </div>
          {compareVersion !== null && compareDocument && <section className="qam-cms-version-diff" aria-label={t.compareWith}>
            <div className="qam-cms-version-diff-heading"><h3>{t.compareWith} v{compareVersion}</h3><span>{versionChanges.length} {t.changes}</span></div>
            {versionChanges.length > 0 && <>
              <div className="qam-cms-version-diff-toolbar">
                <label><span>{locale === "ar" ? "نوع التغيير" : locale === "ru" ? "Тип изменения" : "Change type"}</span>
                  <select value={versionDiffKind} onChange={(event) => setVersionDiffKind(event.target.value as typeof versionDiffKind)}>
                    <option value="all">{t.all} ({versionChanges.length})</option>
                    <option value="added">{t.added} ({versionDiffCounts.added})</option>
                    <option value="changed">{t.changed} ({versionDiffCounts.changed})</option>
                    <option value="removed">{t.removed} ({versionDiffCounts.removed})</option>
                  </select>
                </label>
                <label><span>{locale === "ar" ? "اللغة" : locale === "ru" ? "Язык" : "Language"}</span>
                  <select value={versionDiffLocale} onChange={(event) => setVersionDiffLocale(event.target.value as typeof versionDiffLocale)}>
                    <option value="all">{t.all}</option><option value="ar">العربية</option><option value="en">English</option><option value="ru">Русский</option>
                  </select>
                </label>
                <label className="qam-cms-version-diff-search"><span>{locale === "ar" ? "بحث في التغييرات" : locale === "ru" ? "Поиск изменений" : "Search changes"}</span>
                  <input value={versionDiffQuery} onChange={(event) => setVersionDiffQuery(event.target.value)} placeholder={locale === "ar" ? "الحقل أو النص…" : locale === "ru" ? "Поле или текст…" : "Field or text…"} />
                </label>
                <button type="button" onClick={() => { setVersionDiffKind("all"); setVersionDiffLocale("all"); setVersionDiffQuery(""); }}>{locale === "ar" ? "مسح" : locale === "ru" ? "Сбросить" : "Clear"}</button>
              </div>
              <div className="qam-cms-version-diff-export"><button type="button" disabled={!visibleVersionChanges.length} onClick={exportVersionDiff}>{locale === "ar" ? "تصدير التغييرات CSV" : locale === "ru" ? "Экспорт изменений CSV" : "Export changes CSV"}</button></div>
              <div className="qam-cms-version-diff-summary" aria-live="polite">
                <span>{t.added}: <strong>{versionDiffCounts.added}</strong></span><span>{t.changed}: <strong>{versionDiffCounts.changed}</strong></span><span>{t.removed}: <strong>{versionDiffCounts.removed}</strong></span><span>{locale === "ar" ? "المعروض" : locale === "ru" ? "Показано" : "Shown"}: <strong>{visibleVersionChanges.length}</strong></span>
              </div>
            </>}
            {visibleVersionChanges.length ? <ol>{visibleVersionChanges.map((change) => <li key={change.path} className={"is-" + change.kind}>
              <div className="qam-cms-version-diff-change-heading"><strong>{change.label}</strong><span>{change.locale?.toUpperCase() ?? "GLOBAL"} · {change.kind === "added" ? t.added : change.kind === "removed" ? t.removed : t.changed}</span>{Object.prototype.hasOwnProperty.call(editorTargetByField, change.path.split(".").length >= 3 && change.path.startsWith("translations.") ? change.path.split(".")[2] : change.path.split(".")[0]) && <button type="button" disabled={isBusy} onClick={() => openVersionChange(change)}>{locale === "ar" ? "فتح موضع التغيير" : locale === "ru" ? "Открыть поле" : "Open changed field"}</button>}</div>
              <div><del>{change.before || "—"}</del><ins>{change.after || "—"}</ins></div>
            </li>)}</ol> : <p>{versionChanges.length ? (locale === "ar" ? "لا توجد تغييرات تطابق عوامل التصفية." : locale === "ru" ? "Нет изменений, соответствующих фильтрам." : "No changes match these filters.") : t.noChanges}</p>}
          </section>}
        </> : <p className="qam-cms-empty">{snapshot.status === "loading" ? t.loading : t.noSelection}</p>}
      </section>
    </div>
  </main>;
}
