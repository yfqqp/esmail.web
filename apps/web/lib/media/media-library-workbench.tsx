"use client";

import { useEffect, useRef, useState } from "react";
import { MediaAssetInventory, type CmsMediaUsageSummary } from "./media-asset-inventory";
import { MEDIA_UPLOAD_MAX_BYTES, MEDIA_UPLOAD_MIME_TYPES } from "./media-upload-policy.mjs";
import { createMediaDraft, filterMediaDrafts, getMediaLibrarySummary, MEDIA_LIBRARY_MAX_ITEMS, removeMediaDraft, updateMediaDraft, createMediaMetadataManifest, mergeMediaTags } from "./media-library-model.mjs";
import { createMediaWorkspaceSnapshot, parseMediaWorkspaceBackup, mergeMediaWorkspaceBackup, MEDIA_WORKSPACE_STORAGE_KEY, MEDIA_WORKSPACE_MAX_BYTES } from "./media-library-workspace.mjs";
import { createMediaUploadSession } from "./media-library-upload-session.mjs";
import { loadMediaFiles, saveMediaFiles, removeMediaFiles, clearMediaFiles } from "./media-file-store.mjs";

type Locale = "ar" | "en" | "ru";
type MediaDraft = ReturnType<typeof createMediaDraft>;
type MediaFilter = "all" | "valid" | "invalid" | "missing-alt" | "uploaded" | "pending-upload";
type MediaSort = "newest" | "oldest" | "name" | "largest";
const DEFAULT_MEDIA_FOLDER = "Unsorted";
function parseTags(value: string) { const seen = new Set<string>(); return value.split(",").map((tag) => tag.trim().normalize("NFKC").normalize("NFC").slice(0, 32)).filter((tag) => { const key = tag.normalize("NFKC").normalize("NFC").toLowerCase(); if (!tag || seen.has(key)) return false; seen.add(key); return true; }).slice(0, 12); }
const messages = {
  ar: {
    title: "مكتبة الوسائط", subtitle: "جهّز صورك وراجع بياناتها قبل إضافتها إلى صفحات الموقع",
    preview: "تبقى الصور في مساحة العمل المحلية حتى تختار رفعها؛ الرفع يتم عبر الخادم بعد التحقق من الصلاحيات والملف.", localWorkspace: "مساحة عمل محلية", previewBadge: "معاينة", unsorted: "غير مصنّف", sessionUnit: "ملفاً في الجلسة", librarySection: "المكتبة", visualSection: "المعاينة", inspectorSection: "التفاصيل", footerWorkspace: "مساحة عمل الوسائط",
    choose: "اختر صوراً", drop: "أفلت الصور هنا أو اخترها من جهازك", selected: "تفاصيل الصورة",
    noFile: "لم تتم إضافة صور بعد", accepted: "الصيغ المدعومة", limit: "الحد الأقصى لكل صورة",
    upload: "رفع الصور", uploadSelected: "رفع الصور المحددة", batchUploading: "جارٍ رفع الصور المحددة…", batchDone: "اكتمل رفع الصور المحددة.", batchPartial: "اكتمل الرفع مع وجود ملفات تعذّر رفعها.", batchNone: "لا توجد صور محددة جاهزة للرفع.", blocked: "الرفع غير متاح في هذه الجلسة؛ سجّل الدخول بصلاحية إدارة الوسائط.", uploadReady: "الصورة جاهزة للرفع إلى Cloudinary بعد التحقق من الخادم.", uploadUnavailable: "ملف الصورة غير متاح في هذه الجلسة؛ أعد اختياره من جهازك.", uploading: "جارٍ رفع الصورة والتحقق منها…", uploadSuccess: "تم رفع الصورة والتحقق منها بنجاح.", uploaded: "تم رفعها", uploadFailed: "تعذّر رفع الصورة أو التحقق منها.",
    valid: "مطابقة للسياسة", invalid: "غير مقبولة", reset: "إزالة الصورة", name: "اسم الملف",
    type: "الصيغة", size: "الحجم", dimensions: "الأبعاد", alt: "النص البديل للصورة",
    altHint: "وصف قصير لقارئات الشاشة ومحركات البحث", titleField: "عنوان داخلي",
    titleHint: "اسم واضح يساعدك على العثور على الصورة لاحقاً", imagePreview: "معاينة الصورة",
    notImage: "تعذّرت معاينة هذا الملف كصورة", replaceImage: "استبدال ملف الصورة", downloadOriginal: "تنزيل الملف الأصلي", confirmReplace: "استبدال الملف سيغيّر الصورة الحالية مع الاحتفاظ ببياناتها التحريرية. هل تريد المتابعة؟", relinkImage: "إرفاق الملف الأصلي", relinkSuccess: "تمت استعادة الملف الأصلي وربطه بالصورة مع الحفاظ على بياناتها.", relinkInvalid: "الملف لا يطابق بيانات الصورة أو سياسة الملفات؛ لم تتغير المكتبة.", replaceInvalid: "الملف الجديد غير مقبول؛ لم تتغير الصورة الحالية.", replaceSuccess: "تم استبدال ملف الصورة مع الاحتفاظ ببياناتها التحريرية.", emptyAlt: "أضف نصاً بديلاً قبل استخدام الصورة في محتوى منشور",
    localRemovalScope: "الإزالة هنا تحذف النسخة المحلية من مساحة العمل في هذا المتصفح فقط؛ لا تحذف ملف Cloudinary ولا تغيّر مراجع المحتوى المنشور.", confirmRemoveOne: "إزالة هذه الصورة من مساحة العمل المحلية؟ لن يُحذف ملف Cloudinary ولن تتغير صفحات الموقع.", confirmRemoveSelected: "إزالة {count} صور من مساحة العمل المحلية؟ لن تُحذف ملفات Cloudinary ولن تتغير صفحات الموقع.", confirmClearAll: "إزالة كل الصور من مساحة العمل المحلية؟ هذا لا يحذف ملفات Cloudinary ولا يغيّر المحتوى المنشور.", localOnly: "تُحفظ البيانات الوصفية وملفات الصور في هذا المتصفح؛ نسخة JSON الاحتياطية تتضمن البيانات الوصفية فقط.", filePersistenceWarning: "تعذّر حفظ ملفات الصور محلياً؛ ستبقى متاحة حتى إغلاق هذه الجلسة فقط.", storageRecovery: "إعادة تهيئة مساحة العمل التالفة", storageRecovered: "تمت تهيئة مساحة العمل المحلية من جديد.", bytes: "بايت",
    ready: "جاهزة للمعاينة", fileInput: "اختيار ملفات صور", search: "ابحث باسم الملف أو العنوان أو النص البديل",
    all: "كل الصور", validOnly: "مطابقة للسياسة", invalidOnly: "تحتاج مراجعة", newest: "الأحدث أولاً",
    oldest: "الأقدم أولاً", nameAsc: "الاسم أ–ي", largest: "الأكبر حجماً", count: "صور في مساحة العمل",
    total: "إجمالي الحجم", clearAll: "إزالة الكل", remove: "إزالة", chooseOne: "اختر صورة لعرض تفاصيلها",
    invalidReason: "سبب الرفض", unsupported: "صيغة غير مدعومة", sizeError: "الحجم خارج الحد المسموح",
    fileError: "بيانات الملف غير صحيحة", maxItems: "يمكن إضافة 24 صورة كحد أقصى في الجلسة الواحدة",
    select: "تحديد", selectVisible: "تحديد الظاهر", deselectVisible: "إلغاء تحديد الظاهر", removeSelected: "إزالة المحدد", queue: "قائمة الصور", status: "الحالة", sort: "ترتيب الصور", modified: "آخر تعديل", validCount: "مقبولة", invalidCount: "تحتاج مراجعة", noResults: "لا توجد نتائج مطابقة", exportAll: "تصدير بيانات الصور", exportSelected: "تصدير المحدد", missingAlt: "صور بلا نص بديل", missingAltOnly: "بلا نص بديل", uploadedOnly: "رُفعت في هذه الجلسة", pendingUploadOnly: "لم تُرفع بعد", uploadedCount: "مرفوعة", pendingUploadCount: "بانتظار الرفع", clearFilters: "مسح عوامل التصفية", resultsCount: "صورة معروضة", altCoverage: "تغطية النص البديل", saved: "تم الحفظ تلقائياً", restored: "تم استرجاع بيانات مساحة العمل", backup: "تصدير نسخة احتياطية", importBackup: "استيراد نسخة احتياطية", backupHelp: "تُحفظ البيانات الوصفية وملفات الصور في هذا المتصفح؛ نسخة JSON الاحتياطية تتضمن البيانات الوصفية فقط.", backupError: "تعذّر قراءة النسخة الاحتياطية أو التحقق منها.", confirmReplaceBackup: "استبدال مساحة العمل بالنسخة الاحتياطية سيزيل بيانات الصور المحلية الحالية. هل تريد المتابعة؟", confirmRecoverWorkspace: "إعادة التهيئة ستحذف بيانات مساحة العمل المحلية التالفة. هل تريد المتابعة؟", folder: "المجلد", tags: "الوسوم", folderFilter: "كل المجلدات", folderHint: "اسم مجلد لتنظيم الوسائط", tagsHint: "افصل الوسوم بفواصل", bulkFolder: "مجلد المحدد", bulkTags: "إضافة وسوم للمحدد", applyBulk: "تطبيق على المحدد", bulkFolderHint: "اسم المجلد الجديد", bulkTagsHint: "وسوم تضاف للصور المحددة", folderRename: "إعادة تسمية المجلد", folderRenameHint: "الاسم الجديد للمجلد", renameFolderAction: "إعادة تسمية", folderMoveToDefault: "حذف المجلد ونقل صوره إلى غير مصنف", confirmMoveFolder: "سيتم نقل جميع صور هذا المجلد إلى غير مصنف. هل تريد المتابعة؟", confirmRemoveTag: "سيتم حذف هذا الوسم من جميع الصور التي تستخدمه. هل تريد المتابعة؟", folderManager: "إدارة المجلد المحدد", folderRenameError: "اختر مجلداً موجوداً واكتب اسماً جديداً", tagFilter: "كل الوسوم", tagManager: "إدارة الوسم المحدد", tagRenameHint: "اسم الوسم الجديد", renameTag: "إعادة تسمية الوسم", removeTag: "حذف الوسم من كل الصور", tagRenameError: "اكتب اسماً صالحاً للوسم", mergeBackup: "دمج نسخة احتياطية", mergeSuccess: "تم دمج بيانات النسخة الاحتياطية دون حذف بياناتك الحالية", mergeSummary: "أضيفت", mergeSkipped: "مكررات تم تجاوزها", scanDuplicates: "فحص التطابق الحقيقي", scanningDuplicates: "جارٍ فحص الملفات…", duplicatesFound: "مجموعات ملفات متطابقة تماماً", noDuplicates: "لم يتم العثور على ملفات متطابقة", duplicateFilter: "ملفات متطابقة فقط", duplicateGroup: "تحديد الملفات المتطابقة", scanUnavailable: "تعذّر فحص بعض الملفات المحلية؛ أعد اختيارها إذا أردت فحصها.", scannedFiles: "ملفاً تم فحصه", reviewFilter: "مراجعة البيانات", reviewAll: "كل الصور", reviewNeeded: "تحتاج مراجعة", reviewMissingAlt: "نص بديل مفقود", reviewMissingTitle: "عنوان مفقود", reviewNoTags: "بلا وسوم", reviewLarge: "أكبر من 5 MB", reviewSummary: "مؤشرات جودة البيانات", reviewExport: "تصدير تقرير المراجعة CSV", reviewIssues: "ملاحظات", issueAlt: "نص بديل مفقود", issueTitle: "عنوان مفقود", issueTags: "بلا وسوم", issueLarge: "ملف كبير", issueDimensions: "الأبعاد غير معروفة", reviewNone: "لا توجد ملاحظات جودة لهذه الصور."
  },
  en: {
    title: "Media library", subtitle: "Prepare images and review their details before adding them to site pages",
    preview: "Images stay in this local workspace until you choose to upload; uploads pass through server-side permission and file verification.", localWorkspace: "LOCAL WORKSPACE", previewBadge: "PREVIEW", unsorted: "Unsorted", sessionUnit: "files / session", librarySection: "LIBRARY", visualSection: "VISUAL", inspectorSection: "INSPECTOR", footerWorkspace: "MEDIA WORKSPACE",
    choose: "Choose images", drop: "Drop images here or browse your device", selected: "Image details",
    noFile: "No images added yet", accepted: "Accepted formats", limit: "Maximum per image",
    upload: "Upload images", uploadSelected: "Upload selected images", batchUploading: "Uploading selected images…", batchDone: "Selected image upload completed.", batchPartial: "Upload completed with some files failing.", batchNone: "No selected images are ready to upload.", blocked: "Uploading is unavailable in this session. Sign in with media-management permission.", uploadReady: "The image is ready for server-verified upload to Cloudinary.", uploadUnavailable: "The image bytes are not available in this session. Choose the file again.", uploading: "Uploading and verifying the image…", uploadSuccess: "The image was uploaded and verified.", uploaded: "Uploaded", uploadFailed: "The image could not be uploaded or verified.",
    valid: "Policy compliant", invalid: "Rejected", reset: "Remove image", name: "File name",
    type: "Format", size: "Size", dimensions: "Dimensions", alt: "Image alternative text",
    altHint: "A concise description for screen readers and search engines", titleField: "Internal title",
    titleHint: "A clear name to help find this image later", imagePreview: "Image preview",
    notImage: "This file could not be previewed as an image", replaceImage: "Replace image file", downloadOriginal: "Download original", confirmReplace: "Replacing this file will change the current image while keeping its editorial metadata. Continue?", relinkImage: "Relink original file", relinkSuccess: "Original file restored and linked while preserving image metadata.", relinkInvalid: "The file does not match the image or file policy; the library was not changed.", replaceInvalid: "The replacement file is not accepted; the current image was kept.", replaceSuccess: "Image file replaced; its editorial metadata was preserved.", emptyAlt: "Add alternative text before using this image in published content",
    localRemovalScope: "Removal here only clears the local copy from this browser workspace; it does not delete the Cloudinary asset or change published content references.", confirmRemoveOne: "Remove this image from the local workspace? The Cloudinary file and website pages will not be changed.", confirmRemoveSelected: "Remove {count} images from the local workspace? Cloudinary files and website pages will not be changed.", confirmClearAll: "Remove every image from the local workspace? This does not delete Cloudinary files or change published content.",     localOnly: "Metadata and original image files are stored in this browser; portable JSON backups contain metadata only.", filePersistenceWarning: "Image files could not be stored locally; they remain available only for this session.", storageRecovery: "Reset the corrupted local workspace", storageRecovered: "The local workspace has been initialized again.", bytes: "bytes",
    ready: "Ready for preview", fileInput: "Choose image files", search: "Search file name, title or alternative text",
    all: "All images", validOnly: "Policy compliant", invalidOnly: "Needs review", newest: "Newest first",
    oldest: "Oldest first", nameAsc: "Name A–Z", largest: "Largest first", count: "images in workspace",
    total: "Total size", clearAll: "Remove all", remove: "Remove", chooseOne: "Choose an image to inspect its details",
    invalidReason: "Rejection reason", unsupported: "Unsupported format", sizeError: "File size is outside the allowed limit",
    fileError: "Invalid file metadata", maxItems: "You can add up to 24 images per session",
    select: "Select", selectVisible: "Select visible", deselectVisible: "Deselect visible", removeSelected: "Remove selected", queue: "Image queue", status: "Status", sort: "Sort images", modified: "Last modified", validCount: "accepted", invalidCount: "need review", noResults: "No matching images", exportAll: "Export image metadata", exportSelected: "Export selected", missingAlt: "images missing alt text", missingAltOnly: "Missing alt text", uploadedOnly: "Uploaded this session", pendingUploadOnly: "Not uploaded yet", uploadedCount: "uploaded", pendingUploadCount: "pending upload", clearFilters: "Clear filters", resultsCount: "images shown", altCoverage: "Alt-text coverage", saved: "Saved automatically", restored: "Workspace metadata restored", backup: "Export workspace backup", importBackup: "Import workspace backup", backupHelp: "Metadata and original image files are stored in this browser; portable JSON backups contain metadata only.", backupError: "The backup could not be read or validated.", confirmReplaceBackup: "Replacing the workspace with this backup will remove the current local image data. Continue?", confirmRecoverWorkspace: "Reinitializing will remove the corrupted local workspace data. Continue?", folder: "Folder", tags: "Tags", folderFilter: "All folders", folderHint: "A folder name for organizing media", tagsHint: "Separate tags with commas", bulkFolder: "Selected folder", bulkTags: "Add tags to selected", applyBulk: "Apply to selected", bulkFolderHint: "New folder name", bulkTagsHint: "Tags to add to selected images", folderRename: "Rename folder", folderRenameHint: "New folder name", renameFolderAction: "Rename", folderMoveToDefault: "Delete folder and move its images to Unsorted", confirmMoveFolder: "All images in this folder will be moved to Unsorted. Continue?", confirmRemoveTag: "This tag will be removed from every image that uses it. Continue?", folderManager: "Manage selected folder", folderRenameError: "Choose an existing folder and enter a new name", tagFilter: "All tags", tagManager: "Manage selected tag", tagRenameHint: "New tag name", renameTag: "Rename tag", removeTag: "Remove tag from all images", tagRenameError: "Enter a valid tag name", mergeBackup: "Merge backup", mergeSuccess: "Backup metadata merged without removing your current workspace", mergeSummary: "Added", mergeSkipped: "duplicates skipped", scanDuplicates: "Scan exact duplicates", scanningDuplicates: "Scanning files…", duplicatesFound: "exact duplicate groups found", noDuplicates: "No exact duplicate files found", duplicateFilter: "Exact duplicates only", duplicateGroup: "Select exact matches", scanUnavailable: "Some local files could not be scanned; reselect them if you want to include them.", scannedFiles: "files scanned", reviewFilter: "Metadata review", reviewAll: "All images", reviewNeeded: "Needs review", reviewMissingAlt: "Missing alt text", reviewMissingTitle: "Missing title", reviewNoTags: "No tags", reviewLarge: "Over 5 MB", reviewSummary: "Metadata quality signals", reviewExport: "Export review report CSV", reviewIssues: "Issues", issueAlt: "Missing alt text", issueTitle: "Missing title", issueTags: "No tags", issueLarge: "Large file", issueDimensions: "Dimensions unknown", reviewNone: "No metadata quality issues for these images."
  },
  ru: {
    title: "Медиатека", subtitle: "Подготовьте изображения и проверьте их перед добавлением на страницы сайта",
    preview: "Изображения остаются в локальной рабочей области, пока вы не выберете загрузку; сервер проверяет права и файл.", localWorkspace: "ЛОКАЛЬНАЯ РАБОЧАЯ ОБЛАСТЬ", previewBadge: "ПРЕДПРОСМОТР", unsorted: "Без папки", sessionUnit: "файлов за сеанс", librarySection: "МЕДИАТЕКА", visualSection: "ПРЕДПРОСМОТР", inspectorSection: "СВЕДЕНИЯ", footerWorkspace: "МЕДИАБИБЛИОТЕКА",
    choose: "Выбрать изображения", drop: "Перетащите изображения сюда или выберите на устройстве", selected: "Сведения об изображении",
    noFile: "Изображения ещё не добавлены", accepted: "Поддерживаемые форматы", limit: "Максимум для одного файла",
    upload: "Загрузить изображения", uploadSelected: "Загрузить выбранные изображения", batchUploading: "Загрузка выбранных изображений…", batchDone: "Загрузка выбранных изображений завершена.", batchPartial: "Загрузка завершена, но некоторые файлы не удалось отправить.", batchNone: "Нет выбранных изображений, готовых к загрузке.", blocked: "Загрузка недоступна в этом сеансе. Войдите с правом управления медиа.", uploadReady: "Изображение готово к загрузке в Cloudinary после проверки сервером.", uploadUnavailable: "Файл недоступен в этом сеансе. Выберите его на устройстве ещё раз.", uploading: "Загрузка и проверка изображения…", uploadSuccess: "Изображение загружено и проверено.", uploaded: "Загружено", uploadFailed: "Не удалось загрузить или проверить изображение.",
    valid: "Соответствует требованиям", invalid: "Отклонено", reset: "Удалить изображение", name: "Имя файла",
    type: "Формат", size: "Размер", dimensions: "Размеры", alt: "Альтернативный текст",
    altHint: "Краткое описание для программ чтения с экрана и поисковых систем", titleField: "Внутреннее название",
    titleHint: "Понятное имя, чтобы позже найти изображение", imagePreview: "Предпросмотр изображения",
    notImage: "Не удалось показать этот файл как изображение", replaceImage: "Заменить файл изображения", downloadOriginal: "Скачать оригинал", confirmReplace: "Замена файла изменит текущее изображение, сохранив редакционные метаданные. Продолжить?", relinkImage: "Привязать исходный файл", relinkSuccess: "Исходный файл восстановлен, метаданные изображения сохранены.", relinkInvalid: "Файл не соответствует изображению или требованиям; медиатека не изменена.", replaceInvalid: "Новый файл не принят; текущее изображение сохранено.", replaceSuccess: "Файл изображения заменён, редакционные метаданные сохранены.", emptyAlt: "Добавьте альтернативный текст перед публикацией изображения",
    localRemovalScope: "Удаление здесь очищает только локальную копию в этом браузере; файл Cloudinary и ссылки опубликованного контента не меняются.", confirmRemoveOne: "Удалить это изображение из локальной медиатеки? Файл Cloudinary и страницы сайта останутся без изменений.", confirmRemoveSelected: "Удалить {count} изображений из локальной медиатеки? Файлы Cloudinary и страницы сайта не изменятся.", confirmClearAll: "Удалить все изображения из локальной медиатеки? Файлы Cloudinary и опубликованный контент не будут изменены.",     localOnly: "Метаданные и исходные изображения хранятся в этом браузере; резервная копия JSON содержит только метаданные.", filePersistenceWarning: "Не удалось сохранить файлы изображений локально; они доступны только до закрытия сеанса.", storageRecovery: "Сбросить повреждённую рабочую область", storageRecovered: "Локальная рабочая область создана заново.", bytes: "байт",
    ready: "Готово к просмотру", fileInput: "Выбрать файлы изображений", search: "Поиск по имени, названию или альтернативному тексту",
    all: "Все изображения", validOnly: "Соответствует требованиям", invalidOnly: "Требует проверки", newest: "Сначала новые",
    oldest: "Сначала старые", nameAsc: "По имени А–Я", largest: "Сначала большие", count: "изображений в рабочей области",
    total: "Общий размер", clearAll: "Удалить все", remove: "Удалить", chooseOne: "Выберите изображение для просмотра сведений",
    invalidReason: "Причина отклонения", unsupported: "Формат не поддерживается", sizeError: "Размер файла превышает допустимый предел",
    fileError: "Некорректные данные файла", maxItems: "За один сеанс можно добавить не более 24 изображений",
    select: "Выбрать", selectVisible: "Выбрать видимые", deselectVisible: "Снять выделение с видимых", removeSelected: "Удалить выбранное", queue: "Список изображений", status: "Статус", sort: "Сортировка изображений", modified: "Изменён", validCount: "принято", invalidCount: "нужна проверка", noResults: "Нет подходящих изображений", exportAll: "Экспорт метаданных", exportSelected: "Экспорт выбранного", missingAlt: "изображений без alt-текста", missingAltOnly: "Без alt-текста", uploadedOnly: "Загружено в этой сессии", pendingUploadOnly: "Ещё не загружено", uploadedCount: "загружено", pendingUploadCount: "ожидает загрузки", clearFilters: "Сбросить фильтры", resultsCount: "изображений показано", altCoverage: "Заполнение alt-текста", saved: "Сохранено автоматически", restored: "Метаданные восстановлены", backup: "Экспорт резервной копии", importBackup: "Импорт резервной копии", backupHelp: "Метаданные и исходные изображения хранятся в этом браузере; резервная копия JSON содержит только метаданные.", backupError: "Не удалось прочитать или проверить резервную копию.", confirmReplaceBackup: "Замена рабочей области резервной копией удалит текущие локальные данные изображений. Продолжить?", confirmRecoverWorkspace: "Повторная инициализация удалит повреждённые локальные данные рабочей области. Продолжить?", folder: "Папка", tags: "Теги", folderFilter: "Все папки", folderHint: "Название папки для организации медиа", tagsHint: "Разделяйте теги запятыми", bulkFolder: "Папка выбранных", bulkTags: "Добавить теги выбранным", applyBulk: "Применить к выбранным", bulkFolderHint: "Новое имя папки", bulkTagsHint: "Теги для выбранных изображений", folderRename: "Переименовать папку", folderRenameHint: "Новое имя папки", renameFolderAction: "Переименовать", folderMoveToDefault: "Удалить папку и переместить изображения в «Без папки»", confirmMoveFolder: "Все изображения из этой папки будут перемещены в «Без папки». Продолжить?", confirmRemoveTag: "Этот тег будет удалён у всех изображений, где он используется. Продолжить?", folderManager: "Управление выбранной папкой", folderRenameError: "Выберите существующую папку и введите новое имя", tagFilter: "Все теги", tagManager: "Управление выбранным тегом", tagRenameHint: "Новое название тега", renameTag: "Переименовать тег", removeTag: "Удалить тег у всех изображений", tagRenameError: "Введите корректное название тега", mergeBackup: "Объединить резервную копию", mergeSuccess: "Данные объединены без удаления текущей рабочей области", mergeSummary: "Добавлено", mergeSkipped: "дубликатов пропущено", scanDuplicates: "Поиск точных дубликатов", scanningDuplicates: "Проверка файлов…", duplicatesFound: "групп точных дубликатов", noDuplicates: "Точные дубликаты не найдены", duplicateFilter: "Только точные дубликаты", duplicateGroup: "Выбрать точные совпадения", scanUnavailable: "Некоторые локальные файлы не удалось проверить; выберите их заново для проверки.", scannedFiles: "файлов проверено", reviewFilter: "Проверка метаданных", reviewAll: "Все изображения", reviewNeeded: "Требуют проверки", reviewMissingAlt: "Нет alt-текста", reviewMissingTitle: "Нет заголовка", reviewNoTags: "Без тегов", reviewLarge: "Более 5 МБ", reviewSummary: "Показатели качества метаданных", reviewExport: "Экспорт отчёта CSV", reviewIssues: "Замечания", issueAlt: "Нет alt-текста", issueTitle: "Нет заголовка", issueTags: "Без тегов", issueLarge: "Большой файл", issueDimensions: "Размеры неизвестны", reviewNone: "Для этих изображений замечаний по метаданным нет."
  }
} as const;

function formatBytes(bytes: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar" : locale === "ru" ? "ru-RU" : "en", {
    style: "unit", unit: "megabyte", maximumFractionDigits: 2
  }).format(bytes / (1024 * 1024));
}

function rejectionReason(reason: MediaDraft["reason"], t: typeof messages[Locale]) {
  if (reason === "unsupported_type") return t.unsupported;
  if (reason === "invalid_size") return t.sizeError;
  return t.fileError;
}

type MediaUploadClient = { upload(file: File): Promise<unknown> };

export function MediaLibraryWorkbench({ locale, uploadClient, cmsMediaUsage = [] }: { locale: Locale; uploadClient?: MediaUploadClient; cmsMediaUsage?: CmsMediaUsageSummary[] | null }) {
  const t = messages[locale];
  const inputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const relinkInputRef = useRef<HTMLInputElement>(null);
  const objectUrls = useRef(new Set<string>());
  const sourceFiles = useRef(new Map<string, File>());
  const duplicateScanGeneration = useRef(0);
  const activeIdRef = useRef<string | null>(null);
  const uploadSession = useRef(createMediaUploadSession());
  const [uploadedVersion, setUploadedVersion] = useState(0);
  const assetsRef = useRef<MediaDraft[]>([]);
  const nextId = useRef(0);
  const [assets, setAssets] = useState<MediaDraft[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MediaFilter>("all");
  const [reviewFilter, setReviewFilter] = useState<"all" | "needs-review" | "missing-alt" | "missing-title" | "no-tags" | "large">("all");
  const [sort, setSort] = useState<MediaSort>("newest");
  const [folderFilter, setFolderFilter] = useState("all");
  const [bulkFolder, setBulkFolder] = useState("");
  const [bulkTags, setBulkTags] = useState("");
  const [folderRename, setFolderRename] = useState("");
  const [folderManagerMessage, setFolderManagerMessage] = useState("");
  const [tagFilter, setTagFilter] = useState("all");
  const [tagRename, setTagRename] = useState("");
  const [tagManagerMessage, setTagManagerMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const [limitMessage, setLimitMessage] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [duplicateGroups, setDuplicateGroups] = useState<string[][]>([]);
  const [duplicateOnly, setDuplicateOnly] = useState(false);
  const [duplicateScanState, setDuplicateScanState] = useState<"idle" | "scanning" | "done" | "partial" | "error">("idle");
  const [duplicateScannedCount, setDuplicateScannedCount] = useState(0);
  const [duplicateScanTotal, setDuplicateScanTotal] = useState(0);
  const [storageReady, setStorageReady] = useState(false);
  const [storageWritable, setStorageWritable] = useState(false);
  const [storageRecoveryRequired, setStorageRecoveryRequired] = useState(false);
  const backupImportRef = useRef(false);
  const [backupImporting, setBackupImporting] = useState(false);
  const [workspaceStatus, setWorkspaceStatus] = useState<"saved" | "restored" | "merged" | "error" | "">("");
  const [workspaceFeedback, setWorkspaceFeedback] = useState("");
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [uploadMessage, setUploadMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function restoreWorkspace() {
      try {
        const stored = window.localStorage.getItem(MEDIA_WORKSPACE_STORAGE_KEY);
        let restored: MediaDraft[] = stored ? parseMediaWorkspaceBackup(stored) as MediaDraft[] : [];
        if (restored.length) {
          try {
            const files = await loadMediaFiles(restored.map((asset) => asset.id));
            if (cancelled) return;
            restored = restored.map((asset) => {
              const storedBlob = files.get(asset.id);
              if (!storedBlob) return asset;
              const file = new File([storedBlob], asset.name, { type: asset.mimeType, lastModified: asset.lastModified });
              sourceFiles.current.set(asset.id, file);
              const previewUrl = asset.valid ? URL.createObjectURL(file) : null;
              if (previewUrl) objectUrls.current.add(previewUrl);
              return Object.freeze({ ...asset, previewUrl });
            });
          } catch {
            // Metadata remains recoverable even if this browser cannot open IndexedDB.
          }
        }
        if (cancelled) return;
        if (restored.length) {
          assetsRef.current = restored;
          setAssets(restored);
          setActiveId(restored[0]?.id ?? null);
          activeIdRef.current = restored[0]?.id ?? null;
          const numericIds = restored.map((asset) => Number(asset.id.replace(/^media-/, ""))).filter(Number.isSafeInteger);
          nextId.current = Math.max(0, ...numericIds);
          setWorkspaceStatus("restored");
        }
        setStorageWritable(true);
      } catch {
        if (!cancelled) {
          setWorkspaceStatus("error");
          setStorageRecoveryRequired(true);
        }
      } finally {
        if (!cancelled) setStorageReady(true);
      }
    }
    void restoreWorkspace();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!storageReady || !storageWritable) return;
    try {
      const snapshot = createMediaWorkspaceSnapshot(assets);
      window.localStorage.setItem(MEDIA_WORKSPACE_STORAGE_KEY, JSON.stringify(snapshot));
      setWorkspaceStatus("saved");
    } catch {
      setWorkspaceStatus("error");
    }
  }, [assets, storageReady, storageWritable]);

  useEffect(() => () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current.clear();
  }, []);


  const active = assets.find((asset) => asset.id === activeId) ?? null;
  const folderOptions = [...new Set(assets.map((asset) => asset.folder || DEFAULT_MEDIA_FOLDER))].sort((a, b) => a.localeCompare(b));
  const tagCounts = new Map<string, number>();
  assets.forEach((asset) => (asset.tags || []).forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1)));
  const tagOptions = [...tagCounts.keys()].sort((a, b) => a.localeCompare(b));
  const getReviewIssues = (asset: MediaDraft) => [
    asset.valid && !asset.altText.trim() ? t.issueAlt : "",
    asset.valid && !asset.title.trim() ? t.issueTitle : "",
    asset.valid && !(asset.tags || []).length ? t.issueTags : "",
    asset.valid && asset.sizeBytes > 5 * 1024 * 1024 ? t.issueLarge : "",
    asset.valid && !asset.dimensions ? t.issueDimensions : ""
  ].filter(Boolean);
  const normalizedQuery = query.trim().normalize("NFKC");
  const visibleAssets = filterMediaDrafts(assets, { query: normalizedQuery, filter: filter === "uploaded" || filter === "pending-upload" ? "all" : filter, sort }).filter((asset) =>
    (folderFilter === "all" || (asset.folder || DEFAULT_MEDIA_FOLDER) === folderFilter) &&
    (tagFilter === "all" || (asset.tags || []).includes(tagFilter)) &&
    (reviewFilter === "all" ||
      (reviewFilter === "needs-review" && asset.valid && getReviewIssues(asset).length > 0) ||
      (reviewFilter === "missing-alt" && asset.valid && !asset.altText.trim()) ||
      (reviewFilter === "missing-title" && asset.valid && !asset.title.trim()) ||
      (reviewFilter === "no-tags" && asset.valid && !(asset.tags || []).length) ||
      (reviewFilter === "large" && asset.valid && asset.sizeBytes > 5 * 1024 * 1024)) &&
    (filter !== "uploaded" || uploadSession.current.hasUploaded(asset.id)) &&
    (filter !== "pending-upload" || (asset.valid && !uploadSession.current.hasUploaded(asset.id)))
  );
  const duplicateIds = new Set(duplicateGroups.flat());
  const duplicateGroupById = new Map(duplicateGroups.flatMap(group => group.map(id => [id, group] as const)));
  const hasActiveFilters = Boolean(normalizedQuery) || filter !== "all" || folderFilter !== "all" || tagFilter !== "all" || duplicateOnly || reviewFilter !== "all";
  useEffect(() => {
    const existingIds = new Set(assets.map((asset) => asset.id));
    setSelectedIds((current) => {
      const next = current.filter((id) => existingIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [assets]);
  const summary = getMediaLibrarySummary(assets);
  const totalBytes = summary.totalBytes;
  const missingAltCount = assets.filter((asset) => asset.valid && !asset.altText.trim()).length;
  const reviewCounts = {
    all: assets.filter(asset => asset.valid).length,
    needs: assets.filter(asset => asset.valid && getReviewIssues(asset).length > 0).length,
    alt: assets.filter(asset => asset.valid && !asset.altText.trim()).length,
    title: assets.filter(asset => asset.valid && !asset.title.trim()).length,
    tags: assets.filter(asset => asset.valid && !(asset.tags || []).length).length,
    large: assets.filter(asset => asset.valid && asset.sizeBytes > 5 * 1024 * 1024).length
  };

  function selectActive(id: string | null) {
    activeIdRef.current = id;
    setActiveId(id);
    // Keep the workspace-wide busy state while a queued upload is still running.
    // The upload session is the source of truth because it covers both single and batch uploads.
    if (!uploadSession.current.isBusy()) {
      setUploadStatus("idle");
      setUploadMessage("");
    }
  }

  function replaceAssets(next: MediaDraft[]) {
    duplicateScanGeneration.current += 1;
    setDuplicateGroups([]); setDuplicateOnly(false); setDuplicateScanState("idle"); setDuplicateScannedCount(0); setDuplicateScanTotal(0);
    assetsRef.current = next;
    setAssets(next);
    setWorkspaceFeedback("");
  }

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    setLimitMessage("");
    const currentAssets = assetsRef.current;
    const room = Math.max(0, MEDIA_LIBRARY_MAX_ITEMS - currentAssets.length);
    const accepted = incoming.slice(0, room).map((file) => {
      const id = "media-" + (++nextId.current);
      sourceFiles.current.set(id, file);
      const draft = createMediaDraft(file, id);
      const previewUrl = draft.valid ? URL.createObjectURL(file) : null;
      if (previewUrl) objectUrls.current.add(previewUrl);
      return previewUrl ? createMediaDraft(file, id, previewUrl) : draft;
    });
    if (incoming.length > room) setLimitMessage(t.maxItems);
    if (!activeIdRef.current && accepted.length) selectActive(accepted[0].id);
    if (accepted.length) {
      replaceAssets([...currentAssets, ...accepted]);
      void saveMediaFiles(accepted.map((asset, index) => ({ id: asset.id, file: incoming[index] })))
        .catch(() => setWorkspaceFeedback(t.filePersistenceWarning));
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function replaceActiveFile(file: File | undefined) {
    const current = activeIdRef.current ? assetsRef.current.find((asset) => asset.id === activeIdRef.current) : null;
    if (!file || !current || backupImportRef.current || backupImporting || uploadStatus === "uploading" || uploadSession.current.isBusy()) return;
    if (!window.confirm(t.confirmReplace)) { if (replaceInputRef.current) replaceInputRef.current.value = ""; return; }
    const candidate = createMediaDraft(file, current.id);
    if (!candidate.valid) {
      setWorkspaceFeedback(t.replaceInvalid);
      if (replaceInputRef.current) replaceInputRef.current.value = "";
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    objectUrls.current.add(previewUrl);
    if (current.previewUrl) {
      URL.revokeObjectURL(current.previewUrl);
      objectUrls.current.delete(current.previewUrl);
    }
    sourceFiles.current.set(current.id, file);
    uploadSession.current.remove(current.id);
    const replacement: MediaDraft = Object.freeze({
      ...candidate, title: current.title, altText: current.altText,
      folder: current.folder || DEFAULT_MEDIA_FOLDER, tags: [...(current.tags || [])],
      previewUrl, dimensions: null, previewFailed: false
    });
    replaceAssets(assetsRef.current.map((asset) => asset.id === current.id ? replacement : asset));
    setUploadStatus("idle"); setUploadMessage(""); setWorkspaceFeedback("");
    try {
      await saveMediaFiles([{ id: current.id, file }]);
      setWorkspaceFeedback(t.replaceSuccess);
    } catch {
      setWorkspaceFeedback(t.filePersistenceWarning);
    } finally {
      if (replaceInputRef.current) replaceInputRef.current.value = "";
    }
  }


  async function relinkMissingFile(file: File | undefined) {
    const current = activeIdRef.current ? assetsRef.current.find((asset) => asset.id === activeIdRef.current) : null;
    if (!file || !current || backupImportRef.current || backupImporting || uploadStatus === "uploading" || sourceFiles.current.has(current.id) || uploadSession.current.isBusy()) return;
    const candidate = createMediaDraft(file, current.id);
    if (!candidate.valid || candidate.sizeBytes !== current.sizeBytes || candidate.mimeType !== current.mimeType) {
      setWorkspaceFeedback(t.relinkInvalid);
      if (relinkInputRef.current) relinkInputRef.current.value = "";
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    objectUrls.current.add(previewUrl);
    const restored: MediaDraft = Object.freeze({
      ...candidate, title: current.title, altText: current.altText,
      folder: current.folder || DEFAULT_MEDIA_FOLDER, tags: [...(current.tags || [])],
      previewUrl, dimensions: current.dimensions, previewFailed: false
    });
    try {
      await saveMediaFiles([{ id: current.id, file }]);
      sourceFiles.current.set(current.id, file);
      replaceAssets(assetsRef.current.map((asset) => asset.id === current.id ? restored : asset));
      setWorkspaceFeedback(t.relinkSuccess);
    } catch {
      URL.revokeObjectURL(previewUrl);
      objectUrls.current.delete(previewUrl);
      setWorkspaceFeedback(t.filePersistenceWarning);
    } finally {
      if (relinkInputRef.current) relinkInputRef.current.value = "";
    }
  }
  function downloadOriginal(id: string) {
    const file = sourceFiles.current.get(id);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.style.display = "none";
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function removeOne(id: string) {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading" || uploadSession.current.isBusy()) return;
    if (!window.confirm(t.confirmRemoveOne)) return;
    sourceFiles.current.delete(id);
    uploadSession.current.remove(id);
    void removeMediaFiles([id]).catch(() => setWorkspaceFeedback(t.filePersistenceWarning));
    setUploadedVersion((value) => value + 1);
    setUploadStatus("idle"); setUploadMessage("");
    const target = assets.find((asset) => asset.id === id);
    if (target?.previewUrl) {
      URL.revokeObjectURL(target.previewUrl);
      objectUrls.current.delete(target.previewUrl);
    }
    const next = removeMediaDraft(assetsRef.current, id);
    replaceAssets(next);
    if (activeIdRef.current === id) selectActive(next[0]?.id ?? null);
    setSelectedIds((current) => current.filter((item) => item !== id));
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelectedIds((current) => {
      if (checked) return current.includes(id) ? current : [...current, id];
      return current.filter((item) => item !== id);
    });
  }

  function toggleVisibleSelection() {
    const visibleIds = visibleAssets.map((asset) => asset.id);
    if (!visibleIds.length) return;
    const allVisibleSelected = visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds((current) => allVisibleSelected
      ? current.filter((id) => !visibleIds.includes(id))
      : [...new Set([...current, ...visibleIds])]);
  }

  function removeSelected() {
    const selected = new Set(selectedIds);
    if (!selected.size || backupImportRef.current || backupImporting || uploadStatus === "uploading" || uploadSession.current.isBusy()) return;
    if (!window.confirm(t.confirmRemoveSelected.replace("{count}", String(selected.size)))) return;
    selected.forEach((id) => { sourceFiles.current.delete(id); uploadSession.current.remove(id); });
    void removeMediaFiles([...selected]).catch(() => setWorkspaceFeedback(t.filePersistenceWarning));
    setUploadedVersion((value) => value + 1);
    setUploadStatus("idle"); setUploadMessage("");
    assetsRef.current.filter((asset) => selected.has(asset.id)).forEach((asset) => {
      if (asset.previewUrl) {
        URL.revokeObjectURL(asset.previewUrl);
        objectUrls.current.delete(asset.previewUrl);
      }
    });
    const next = assetsRef.current.filter((asset) => !selected.has(asset.id));
    replaceAssets(next);
    if (activeIdRef.current && selected.has(activeIdRef.current)) selectActive(next[0]?.id ?? null);
    setSelectedIds([]);
  }

  function clearAll() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading" || uploadSession.current.isBusy() || !assetsRef.current.length) return;
    if (!window.confirm(t.confirmClearAll)) return;
    sourceFiles.current.clear();
    uploadSession.current.clear();
    void clearMediaFiles().catch(() => setWorkspaceFeedback(t.filePersistenceWarning));
    setUploadedVersion((value) => value + 1);
    setUploadStatus("idle"); setUploadMessage("");
    assets.forEach((asset) => {
      if (asset.previewUrl) {
        URL.revokeObjectURL(asset.previewUrl);
        objectUrls.current.delete(asset.previewUrl);
      }
    });
    replaceAssets([]);
    selectActive(null);
    setSelectedIds([]);
    setQuery("");
    setFilter("all");
    setFolderFilter("all");
    setTagFilter("all");
    setReviewFilter("all");
    setFolderRename("");
    setFolderManagerMessage("");
    setTagRename("");
    setTagManagerMessage("");
    setBulkFolder("");
    setBulkTags("");
    setLimitMessage("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function exportMetadata() {
    const chosen = selectedIds.length ? assets.filter((asset) => selectedIds.includes(asset.id)) : assets;
    if (!chosen.length) return;
    const manifest = createMediaMetadataManifest(chosen);
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "qamariya-media-metadata.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportReviewReport() {
    const rows: Array<Array<string | number>> = [["file_name","title","alt_text","folder","tags","mime_type","size_bytes","width","height","quality_issues"]];
    for (const asset of visibleAssets) {
      rows.push([asset.name, asset.title, asset.altText, asset.folder || DEFAULT_MEDIA_FOLDER, (asset.tags || []).join(" | "), asset.mimeType, asset.sizeBytes, asset.dimensions?.width ?? "", asset.dimensions?.height ?? "", getReviewIssues(asset).join(" | ")]);
    }
    const escapeCell = (value: string | number) => {
      let cell = String(value ?? "");
      if (/^[\s\u0000-\u001f]*[=+@\-]/.test(cell)) cell = "'" + cell;
      return '"' + cell.replace(/"/g, '""') + '"';
    };
    const csv = "\uFEFF" + rows.map(row => row.map(escapeCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "qamariya-media-review.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportWorkspaceBackup() {
    const snapshot = createMediaWorkspaceSnapshot(assets);
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "qamariya-media-workspace-backup.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importWorkspaceBackup(file: File | undefined, mode: "replace" | "merge" = "replace") {
    if (!file || backupImportRef.current || backupImporting || uploadStatus === "uploading") return;
    if (uploadSession.current.isBusy()) return;
    if (mode === "replace" && !window.confirm(t.confirmReplaceBackup)) { if (backupInputRef.current) backupInputRef.current.value = ""; return; }
    backupImportRef.current = true;
    setBackupImporting(true);
    setWorkspaceFeedback(locale === "ar" ? "جارٍ استيراد النسخة الاحتياطية…" : locale === "ru" ? "Импорт резервной копии…" : "Importing backup…");
    try {
      if (file.size > MEDIA_WORKSPACE_MAX_BYTES) throw new TypeError("Backup file is too large.");
      const backupText = await file.text();
      if (uploadSession.current.isBusy()) return;
      if (mode === "merge") {
        const merged = mergeMediaWorkspaceBackup(assetsRef.current, backupText);
        const next = merged.items as MediaDraft[];
        replaceAssets(next);
        if (!activeIdRef.current && next.length) selectActive(next[0].id);
        setSelectedIds((current) => current.filter((id) => next.some((asset) => asset.id === id)));
        setWorkspaceFeedback(`${t.mergeSuccess} · ${t.mergeSummary} ${merged.importedCount} · ${merged.skippedDuplicates} ${t.mergeSkipped}`);
        setWorkspaceStatus("merged");
        const numericIds = next.map((asset) => Number(asset.id.replace(/^media-/, ""))).filter(Number.isSafeInteger);
        nextId.current = Math.max(nextId.current, ...numericIds);
        return;
      }
      const restored = parseMediaWorkspaceBackup(backupText);
      sourceFiles.current.clear();
      uploadSession.current.clear();
      void clearMediaFiles().catch(() => setWorkspaceFeedback(t.filePersistenceWarning));
      setUploadedVersion((value) => value + 1);
      setUploadStatus("idle"); setUploadMessage("");
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.current.clear();
      replaceAssets(restored);
      selectActive(restored[0]?.id ?? null);
      setSelectedIds([]);
      setQuery("");
      setFilter("all");
      setFolderFilter("all");
      setTagFilter("all");
      setSort("newest");
      setWorkspaceFeedback(t.restored);
      setWorkspaceStatus("restored");
      const numericIds = restored.map((asset) => Number(asset.id.replace(/^media-/, ""))).filter(Number.isSafeInteger);
      nextId.current = Math.max(nextId.current, ...numericIds);
    } catch {
      setWorkspaceFeedback("");
      setWorkspaceStatus("error");
    } finally {
      backupImportRef.current = false;
      setBackupImporting(false);
      if (backupInputRef.current) backupInputRef.current.value = "";
    }
  }

  function recoverCorruptedWorkspace() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading" || uploadSession.current.isBusy()) return;
    if (!window.confirm(t.confirmRecoverWorkspace)) return;
    try {
      window.localStorage.removeItem(MEDIA_WORKSPACE_STORAGE_KEY);
      void clearMediaFiles().catch(() => setWorkspaceFeedback(t.filePersistenceWarning));
      sourceFiles.current.clear();
      uploadSession.current.clear();
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.current.clear();
      replaceAssets([]);
      selectActive(null);
      setSelectedIds([]);
      setStorageWritable(true);
      setStorageRecoveryRequired(false);
      setWorkspaceStatus("saved");
      setWorkspaceFeedback(t.storageRecovered);
    } catch {
      setWorkspaceStatus("error");
    }
  }

  function renameSelectedFolder() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading") return;
    if (folderFilter === "all" || !folderOptions.includes(folderFilter)) { setFolderManagerMessage(t.folderRenameError); return; }
    const nextName = folderRename.trim().normalize("NFKC").normalize("NFC").slice(0, 60);
    if (!nextName) { setFolderManagerMessage(t.folderRenameError); return; }
    replaceAssets(assetsRef.current.map((asset) => (asset.folder || DEFAULT_MEDIA_FOLDER) === folderFilter ? { ...asset, folder: nextName } : asset));
    setFolderFilter(nextName);
    setFolderRename("");
    setFolderManagerMessage("");
  }

  function moveSelectedFolderToUnsorted() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading") return;
    if (folderFilter === "all" || !folderOptions.includes(folderFilter)) return;
    if (!window.confirm(t.confirmMoveFolder)) return;
    replaceAssets(assetsRef.current.map((asset) => (asset.folder || DEFAULT_MEDIA_FOLDER) === folderFilter ? { ...asset, folder: DEFAULT_MEDIA_FOLDER } : asset));
    setFolderFilter("all");
    setFolderRename("");
    setFolderManagerMessage("");
  }

  function renameSelectedTag() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading") return;
    const nextName = tagRename.trim().normalize("NFKC").normalize("NFC").slice(0, 32);
    if (tagFilter === "all" || !tagOptions.includes(tagFilter) || !nextName) { setTagManagerMessage(t.tagRenameError); return; }
    replaceAssets(assetsRef.current.map((asset) => {
      if (!(asset.tags || []).includes(tagFilter)) return asset;
      const tags: string[] = []; const seen = new Set<string>();
      for (const raw of asset.tags || []) { const value = (raw === tagFilter ? nextName : raw).normalize("NFKC").normalize("NFC").trim(); const key = value.toLowerCase(); if (value && !seen.has(key) && tags.length < 12) { seen.add(key); tags.push(value); } }
      return { ...asset, tags };
    }));
    setTagFilter(nextName); setTagRename(""); setTagManagerMessage("");
  }
  function removeSelectedTag() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading") return;
    if (tagFilter === "all" || !tagOptions.includes(tagFilter)) return;
    if (!window.confirm(t.confirmRemoveTag)) return;
    replaceAssets(assetsRef.current.map((asset) => ({ ...asset, tags: (asset.tags || []).filter((tag) => tag !== tagFilter) })));
    setTagFilter("all"); setTagRename(""); setTagManagerMessage("");
  }

  function applyBulkMetadata() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading") return;
    const selected = new Set(selectedIds);
    if (!selected.size) return;
    const folder = bulkFolder.trim().normalize("NFKC").normalize("NFC").slice(0, 60);
    const additions = parseTags(bulkTags);
    if (!folder && !additions.length) return;
    const next = assetsRef.current.map((asset) => {
      if (!selected.has(asset.id)) return asset;
      const tags = [...mergeMediaTags(asset.tags || [], additions)];
      return { ...asset, ...(folder ? { folder } : {}), ...(additions.length ? { tags } : {}) };
    });
    replaceAssets(next);
    setBulkFolder("");
    setBulkTags("");
  }

  async function uploadSelected() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading" || !uploadClient) return;
    const queue = assetsRef.current.filter((asset) =>
      selectedIds.includes(asset.id) && asset.valid && !uploadSession.current.hasUploaded(asset.id)
    );
    if (!queue.length) { setUploadStatus("error"); setUploadMessage(t.batchNone); return; }
    setUploadStatus("uploading");
    let completed = 0;
    let failed = 0;
    for (const asset of queue) {
      const file = sourceFiles.current.get(asset.id);
      if (!file || !uploadSession.current.begin(asset.id)) { failed += 1; continue; }
      setUploadMessage(`${t.batchUploading} ${completed + failed + 1}/${queue.length}`);
      try {
        await uploadClient.upload(file);
        uploadSession.current.complete(asset.id);
        completed += 1;
      } catch {
        uploadSession.current.fail(asset.id);
        failed += 1;
      }
    }
    setUploadedVersion((value) => value + completed);
    setUploadStatus(failed ? "error" : "success");
    setUploadMessage(failed ? `${t.batchPartial} ${completed}/${queue.length}` : `${t.batchDone} ${completed}`);
  }

  async function uploadActive() {
    if (backupImportRef.current || backupImporting || uploadStatus === "uploading" || !uploadClient || !active?.valid) return;
    const uploadId = active.id;
    if (!uploadSession.current.begin(uploadId)) return;
    const file = sourceFiles.current.get(uploadId);
    if (!file) { uploadSession.current.fail(uploadId); setUploadStatus("error"); setUploadMessage(t.uploadUnavailable); return; }
    setUploadStatus("uploading"); setUploadMessage(t.uploading);
    try {
      await uploadClient.upload(file);
      uploadSession.current.complete(uploadId);
      setUploadedVersion((value) => value + 1);
      if (activeIdRef.current === uploadId) {
        setUploadStatus("success");
        setUploadMessage(t.uploadSuccess);
      } else {
        // The user may inspect another asset while this one uploads; clear the
        // workspace-wide indicator once this background upload has actually ended.
        setUploadStatus("idle");
        setUploadMessage("");
      }
    } catch {
      uploadSession.current.fail(uploadId);
      if (activeIdRef.current === uploadId) {
        setUploadStatus("error");
        setUploadMessage(t.uploadFailed);
      } else {
        setUploadStatus("idle");
        setUploadMessage("");
      }
    }
  }

  async function scanExactDuplicates() {
    if (duplicateScanState === "scanning" || backupImporting || uploadStatus === "uploading") return;
    if (!window.crypto?.subtle) { setDuplicateScanState("error"); setWorkspaceFeedback(t.scanUnavailable); return; }
    const scanGeneration = ++duplicateScanGeneration.current;
    setDuplicateScanState("scanning"); setDuplicateGroups([]); setDuplicateScannedCount(0);
    const scanAssets = assetsRef.current;
    setDuplicateScanTotal(scanAssets.length);
    const hashes = new Map<string, string[]>();
    let scanned = 0;
    let missing = 0;
    try {
      for (let index = 0; index < scanAssets.length; index += 1) {
        const asset = scanAssets[index];
        const file = sourceFiles.current.get(asset.id);
        if (!asset.valid || !file) { missing += 1; setDuplicateScannedCount(index + 1); continue; }
        const digest = await window.crypto.subtle.digest("SHA-256", await file.arrayBuffer());
        if (scanGeneration !== duplicateScanGeneration.current) return;
        const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        const group = hashes.get(hash) ?? [];
        group.push(asset.id); hashes.set(hash, group); scanned += 1;
        setDuplicateScannedCount(index + 1);
      }
      if (scanGeneration !== duplicateScanGeneration.current || assetsRef.current !== scanAssets) { setDuplicateScanState("idle"); return; }
      const groups = [...hashes.values()].filter(group => group.length > 1);
      setDuplicateGroups(groups); setDuplicateScannedCount(scanned);
      setDuplicateScanState(missing ? "partial" : "done");
      setDuplicateOnly(groups.length > 0);
      setWorkspaceFeedback((groups.length ? groups.length + " " + t.duplicatesFound : t.noDuplicates) + " · " + scanned + " " + t.scannedFiles + (missing ? " · " + t.scanUnavailable : ""));
    } catch {
      if (scanGeneration !== duplicateScanGeneration.current) return;
      setDuplicateGroups([]); setDuplicateScanState("error"); setWorkspaceFeedback(t.scanUnavailable);
    }
  }
  function toggleDuplicateGroup(id: string) {
    const group = duplicateGroupById.get(id);
    if (!group) return;
    const allSelected = group.every(groupId => selectedIds.includes(groupId));
    setSelectedIds(current => allSelected ? current.filter(selected => !group.includes(selected)) : [...new Set([...current, ...group])]);
  }
  function updateActive(patch: { title?: string; altText?: string; folder?: string; tags?: string[] }) {
    if (!active) return;
    replaceAssets(updateMediaDraft(assetsRef.current, active.id, patch));
  }

  return <main className="qam-media" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} aria-busy={backupImporting}>
    <header className="qam-media-header">
      <div><p>QAMARIYA / MEDIA</p><h1>{t.title}</h1><span>{t.subtitle}</span></div>
      <div className="qam-media-header-tools"><span className="qam-media-local-badge"><i aria-hidden="true" />{t.localWorkspace}</span>
        <button type="button" className="qam-media-backup-button" disabled={backupImporting || uploadStatus === "uploading"} onClick={exportWorkspaceBackup}>{t.backup}</button>
        <button type="button" className="qam-media-backup-button" disabled={backupImporting || uploadStatus === "uploading"} onClick={() => backupInputRef.current?.click()}>{t.importBackup}</button>
        <input ref={backupInputRef} className="qam-media-file-input" type="file" accept="application/json,.json" aria-label={t.importBackup} disabled={backupImporting || uploadStatus === "uploading"} onChange={(event) => { const mode = event.currentTarget.dataset.importMode === "merge" ? "merge" : "replace"; event.currentTarget.dataset.importMode = "replace"; void importWorkspaceBackup(event.target.files?.[0], mode); }} />
        <button type="button" className="qam-media-backup-button" disabled={backupImporting || uploadStatus === "uploading"} onClick={() => { if (backupInputRef.current) { backupInputRef.current.dataset.importMode = "merge"; backupInputRef.current.click(); } }}>{t.mergeBackup}</button>
      </div>
    </header>
    <p className="qam-media-preview" role="note"><strong>{t.previewBadge}</strong>{t.preview}</p>
    <p className={"qam-media-workspace-status" + (workspaceStatus === "error" ? " is-error" : "")} role="status">{workspaceStatus === "error" ? t.backupError : workspaceFeedback || (workspaceStatus === "saved" ? t.saved : t.backupHelp)}</p>
    <MediaAssetInventory locale={locale} cmsMediaUsage={cmsMediaUsage} />
    {storageRecoveryRequired && <button type="button" className="qam-media-backup-button" onClick={recoverCorruptedWorkspace}>{t.storageRecovery}</button>}
    <section className="qam-media-workspace qam-media-multi" aria-label={t.title}>
      <div className="qam-media-main">
        <div className={"qam-media-drop" + (dragging ? " is-dragging" : "")}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}>
          <span className="qam-media-symbol" aria-hidden="true">▧</span>
          <h2>{t.drop}</h2>
          <p>{t.accepted}: JPG · PNG · WebP · AVIF</p>
          <label className="qam-media-picker" htmlFor="qam-media-files">{t.choose}</label>
          <input ref={inputRef} id="qam-media-files" className="qam-media-file-input" type="file" multiple
            accept={MEDIA_UPLOAD_MIME_TYPES.join(",")} aria-label={t.fileInput}
            onChange={(event) => { if (event.target.files) addFiles(event.target.files); }} />
          <small>{t.limit}: {formatBytes(MEDIA_UPLOAD_MAX_BYTES, locale)} · {MEDIA_LIBRARY_MAX_ITEMS} {t.sessionUnit}</small>
        </div>

        <section className="qam-media-queue" aria-labelledby="qam-media-queue-title">
          <div className="qam-media-queue-head">
            <div><span>01 / {t.librarySection}</span><h2 id="qam-media-queue-title">{t.queue}</h2><small>{summary.count} {t.count} · {summary.validCount} {t.validCount} · {summary.invalidCount} {t.invalidCount} · {missingAltCount} {t.missingAlt} · {assets.filter((asset) => uploadSession.current.hasUploaded(asset.id)).length} {t.uploadedCount} · {assets.filter((asset) => asset.valid && !uploadSession.current.hasUploaded(asset.id)).length} {t.pendingUploadCount} · {t.total}: {formatBytes(totalBytes, locale)}</small><div className="qam-media-alt-coverage" aria-label={t.altCoverage}><span>{t.altCoverage}: {summary.altTextCoverage}%</span><div role="progressbar" aria-label={t.altCoverage} aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.altTextCoverage}><span style={{ width: summary.altTextCoverage + "%" }} /></div></div></div>
            {assets.length > 0 && <button type="button" className="qam-media-export" onClick={exportMetadata}>{selectedIds.length ? t.exportSelected + " (" + selectedIds.length + ")" : t.exportAll}</button>}
            {assets.length > 0 && <button type="button" className="qam-media-backup-button" onClick={() => void scanExactDuplicates()} disabled={duplicateScanState === "scanning" || backupImporting || uploadStatus === "uploading"}>{duplicateScanState === "scanning" ? t.scanningDuplicates + " " + duplicateScannedCount + "/" + duplicateScanTotal : t.scanDuplicates}</button>}
            {visibleAssets.length > 0 && <button type="button" className="qam-media-select-visible" aria-pressed={visibleAssets.length > 0 && visibleAssets.every((asset) => selectedIds.includes(asset.id))} disabled={!visibleAssets.length || uploadStatus === "uploading"} onClick={toggleVisibleSelection}>{visibleAssets.every((asset) => selectedIds.includes(asset.id)) ? t.deselectVisible : t.selectVisible} ({visibleAssets.length})</button>}
            {selectedIds.length > 0 && <><div className="qam-media-bulk-metadata" aria-label={t.applyBulk}>
              <label><span className="sr-only">{t.bulkFolder}</span><input value={bulkFolder} maxLength={60} onChange={(event) => setBulkFolder(event.target.value)} placeholder={t.bulkFolderHint} /></label>
              <label><span className="sr-only">{t.bulkTags}</span><input value={bulkTags} maxLength={400} onChange={(event) => setBulkTags(event.target.value)} placeholder={t.bulkTagsHint} /></label>
              <button type="button" onClick={applyBulkMetadata} disabled={uploadStatus === "uploading" || (!bulkFolder.trim() && !parseTags(bulkTags).length)}>{t.applyBulk} ({selectedIds.length})</button>
            </div><div className="qam-media-selection-actions"><span>{locale === "ar" ? "محدد: " : locale === "ru" ? "Выбрано: " : "Selected: "}{selectedIds.length}</span><button type="button" className="qam-media-selection-clear" disabled={uploadStatus === "uploading"} onClick={() => { setSelectedIds([]); setBulkFolder(""); setBulkTags(""); }}>{locale === "ar" ? "إلغاء التحديد" : locale === "ru" ? "Снять выделение" : "Clear selection"}</button><button type="button" className="qam-media-bulk-remove" disabled={uploadStatus === "uploading"} onClick={removeSelected}>{t.removeSelected} ({selectedIds.length})</button><button type="button" className="qam-media-upload" disabled={!uploadClient || uploadStatus === "uploading" || !assets.some((asset) => selectedIds.includes(asset.id) && asset.valid && !uploadSession.current.hasUploaded(asset.id))} onClick={() => void uploadSelected()}>{uploadStatus === "uploading" ? t.batchUploading : t.uploadSelected}</button></div></>}
            {assets.length > 0 && <button type="button" className="qam-media-reset" disabled={uploadStatus === "uploading"} onClick={clearAll}>{t.clearAll}</button>}
          </div>
          <p className="qam-media-removal-scope">{t.localRemovalScope}</p>
          <div className="qam-media-toolbar">
            <label className="qam-media-search"><span className="sr-only">{t.search}</span><input type="search" autoComplete="off" maxLength={160} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} /></label>
            <label className="qam-media-duplicate-filter"><input type="checkbox" checked={duplicateOnly} onChange={(event) => setDuplicateOnly(event.target.checked)} disabled={!duplicateGroups.length}/><span>{t.duplicateFilter} ({duplicateIds.size})</span></label>
            <select aria-label={t.reviewFilter} value={reviewFilter} onChange={(event) => setReviewFilter(event.target.value as typeof reviewFilter)}><option value="all">{t.reviewAll} ({reviewCounts.all})</option><option value="needs-review">{t.reviewNeeded} ({reviewCounts.needs})</option><option value="missing-alt">{t.reviewMissingAlt} ({reviewCounts.alt})</option><option value="missing-title">{t.reviewMissingTitle} ({reviewCounts.title})</option><option value="no-tags">{t.reviewNoTags} ({reviewCounts.tags})</option><option value="large">{t.reviewLarge} ({reviewCounts.large})</option></select>
            <select aria-label={t.status} value={filter} onChange={(event) => setFilter(event.target.value as MediaFilter)}>
              <option value="all">{t.all}</option><option value="valid">{t.validOnly}</option><option value="invalid">{t.invalidOnly}</option><option value="missing-alt">{t.missingAltOnly}</option><option value="uploaded">{t.uploadedOnly}</option><option value="pending-upload">{t.pendingUploadOnly}</option>
            </select>
            <select aria-label={t.folderFilter} value={folderFilter} onChange={(event) => setFolderFilter(event.target.value)}><option value="all">{t.folderFilter}</option>{folderOptions.map((folder) => <option key={folder} value={folder}>{folder === DEFAULT_MEDIA_FOLDER ? t.unsorted : folder}</option>)}</select>
            <select aria-label={t.tagFilter} value={tagFilter} onChange={(event) => { setTagFilter(event.target.value); setTagRename(""); setTagManagerMessage(""); }}><option value="all">{t.tagFilter}</option>{tagOptions.map((tag) => <option key={tag} value={tag}>{tag} ({tagCounts.get(tag)})</option>)}</select>
            <select aria-label={t.sort} value={sort} onChange={(event) => setSort(event.target.value as MediaSort)}>
              <option value="newest">{t.newest}</option><option value="oldest">{t.oldest}</option><option value="name">{t.nameAsc}</option><option value="largest">{t.largest}</option>
            </select>
            <button type="button" className="qam-media-backup-button" disabled={!hasActiveFilters} onClick={() => { setQuery(""); setFilter("all"); setSort("newest"); setFolderFilter("all"); setTagFilter("all"); setDuplicateOnly(false); setReviewFilter("all"); setFolderRename(""); setFolderManagerMessage(""); setTagRename(""); setTagManagerMessage(""); }} style={{ minHeight: 42, padding: "8px 12px", whiteSpace: "nowrap", opacity: hasActiveFilters ? 1 : .5 }}>{t.clearFilters}</button>
          </div>
          <div className="qam-media-review-summary"><strong>{t.reviewSummary}</strong><span>{reviewCounts.needs} / {reviewCounts.all} · {t.reviewNeeded}</span><button type="button" onClick={exportReviewReport} disabled={!visibleAssets.length}>{t.reviewExport}</button></div>
          <p className="qam-media-filter-count" role="status" aria-live="polite">{visibleAssets.length} / {assets.length} {t.resultsCount}{duplicateScanState === "scanning" ? " · " + duplicateScannedCount + "/" + duplicateScanTotal : duplicateScanState === "done" || duplicateScanState === "partial" ? " · " + duplicateScannedCount + " " + t.scannedFiles : ""}</p>
          {folderFilter !== "all" && <section className="qam-media-folder-manager" aria-label={t.folderManager}>
            <label><span>{t.folderManager}</span><input value={folderRename} maxLength={60} onChange={(event) => { setFolderRename(event.target.value); setFolderManagerMessage(""); }} placeholder={t.folderRenameHint} /></label>
            <button type="button" onClick={renameSelectedFolder} disabled={!folderRename.trim()}>{t.renameFolderAction}</button>
            <button type="button" className="is-secondary" onClick={moveSelectedFolderToUnsorted}>{t.folderMoveToDefault}</button>
            {folderManagerMessage && <p role="alert">{folderManagerMessage}</p>}
          </section>}
          {tagFilter !== "all" && <section className="qam-media-tag-manager" aria-label={t.tagManager}>
            <label><span>{t.tagManager} · {tagCounts.get(tagFilter) || 0}</span><input value={tagRename} maxLength={32} onChange={(event) => { setTagRename(event.target.value); setTagManagerMessage(""); }} placeholder={t.tagRenameHint} /></label>
            <button type="button" onClick={renameSelectedTag} disabled={!tagRename.trim()}>{t.renameTag}</button>
            <button type="button" className="is-secondary" onClick={removeSelectedTag}>{t.removeTag}</button>
            {tagManagerMessage && <p role="alert">{tagManagerMessage}</p>}
          </section>}
          {limitMessage && <p className="qam-media-limit-message" role="status">{limitMessage}</p>}
          <div className="qam-media-grid" aria-live="polite">
            {visibleAssets.length ? visibleAssets.map((asset) => <article key={asset.id} className={"qam-media-tile" + (activeId === asset.id ? " is-active" : "")}>
              <label className="qam-media-select"><input type="checkbox" checked={selectedIds.includes(asset.id)} onChange={(event) => toggleSelected(asset.id, event.target.checked)} aria-label={t.select + " " + asset.name} /><span>{t.select}</span></label>
              <button type="button" className="qam-media-tile-select" onClick={() => selectActive(asset.id)} aria-label={asset.name + ": " + (asset.title || asset.name)} aria-pressed={activeId === asset.id}>
                <span className="qam-media-tile-image">{asset.previewUrl && !asset.previewFailed ? <img src={asset.previewUrl} alt="" /> : <span aria-hidden="true">▧</span>}</span>
                <span className="qam-media-tile-copy"><strong>{asset.title || asset.name}</strong><small className="qam-media-tile-filename" title={asset.name}>{asset.name}</small><small className="qam-media-tile-size">{formatBytes(asset.sizeBytes, locale)} · {(asset.folder || DEFAULT_MEDIA_FOLDER) === DEFAULT_MEDIA_FOLDER ? t.unsorted : asset.folder}</small>{getReviewIssues(asset).length > 0 ? <small className="qam-media-tile-review">{t.reviewIssues}: {getReviewIssues(asset).length}</small> : null}{asset.tags?.length ? <small className="qam-media-tile-tags">{asset.tags.join(" · ")}</small> : null}</span>
                <span className={asset.valid ? "qam-media-tile-status is-valid" : "qam-media-tile-status is-invalid"}>{asset.valid ? "✓" : "!"} {asset.valid ? t.valid : t.invalid}</span>{uploadSession.current.hasUploaded(asset.id) ? <span className="qam-media-tile-status is-valid">{t.uploaded}</span> : null}
              </button>
              {duplicateGroupById.has(asset.id) && <button type="button" className="qam-media-duplicate-select" onClick={() => toggleDuplicateGroup(asset.id)}>{t.duplicateGroup} ({duplicateGroupById.get(asset.id)?.length})</button>}
              <button type="button" className="qam-media-tile-remove" onClick={() => removeOne(asset.id)} aria-label={t.remove + " " + asset.name}>×</button>
            </article>) : <p className="qam-media-no-results">{assets.length ? t.noResults : t.noFile}</p>}
          </div>
        </section>

        <section className="qam-media-preview-card" aria-labelledby="qam-media-preview-title">
          <div className="qam-media-section-heading"><div><span>02 / {t.visualSection}</span><h2 id="qam-media-preview-title">{t.imagePreview}</h2></div>
            {active?.valid && <span className="qam-media-status-good">{t.ready}</span>}
          </div>
          {active?.previewUrl && !active.previewFailed ? <div className="qam-media-image-stage">
            <img src={active.previewUrl} alt={active.altText || active.name}
              onLoad={(event) => replaceAssets(updateMediaDraft(assetsRef.current, active.id, { dimensions: { width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight } }))}
              onError={() => replaceAssets(updateMediaDraft(assetsRef.current, active.id, { previewFailed: true }))} />
          </div> : <div className="qam-media-empty-preview"><span aria-hidden="true">▧</span><p>{active ? t.notImage : t.chooseOne}</p></div>}
          {active?.dimensions && <p className="qam-media-dimensions">{t.dimensions}: {active.dimensions.width} × {active.dimensions.height} px</p>}
        </section>
      </div>

      <aside className="qam-media-inspector">
        <div className="qam-media-section-heading"><div><span>03 / {t.inspectorSection}</span><h2>{t.selected}</h2></div></div>
        {active ? <>
          <dl className="qam-media-file-facts">
            <div><dt>{t.name}</dt><dd title={active.name}>{active.name}</dd></div>
            <div><dt>{t.type}</dt><dd>{active.mimeType || "—"}</dd></div>
            <div><dt>{t.size}</dt><dd>{formatBytes(active.sizeBytes, locale)} <small>({active.sizeBytes.toLocaleString(locale)} {t.bytes})</small></dd></div>
            <div><dt>{t.modified}</dt><dd>{new Date(active.lastModified).toLocaleDateString(locale)}</dd></div>
          </dl>
          <p className={active.valid ? "qam-media-valid" : "qam-media-invalid"} role="status">
            <span aria-hidden="true">{active.valid ? "✓" : "!"}</span>
            {active.valid ? t.valid : t.invalid + ": " + rejectionReason(active.reason ?? "invalid_request", t)}
          </p>
          <div className="qam-media-fields">
            <label>{t.titleField}<input value={active.title} maxLength={120} onChange={(event) => updateActive({ title: event.target.value })} /></label>
            <small>{t.titleHint}</small><small className="qam-media-field-count">{active.title.length}/120</small>
            <label>{t.alt}<textarea aria-invalid={active.valid && !active.altText.trim()} aria-describedby="qam-media-alt-guidance" value={active.altText} maxLength={300} rows={3} onChange={(event) => updateActive({ altText: event.target.value })} /></label>
            <small id="qam-media-alt-guidance">{t.altHint}</small><small className="qam-media-field-count">{active.altText.length}/300</small>
            <label>{t.folder}<input value={active.folder === DEFAULT_MEDIA_FOLDER ? t.unsorted : active.folder || t.unsorted} maxLength={60} placeholder={t.folderHint} onChange={(event) => updateActive({ folder: event.target.value.normalize("NFKC").normalize("NFC").slice(0, 60) || DEFAULT_MEDIA_FOLDER })} /></label>
            <small>{t.folderHint}</small><small className="qam-media-field-count">{(active.folder === DEFAULT_MEDIA_FOLDER ? "" : active.folder || "").length}/60</small>
            <label>{t.tags}<input key={active.id + ":" + (active.tags || []).join(",")} defaultValue={(active.tags || []).join(", ")} maxLength={400} placeholder={t.tagsHint} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} onBlur={(event) => updateActive({ tags: parseTags(event.target.value) })} /></label>
            <small>{t.tagsHint}</small><small className="qam-media-field-count">{(active.tags || []).length} {locale === "ar" ? "وسم" : locale === "ru" ? "тегов" : "tags"}</small>
            {active.valid && getReviewIssues(active).length > 0 && <div className="qam-media-review-issues" role="note"><strong>{t.reviewIssues}</strong><ul>{getReviewIssues(active).map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
          </div>
          <input ref={replaceInputRef} className="qam-media-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label={t.replaceImage} onChange={(event) => { void replaceActiveFile(event.currentTarget.files?.[0]); }} />
          {!sourceFiles.current.has(active.id) && <><input ref={relinkInputRef} className="qam-media-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label={t.relinkImage} onChange={(event) => { void relinkMissingFile(event.currentTarget.files?.[0]); }} /><button type="button" className="qam-media-backup-button" disabled={uploadSession.current.isBusy()} onClick={() => relinkInputRef.current?.click()}>{t.relinkImage}</button></>}
          <button type="button" className="qam-media-backup-button" disabled={!sourceFiles.current.has(active.id)} onClick={() => downloadOriginal(active.id)}>{t.downloadOriginal}</button>
          <button type="button" className="qam-media-backup-button" disabled={uploadSession.current.isBusy()} onClick={() => replaceInputRef.current?.click()}>{t.replaceImage}</button>
          <button type="button" className="qam-media-upload" disabled={!uploadClient || !active.valid || !sourceFiles.current.has(active.id) || uploadSession.current.isBusy() || uploadSession.current.hasUploaded(active.id)} onClick={() => void uploadActive()}>{uploadSession.current.isUploading(active.id) ? t.uploading : uploadSession.current.hasUploaded(active.id) ? t.uploaded : t.upload}</button>
          <p className="qam-media-blocked" role={uploadStatus === "error" ? "alert" : "status"}>{uploadMessage || (uploadClient ? (sourceFiles.current.has(active.id) ? t.uploadReady : t.uploadUnavailable) : t.blocked)}</p>
          <button type="button" className="qam-media-reset" disabled={uploadStatus === "uploading"} onClick={() => removeOne(active.id)}>{t.reset}</button>
        </> : <div className="qam-media-no-selection"><span aria-hidden="true">＋</span><p>{t.chooseOne}</p><small>{t.localOnly}</small><button type="button" className="qam-media-upload" disabled>{t.upload}</button><p className="qam-media-blocked">{t.blocked}</p></div>}
      </aside>
    </section>
    <footer className="qam-media-footer"><span>QAMARIYA · {t.footerWorkspace}</span><p>{t.localOnly}</p></footer>
  </main>;
}
