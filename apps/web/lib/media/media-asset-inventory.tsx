"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Locale = "ar" | "en" | "ru";
type Asset = { publicId: string; secureUrl: string; mimeType: string; sizeBytes: number; width: number; height: number; version: number; folder: string; uploadedAt: string };
type Page = { items: Asset[]; nextCursor: string | null };
export type CmsMediaUsageSummary = { assetId?: string; url: string; documentCount: number; placementCount: number; altMissingCount?: number; altPresentCount?: number; matchType: "verified-id" | "url-only" };
const copy = {
  ar: { title: "الأصول الموثقة على Cloudinary", intro: "أصول رُفعت عبر QAMARIYA وتم التحقق منها وحفظ معرّفاتها في قاعدة البيانات. هذه القائمة لا تمثل كامل حساب Cloudinary.", scope: "الأصول المسجلة فقط", refresh: "تحديث الجرد", more: "تحميل المزيد", loading: "جارٍ تحميل الأصول…", empty: "لا توجد أصول موثقة مسجلة بعد.", locked: "عرض الجرد يتطلب جلسة إدارة مع تحقق إضافي (AAL2).", error: "تعذّر تحميل جرد الوسائط. تحقق من اتصال الخادم وإعداد قاعدة البيانات.", retry: "إعادة المحاولة", dimensions: "الأبعاد", format: "الصيغة", uploaded: "تاريخ الرفع", search: "ابحث بالمعرّف أو المجلد أو الصيغة", allFolders: "كل المجلدات", allFormats: "كل الصيغ", results: "أصل معروض", noMatches: "لا توجد أصول تطابق عوامل التصفية.", clearFilters: "مسح عوامل التصفية", sortLabel: "ترتيب النتائج", newest: "الأحدث أولاً", oldest: "الأقدم أولاً", largest: "الأكبر حجماً", smallest: "الأصغر حجماً", copyUrl: "نسخ الرابط", copyId: "نسخ المعرّف", useInPost: "استخدام في المنشور", copiedUrl: "تم نسخ رابط الأصل.", copiedId: "تم نسخ معرّف الأصل.", copyFailed: "تعذّر النسخ من هذا المتصفح.", select: "تحديد", selectVisible: "تحديد الظاهر", clearSelection: "إلغاء التحديد", selected: "محدد", exportSelected: "تصدير المحدد CSV", selectionScope: "التحديد يشمل الأصول المحمّلة حالياً فقط؛ حمّل الصفحات الأخرى لتضمينها.", cmsRelation: "ارتباط المحتوى", cmsAll: "كل الأصول", cmsUsed: "مرتبطة بمحتوى CMS", cmsUrlOnly: "مطابقة بالرابط فقط", cmsUnknown: "لا يوجد استخدام معروف", cmsUsageCount: "سجلات CMS", cmsPlacements: "مواضع", cmsScope: "عدم وجود ارتباط هنا لا يثبت أن الصورة غير مستخدمة خارج سجلات CMS المحمّلة.", cmsPending: "جارٍ تحميل مراجع CMS؛ لم يتم تحديد حالة الاستخدام بعد.", similarity: "تشابه في المواصفات", similarOnly: "مجموعات متشابهة", similarCount: "أصول بنفس الصيغة والأبعاد والحجم", similarScope: "هذه مؤشرات تشابه في البيانات الوصفية فقط، وليست إثباتاً أن الملفات متطابقة.", exportSimilarity: "تصدير تقرير المجموعات المتشابهة", exportCmsAudit: "تصدير تدقيق ارتباط CMS", similarityReportNote: "مرشحو مراجعة حسب الصيغة والأبعاد والحجم؛ لا يعني ذلك تطابق الملفات.", cmsAuditPending: "حالة الربط معلّقة حتى تحميل سجلات CMS.", noSimilar: "لا توجد مجموعات متشابهة ضمن الأصول المحمّلة.", selectSimilar: "تحديد المجموعة المتشابهة", similarSelected: "المجموعة محددة", cmsMatchType: "نوع المطابقة", cmsDocumentsCsv: "سجلات CMS", cmsPlacementsCsv: "مواضع CMS", altMissingMetric: "مواضع بوصف بديل فارغ", altAuditPending: "هذه مراجعة أولية للقيم الفارغة؛ قد تكون الصورة زخرفية ويكون alt الفارغ مقصوداً.", exportAltAudit: "تصدير مراجعة النص البديل", loadedMetric: "أصول محمّلة", verifiedMetric: "مرتبطة بمعرّف", urlMetric: "مطابقة بالرابط", unknownMetric: "بلا تطابق معروف (المحمّل فقط)", groupsMetric: "مجموعات متشابهة", technicalFilter: "المواصفات", technicalAll: "كل المواصفات", technicalLarge: "أكبر من 5 MB", technical4k: "دقة 4K فأعلى", technicalLandscape: "أفقي", technicalPortrait: "عمودي", technicalSquare: "مربع", largeMetric: "ملفات كبيرة", highResMetric: "دقة 4K فأعلى", dateFrom: "من تاريخ الرفع", dateTo: "إلى تاريخ الرفع", exportFiltered: "تصدير النتائج CSV", selectCmsLinked: "تحديد المرتبطة بـ CMS", selectCmsUnknown: "تحديد غير المرتبطة", copySelectedUrls: "نسخ روابط المحدد", copySelectedMarkdown: "نسخ مراجع Markdown للمحدد" },
  en: { title: "Verified Cloudinary assets", intro: "Assets uploaded through QAMARIYA, verified, and registered in the database. This list is not a complete inventory of the Cloudinary account.", scope: "Registered assets only", refresh: "Refresh inventory", more: "Load more", loading: "Loading assets…", empty: "No verified assets are registered yet.", locked: "Viewing the inventory requires an administrator session with additional verification (AAL2).", error: "Could not load the media inventory. Check the server connection and database configuration.", retry: "Try again", dimensions: "Dimensions", format: "Format", uploaded: "Uploaded", search: "Search ID, folder or format", allFolders: "All folders", allFormats: "All formats", results: "assets shown", noMatches: "No assets match these filters.", clearFilters: "Clear filters", sortLabel: "Sort results", newest: "Newest first", oldest: "Oldest first", largest: "Largest first", smallest: "Smallest first", copyUrl: "Copy URL", copyId: "Copy ID", useInPost: "Use in post", copiedUrl: "Asset URL copied.", copiedId: "Asset ID copied.", copyFailed: "Clipboard access is unavailable in this browser.", select: "Select", selectVisible: "Select visible", clearSelection: "Clear selection", selected: "selected", exportSelected: "Export selected CSV", selectionScope: "Selection includes only currently loaded assets; load other pages to include them.", cmsRelation: "CMS relation", cmsAll: "All assets", cmsUsed: "Referenced in CMS", cmsUrlOnly: "URL match only", cmsUnknown: "No known CMS reference", cmsUsageCount: "CMS records", cmsPlacements: "placements", cmsScope: "No match here does not prove an asset is unused outside the loaded CMS records.", cmsPending: "Loading CMS references; usage status is not known yet.", similarity: "Metadata similarity", similarOnly: "Similar metadata groups", similarCount: "assets share format, dimensions and size", similarScope: "These are metadata similarity signals only; they do not prove that the files are identical.", exportSimilarity: "Export similarity review report", exportCmsAudit: "Export CMS linkage audit", similarityReportNote: "Review candidates grouped by format, dimensions and size; this does not prove file identity.", cmsAuditPending: "Linkage status remains pending until CMS records finish loading.", noSimilar: "No similar metadata groups among the loaded assets.", selectSimilar: "Select similar group", similarSelected: "Group selected", cmsMatchType: "CMS match type", cmsDocumentsCsv: "CMS records", cmsPlacementsCsv: "CMS placements", altMissingMetric: "Placements with blank alt text", altAuditPending: "This is a review signal only; a blank alt may be intentional for a decorative image.", exportAltAudit: "Export alt-text review", loadedMetric: "Loaded assets", verifiedMetric: "ID-linked", urlMetric: "URL matches", unknownMetric: "No known match (loaded only)", groupsMetric: "Similar groups", technicalFilter: "Technical profile", technicalAll: "All profiles", technicalLarge: "Over 5 MB", technical4k: "4K resolution or higher", technicalLandscape: "Landscape", technicalPortrait: "Portrait", technicalSquare: "Square", largeMetric: "Large files", highResMetric: "4K+ assets", dateFrom: "Uploaded from", dateTo: "Uploaded to", exportFiltered: "Export filtered CSV", selectCmsLinked: "Select CMS-linked", selectCmsUnknown: "Select without CMS match", copySelectedUrls: "Copy selected URLs", copySelectedMarkdown: "Copy Markdown references" },
  ru: { title: "Проверенные ресурсы Cloudinary", intro: "Файлы, загруженные через QAMARIYA, проверенные и зарегистрированные в базе данных. Список не является полным каталогом аккаунта Cloudinary.", scope: "Только зарегистрированные ресурсы", refresh: "Обновить список", more: "Загрузить ещё", loading: "Загрузка ресурсов…", empty: "Проверенных ресурсов пока нет.", locked: "Для просмотра требуется сеанс администратора с дополнительной проверкой (AAL2).", error: "Не удалось загрузить медиатеку. Проверьте сервер и настройки базы данных.", retry: "Повторить", dimensions: "Размеры", format: "Формат", uploaded: "Загружено", search: "Поиск по ID, папке или формату", allFolders: "Все папки", allFormats: "Все форматы", results: "ресурсов показано", noMatches: "Нет ресурсов по выбранным фильтрам.", clearFilters: "Сбросить фильтры", sortLabel: "Сортировка", newest: "Сначала новые", oldest: "Сначала старые", largest: "Сначала большие", smallest: "Сначала маленькие", copyUrl: "Копировать URL", copyId: "Копировать ID", useInPost: "Использовать в публикации", copiedUrl: "Ссылка скопирована.", copiedId: "ID ресурса скопирован.", copyFailed: "Буфер обмена недоступен в этом браузере.", select: "Выбрать", selectVisible: "Выбрать показанные", clearSelection: "Снять выделение", selected: "выбрано", exportSelected: "Экспорт выбранного CSV", selectionScope: "Выбор включает только загруженные ресурсы; загрузите другие страницы, чтобы добавить их.", cmsRelation: "Связь с CMS", cmsAll: "Все ресурсы", cmsUsed: "Используется в CMS", cmsUrlOnly: "Совпадение только по URL", cmsUnknown: "Нет известных ссылок CMS", cmsUsageCount: "Записей CMS", cmsPlacements: "мест", cmsScope: "Отсутствие совпадения не доказывает, что ресурс не используется вне загруженных записей CMS.", cmsPending: "Загрузка ссылок CMS; статус использования пока неизвестен.", similarity: "Сходство метаданных", similarOnly: "Группы похожих ресурсов", similarCount: "ресурсов с одинаковым форматом, размерами и объёмом", similarScope: "Это только признаки сходства метаданных, а не доказательство идентичности файлов.", exportSimilarity: "Экспорт отчёта похожих групп", exportCmsAudit: "Экспорт аудита связей CMS", similarityReportNote: "Кандидаты для проверки по формату, размерам и объёму; это не доказывает идентичность файлов.", cmsAuditPending: "Статус связи ожидает загрузки записей CMS.", noSimilar: "Среди загруженных ресурсов похожих групп нет.", selectSimilar: "Выбрать похожую группу", similarSelected: "Группа выбрана", cmsMatchType: "Тип совпадения", cmsDocumentsCsv: "Записи CMS", cmsPlacementsCsv: "Места CMS", altMissingMetric: "Места с пустым alt-текстом", altAuditPending: "Это сигнал для проверки; пустой alt может быть намеренным для декоративного изображения.", exportAltAudit: "Экспорт проверки alt-текста", loadedMetric: "Загружено ресурсов", verifiedMetric: "Связано по ID", urlMetric: "Совпадения URL", unknownMetric: "Нет совпадения (только загруженные)", groupsMetric: "Похожие группы", technicalFilter: "Характеристики", technicalAll: "Все характеристики", technicalLarge: "Более 5 МБ", technical4k: "Разрешение 4K и выше", technicalLandscape: "Альбомная", technicalPortrait: "Портретная", technicalSquare: "Квадратная", largeMetric: "Большие файлы", highResMetric: "Разрешение 4K+", dateFrom: "Загружено с", dateTo: "Загружено по", exportFiltered: "Экспортировать результат CSV", selectCmsLinked: "Выбрать связанные с CMS", selectCmsUnknown: "Выбрать без связи с CMS", copySelectedUrls: "Копировать URL выбранных", copySelectedMarkdown: "Копировать ссылки Markdown" }
} as const;
function safeAsset(value: unknown): Asset | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.publicId !== "string" || !/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v.publicId) || typeof v.secureUrl !== "string" || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(String(v.mimeType)) || !Number.isSafeInteger(v.sizeBytes) || Number(v.sizeBytes) <= 0 || Number(v.sizeBytes) > 10 * 1024 * 1024 || !Number.isSafeInteger(v.width) || Number(v.width) <= 0 || Number(v.width) > 12000 || !Number.isSafeInteger(v.height) || Number(v.height) <= 0 || Number(v.height) > 12000 || !Number.isSafeInteger(v.version) || Number(v.version) < 1 || typeof v.folder !== "string" || v.folder.length > 240 || typeof v.uploadedAt !== "string" || !Number.isFinite(Date.parse(v.uploadedAt))) return null;
  try { const url = new URL(v.secureUrl); if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.username || url.password || url.search || url.hash || !url.pathname.includes("/image/upload/")) return null; } catch { return null; }
  return v as Asset;
}
function bytes(value: number, locale: Locale) { return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : locale === "ar" ? "ar" : "en", { maximumFractionDigits: 1 }).format(value / 1024) + " KB"; }

export function MediaAssetInventory({ locale, cmsMediaUsage = null, onSelectAsset }: { locale: Locale; cmsMediaUsage?: CmsMediaUsageSummary[] | null; onSelectAsset?: (asset: Asset) => void }) {
  const t = copy[locale];
  const cmsReady = Array.isArray(cmsMediaUsage);
  const [items, setItems] = useState<Asset[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  const requestedCursorsRef = useRef(new Set<string>());
  const [error, setError] = useState<"locked" | "error" | "">("");
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("all");
  const [format, setFormat] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "largest" | "smallest">("newest");
  const [cmsRelation, setCmsRelation] = useState<"all" | "used" | "url-only" | "unknown">("all");
  const [similarityOnly, setSimilarityOnly] = useState(false);
  const [technicalFilter, setTechnicalFilter] = useState<"all" | "large" | "4k" | "landscape" | "portrait" | "square">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const load = useCallback(async (next: string | null, reset: boolean) => {
    if (loadingRef.current) return;
    if (next && requestedCursorsRef.current.has(next)) { setError("error"); return; }
    if (reset) { requestedCursorsRef.current.clear(); setSelectedIds([]); }
    if (next) requestedCursorsRef.current.add(next);
    loadingRef.current = true;
    setLoading(true); setError(""); setNotice("");
    try {
      const params = new URLSearchParams({ limit: "24" }); if (next) params.set("cursor", next);
      const response = await fetch("/api/media/library?" + params.toString(), { method: "GET", credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
      const payload = await response.json().catch(() => null);
      if (response.status === 403) { if (next) requestedCursorsRef.current.delete(next); setError("locked"); return; }
      if (!response.ok || payload?.data?.scope !== "registered-verified-assets" || !Array.isArray(payload.data.items)) throw new Error("inventory unavailable");
      const uniquePageItems = new Map<string, Asset>();
      for (const raw of payload.data.items) {
        const asset = safeAsset(raw);
        if (asset) uniquePageItems.set(asset.publicId, asset);
      }
      const page: Page = { items: [...uniquePageItems.values()], nextCursor: typeof payload.data.nextCursor === "string" && payload.data.nextCursor.length <= 2048 ? payload.data.nextCursor : null };
      setItems(current => {
        if (reset) return page.items;
        const merged = new Map(current.map(item => [item.publicId, item]));
        for (const item of page.items) merged.set(item.publicId, item);
        return [...merged.values()];
      });
      setCursor(page.nextCursor); setReady(true);
    } catch { if (next) requestedCursorsRef.current.delete(next); setError("error"); }
    finally { loadingRef.current = false; setLoading(false); }
  }, []);
  useEffect(() => { void load(null, true); }, [load]);
  const folders = useMemo(() => [...new Set(items.map(item => item.folder || "Unsorted"))].sort((a, b) => a.localeCompare(b)), [items]);
  const formats = useMemo(() => [...new Set(items.map(item => item.mimeType))].sort(), [items]);
  const cmsUsageById = useMemo(() => new Map((cmsMediaUsage ?? []).filter(item => item.assetId).map(item => [item.assetId as string, item])), [cmsMediaUsage]);
  const cmsUsageByUrl = useMemo(() => {
    const map = new Map<string, CmsMediaUsageSummary>();
    for (const item of cmsMediaUsage ?? []) {
      try { const url = new URL(item.url); if (url.protocol === "https:" && url.hostname === "res.cloudinary.com" && !url.username && !url.password) map.set(url.hostname + url.pathname, item); } catch { /* ignore malformed CMS references */ }
    }
    return map;
  }, [cmsMediaUsage]);
  function getCmsUsage(asset: Asset) {
    const byId = cmsUsageById.get(asset.publicId);
    if (byId) return { ...byId, relation: "verified-id" as const };
    try {
      const url = new URL(asset.secureUrl);
      const byUrl = cmsUsageByUrl.get(url.hostname + url.pathname);
      if (byUrl) return { ...byUrl, relation: "url-only" as const };
    } catch { /* assets are validated before entering state */ }
    return null;
  }
  const similarityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const asset of items) {
      const key = [asset.mimeType, asset.width, asset.height, asset.sizeBytes].join(":");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [items]);
  const similarityKey = (asset: Asset) => [asset.mimeType, asset.width, asset.height, asset.sizeBytes].join(":");
  const similarAssetCount = items.filter(asset => (similarityCounts.get(similarityKey(asset)) ?? 0) > 1).length;
  const similarGroupCount = [...similarityCounts.values()].filter(count => count > 1).length;
  const largeAssetCount = items.filter(asset => asset.sizeBytes > 5 * 1024 * 1024).length;
  const highResolutionCount = items.filter(asset => Math.max(asset.width, asset.height) >= 3840).length;
  const altMissingPlacementCount = cmsReady ? cmsMediaUsage.reduce((total, usage) => total + (usage.altMissingCount ?? 0), 0) : 0;
  const verifiedCmsCount = items.filter(asset => getCmsUsage(asset)?.relation === "verified-id").length;
  const urlCmsCount = items.filter(asset => getCmsUsage(asset)?.relation === "url-only").length;
  const normalizedQuery = query.trim().normalize("NFKC").toLocaleLowerCase(locale);
  const filteredItems = useMemo(() => items.filter(item => {
    const usage = getCmsUsage(item);
    const searchable = [item.publicId, item.folder, item.mimeType, String(item.width), String(item.height), new Date(item.uploadedAt).toLocaleDateString(locale), usage?.documentCount ? String(usage.documentCount) : "", usage?.placementCount ? String(usage.placementCount) : ""];
    const matchesQuery = !normalizedQuery || searchable.some(value => value.normalize("NFKC").toLocaleLowerCase(locale).includes(normalizedQuery));
    const matchesRelation = cmsRelation === "all" || (cmsRelation === "used" && usage?.relation === "verified-id") || (cmsRelation === "url-only" && usage?.relation === "url-only") || (cmsRelation === "unknown" && cmsReady && !usage);
    const matchesSimilarity = !similarityOnly || (similarityCounts.get(similarityKey(item)) ?? 0) > 1;
    const matchesTechnical = technicalFilter === "all" || (technicalFilter === "large" && item.sizeBytes > 5 * 1024 * 1024) || (technicalFilter === "4k" && Math.max(item.width, item.height) >= 3840) || (technicalFilter === "landscape" && item.width > item.height) || (technicalFilter === "portrait" && item.height > item.width) || (technicalFilter === "square" && item.width === item.height);
    const uploadedDay = item.uploadedAt.slice(0, 10);
    const matchesDate = (!dateFrom || uploadedDay >= dateFrom) && (!dateTo || uploadedDay <= dateTo);
    return matchesQuery && matchesRelation && matchesSimilarity && matchesTechnical && matchesDate && (folder === "all" || (item.folder || "Unsorted") === folder) && (format === "all" || item.mimeType === format);
  }).sort((a, b) => {
    if (sortBy === "oldest") return Date.parse(a.uploadedAt) - Date.parse(b.uploadedAt);
    if (sortBy === "largest") return b.sizeBytes - a.sizeBytes;
    if (sortBy === "smallest") return a.sizeBytes - b.sizeBytes;
    return Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt);
  }), [items, normalizedQuery, folder, format, locale, sortBy, cmsRelation, cmsUsageById, cmsUsageByUrl, cmsReady, similarityOnly, similarityCounts, technicalFilter, dateFrom, dateTo]);
  const selectedItems = items.filter(item => selectedIds.includes(item.publicId));
  const allVisibleSelected = filteredItems.length > 0 && filteredItems.every(item => selectedIds.includes(item.publicId));
  function toggleSimilarGroupSelection(asset: Asset) {
    const key = similarityKey(asset);
    const groupIds = items.filter(candidate => similarityKey(candidate) === key).map(candidate => candidate.publicId);
    const allSelected = groupIds.every(id => selectedIds.includes(id));
    setSelectedIds(current => allSelected ? current.filter(id => !groupIds.includes(id)) : [...new Set([...current, ...groupIds])]);
  }
  function selectCmsAssets(kind: "linked" | "unknown") {
    const ids = filteredItems.filter(item => kind === "linked" ? Boolean(getCmsUsage(item)) : cmsReady && !getCmsUsage(item)).map(item => item.publicId);
    setSelectedIds(current => [...new Set([...current, ...ids])]);
    setNotice(kind === "linked" ? t.selectCmsLinked + ": " + ids.length : t.selectCmsUnknown + ": " + ids.length);
  }
  async function copySelectedUrls() {
    if (!selectedItems.length) return;
    try { if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable"); await navigator.clipboard.writeText(selectedItems.map(item => item.secureUrl).join("\n")); setNotice(t.copySelectedUrls + ": " + selectedItems.length); }
    catch { setNotice(t.copyFailed); }
  }
  async function copySelectedMarkdown() {
    if (!selectedItems.length) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      const markdown = selectedItems.map(item => `![](${item.secureUrl} "${item.publicId}")`).join("\n\n");
      await navigator.clipboard.writeText(markdown);
      setNotice(t.copySelectedMarkdown + ": " + selectedItems.length);
    } catch { setNotice(t.copyFailed); }
  }
  function toggleVisibleSelection() {
    const visibleIds = filteredItems.map(item => item.publicId);
    setSelectedIds(current => allVisibleSelected ? current.filter(id => !visibleIds.includes(id)) : [...new Set([...current, ...visibleIds])]);
  }
  function exportItems(sourceItems: Asset[], filename: string) {
    if (!sourceItems.length) return;
    const escapeCell = (value: string | number | boolean) => {
      let text = String(value ?? "");
      if (/^[\\s\\u0000-\\u001f]*[=+@\\-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = [["public_id","secure_url","mime_type","size_bytes","width","height","orientation","is_over_5mb","is_4k_or_higher","version","folder","uploaded_at","metadata_similarity_group_size","cms_match_type","cms_records","cms_placements","alt_missing_placements","alt_present_placements"], ...sourceItems.map(item => { const usage = getCmsUsage(item); return [item.publicId,item.secureUrl,item.mimeType,item.sizeBytes,item.width,item.height,item.width === item.height ? "square" : item.width > item.height ? "landscape" : "portrait",item.sizeBytes > 5 * 1024 * 1024,Math.max(item.width,item.height) >= 3840,item.version,item.folder,item.uploadedAt,similarityCounts.get(similarityKey(item)) ?? 1,cmsReady ? usage?.relation ?? "no-known-match" : "pending",usage?.documentCount ?? "",usage?.placementCount ?? "",usage?.altMissingCount ?? "",usage?.altPresentCount ?? ""]; })];
    const csv = "\\uFEFF" + rows.map(row => row.map(escapeCell).join(",")).join("\\r\\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportSelected() { exportItems(selectedItems, "qamariya-media-assets-selected.csv"); }
  function downloadCsv(rows: (string | number | boolean | null | undefined)[][], filename: string) {
    const cell = (value: string | number | boolean | null | undefined) => {
      let raw = String(value ?? "");
      if (/^[\s\u0000-\u001f]*[=+@\-]/u.test(raw)) raw = "'" + raw;
      return '"' + raw.replace(/"/gu, '""') + '"';
    };
    const csv = String.fromCharCode(0xfeff) + rows.map(row => row.map(cell).join(",")).join(String.fromCharCode(13, 10)) + String.fromCharCode(13, 10);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportSimilarityReview() {
    const candidates = items.filter(item => (similarityCounts.get(similarityKey(item)) ?? 0) > 1);
    if (!candidates.length) return;
    const rows: (string | number | boolean)[][] = [["review_group_key","group_size","public_id","secure_url","mime_type","size_bytes","width","height","version","folder","uploaded_at","cms_match_type","cms_records","cms_placements","review_note"]];
    for (const item of candidates) {
      const usage = getCmsUsage(item);
      rows.push([similarityKey(item), similarityCounts.get(similarityKey(item)) ?? 0, item.publicId, item.secureUrl, item.mimeType, item.sizeBytes, item.width, item.height, item.version, item.folder, item.uploadedAt, cmsReady ? usage?.relation ?? "no-known-match" : "pending", usage?.documentCount ?? "", usage?.placementCount ?? "", "Metadata similarity only; verify visual content or checksum before treating as duplicate."]);
    }
    downloadCsv(rows, "qamariya-media-similarity-review.csv");
    setNotice(t.exportSimilarity + ": " + candidates.length);
  }
  function exportAltTextAudit() {
    if (!cmsReady) return;
    const rows: (string | number | boolean)[][] = [["asset_id","image_url","cms_records","placements","blank_alt_placements","nonblank_alt_placements","alt_coverage_percent","review_note"]];
    for (const usage of cmsMediaUsage) {
      const blank = usage.altMissingCount ?? 0;
      const present = usage.altPresentCount ?? 0;
      const total = blank + present;
      rows.push([usage.assetId ?? "", usage.url, usage.documentCount, usage.placementCount, blank, present, total ? Math.round((present / total) * 10000) / 100 : 0, "Review blank alt in context; decorative images may intentionally use empty alt."]);
    }
    downloadCsv(rows, "qamariya-media-alt-text-review.csv");
    setNotice(t.exportAltAudit + ": " + cmsMediaUsage.length);
  }
  function exportCmsLinkageAudit() {
    const rows: (string | number | boolean)[][] = [["public_id","secure_url","folder","uploaded_at","linkage_status","match_type","cms_records","cms_placements","alt_missing_placements","alt_present_placements","review_guidance"]];
    for (const item of items) {
      const usage = getCmsUsage(item);
      rows.push([item.publicId, item.secureUrl, item.folder, item.uploadedAt, !cmsReady ? "pending" : usage ? "referenced" : "no-known-match", usage?.relation ?? (cmsReady ? "none" : "pending"), usage?.documentCount ?? "", usage?.placementCount ?? "", usage?.altMissingCount ?? "", usage?.altPresentCount ?? "", !cmsReady ? "Wait for CMS reference index." : usage?.relation === "url-only" ? "Review and migrate URL-only reference to stable asset ID." : usage?.relation === "verified-id" ? "Stable ID reference found." : "No match in currently loaded CMS records; do not assume globally unused."]);
    }
    downloadCsv(rows, "qamariya-media-cms-linkage-audit.csv");
    setNotice(t.exportCmsAudit + ": " + items.length);
  }


  async function copyValue(value: string, kind: "url" | "id") {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setNotice(kind === "url" ? t.copiedUrl : t.copiedId);
    } catch { setNotice(t.copyFailed); }
  }
  const hasFilters = Boolean(query.trim()) || folder !== "all" || format !== "all" || sortBy !== "newest" || cmsRelation !== "all" || similarityOnly || technicalFilter !== "all" || Boolean(dateFrom || dateTo);
  function clearFilters() { setQuery(""); setFolder("all"); setFormat("all"); setSortBy("newest"); setCmsRelation("all"); setSimilarityOnly(false); setTechnicalFilter("all"); setDateFrom(""); setDateTo(""); }
  return <section className="qam-media-remote-inventory" aria-labelledby="qam-media-remote-title">
    <header><div><span>04 / CLOUDINARY</span><h2 id="qam-media-remote-title">{t.title}</h2><p>{t.intro}</p></div><div className="qam-media-remote-actions"><span>{t.scope}</span><button type="button" onClick={() => { clearFilters(); void load(null, true); }} disabled={loading}>{t.refresh}</button></div></header>
    <div className="qam-media-remote-metrics" aria-label={t.title}>
      <div><strong>{items.length}</strong><span>{t.loadedMetric}</span></div>
      <div><strong>{cmsReady ? verifiedCmsCount : "—"}</strong><span>{t.verifiedMetric}</span></div>
      <div><strong>{cmsReady ? urlCmsCount : "—"}</strong><span>{t.urlMetric}</span></div>
      <div><strong>{cmsReady ? Math.max(0, items.length - verifiedCmsCount - urlCmsCount) : "—"}</strong><span>{t.unknownMetric}</span></div>
      <div><strong>{cmsReady ? altMissingPlacementCount : "—"}</strong><span>{t.altMissingMetric}</span></div>
      <div><strong>{similarGroupCount}</strong><span>{t.groupsMetric}</span></div>
      <div><strong>{largeAssetCount}</strong><span>{t.largeMetric}</span></div>
      <div><strong>{highResolutionCount}</strong><span>{t.highResMetric}</span></div>
    </div>
    <div className="qam-media-remote-filters">
      <label><span className="sr-only">{t.search}</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t.search} autoComplete="off" maxLength={180}/></label>
      <label><span className="sr-only">{t.allFolders}</span><select value={folder} onChange={event => setFolder(event.target.value)}><option value="all">{t.allFolders}</option>{folders.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label><span className="sr-only">{t.allFormats}</span><select value={format} onChange={event => setFormat(event.target.value)}><option value="all">{t.allFormats}</option>{formats.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label><span className="sr-only">{t.sortLabel}</span><select value={sortBy} onChange={event => setSortBy(event.target.value as typeof sortBy)}><option value="newest">{t.newest}</option><option value="oldest">{t.oldest}</option><option value="largest">{t.largest}</option><option value="smallest">{t.smallest}</option></select></label>
      <label><span>{t.dateFrom}</span><input aria-label={t.dateFrom} type="date" value={dateFrom} max={dateTo || undefined} onChange={event => setDateFrom(event.target.value)} /></label>
      <label><span>{t.dateTo}</span><input aria-label={t.dateTo} type="date" value={dateTo} min={dateFrom || undefined} onChange={event => setDateTo(event.target.value)} /></label>\n      <label><span className="sr-only">{t.technicalFilter}</span><select value={technicalFilter} onChange={event => setTechnicalFilter(event.target.value as typeof technicalFilter)}><option value="all">{t.technicalAll}</option><option value="large">{t.technicalLarge}</option><option value="4k">{t.technical4k}</option><option value="landscape">{t.technicalLandscape}</option><option value="portrait">{t.technicalPortrait}</option><option value="square">{t.technicalSquare}</option></select></label>
       <label><span className="sr-only">{t.cmsRelation}</span><select value={cmsRelation} onChange={event => setCmsRelation(event.target.value as typeof cmsRelation)} disabled={!cmsReady}><option value="all">{t.cmsAll}</option><option value="used">{t.cmsUsed}</option><option value="url-only">{t.cmsUrlOnly}</option><option value="unknown">{t.cmsUnknown}</option></select></label>
      <label className="qam-media-remote-similarity-toggle"><input type="checkbox" checked={similarityOnly} onChange={event => setSimilarityOnly(event.target.checked)}/><span>{t.similarOnly} ({similarGroupCount})</span></label>
      <p role="status" aria-live="polite">{filteredItems.length} / {items.length} {t.results}{hasFilters ? <button type="button" onClick={clearFilters}>{t.clearFilters}</button> : null}<button type="button" onClick={() => exportItems(filteredItems, "qamariya-media-filtered.csv")} disabled={!filteredItems.length}>{t.exportFiltered} ({filteredItems.length})</button></p>
    </div>
    <div className="qam-media-remote-selection" aria-label={t.select}>
      <span>{selectedIds.length} {t.selected}</span>
      <button type="button" onClick={toggleVisibleSelection} disabled={!filteredItems.length}>{allVisibleSelected ? t.clearSelection : t.selectVisible} ({filteredItems.length})</button>
      <button type="button" onClick={exportSelected} disabled={!selectedItems.length}>{t.exportSelected} ({selectedItems.length})</button>
      <button type="button" onClick={() => selectCmsAssets("linked")} disabled={!cmsReady || !filteredItems.length}>{t.selectCmsLinked}</button>
      <button type="button" onClick={() => selectCmsAssets("unknown")} disabled={!cmsReady || !filteredItems.length}>{t.selectCmsUnknown}</button>
      <button type="button" onClick={() => void copySelectedUrls()} disabled={!selectedItems.length}>{t.copySelectedUrls}</button>
      <button type="button" onClick={() => void copySelectedMarkdown()} disabled={!selectedItems.length}>{t.copySelectedMarkdown}</button>
      <button type="button" onClick={exportSimilarityReview} disabled={!similarAssetCount}>{t.exportSimilarity} ({similarAssetCount})</button>
      <button type="button" onClick={exportCmsLinkageAudit} disabled={!items.length}>{t.exportCmsAudit} ({items.length})</button>
      <button type="button" onClick={exportAltTextAudit} disabled={!cmsReady || !cmsMediaUsage.length}>{t.exportAltAudit}</button>
      {selectedIds.length ? <button type="button" onClick={() => setSelectedIds([])}>{t.clearSelection}</button> : null}
      <small>{t.selectionScope}</small>
    </div>
    <p className="qam-media-remote-scope" role="note">{cmsReady ? t.cmsScope : t.cmsPending + " " + t.cmsScope}</p>
    <p className="qam-media-remote-scope" role="note">{t.similarScope} {similarAssetCount} {t.similarCount}. {t.similarityReportNote}</p>
    <p className="qam-media-remote-scope" role="note">{t.altAuditPending}</p>
    {!cmsReady ? <p className="qam-media-remote-scope" role="note">{t.cmsAuditPending}</p> : null}
    {notice ? <p className="qam-media-remote-state" role="status" aria-live="polite">{notice}</p> : null}
    {loading && !ready ? <p className="qam-media-remote-state" role="status">{t.loading}</p> : null}
    {error === "locked" ? <p className="qam-media-remote-state is-locked" role="status">{t.locked}</p> : null}
    {error === "error" ? <div className="qam-media-remote-state" role="alert"><p>{t.error}</p><button type="button" onClick={() => void load(null, true)} disabled={loading}>{t.retry}</button></div> : null}
    {ready && !items.length && !error ? <p className="qam-media-remote-state">{t.empty}</p> : null}
    {ready && items.length > 0 && filteredItems.length === 0 ? <p className="qam-media-remote-state">{similarityOnly ? t.noSimilar : t.noMatches}</p> : null}
    {filteredItems.length > 0 ? <div className="qam-media-remote-grid">{filteredItems.map(asset => <article key={asset.publicId}>
      <label className="qam-media-remote-select"><input type="checkbox" checked={selectedIds.includes(asset.publicId)} onChange={event => setSelectedIds(current => event.target.checked ? [...new Set([...current, asset.publicId])] : current.filter(id => id !== asset.publicId))}/><span>{t.select} {asset.publicId}</span></label>
      {(() => { const usage = getCmsUsage(asset); return <p className={"qam-media-cms-link " + (usage ? usage.relation : "is-unknown")}><strong>{!cmsReady ? t.cmsPending : usage ? usage.relation === "verified-id" ? t.cmsUsed : t.cmsUrlOnly : t.cmsUnknown}</strong>{usage ? <small>{usage.documentCount} {t.cmsUsageCount} · {usage.placementCount} {t.cmsPlacements}</small> : null}</p>; })()}
      <img src={asset.secureUrl} alt="" loading="lazy"/>
      <div><strong>{asset.publicId}</strong><small>{asset.folder || "Unsorted"} · {bytes(asset.sizeBytes, locale)}</small><small>{t.dimensions}: {asset.width} × {asset.height} · {t.format}: {asset.mimeType}</small><small>{t.uploaded}: {new Date(asset.uploadedAt).toLocaleDateString(locale)}</small>
        {(similarityCounts.get(similarityKey(asset)) ?? 0) > 1 ? <small className="qam-media-similarity-mark">{t.similarity}: {similarityCounts.get(similarityKey(asset))} {t.similarCount}</small> : null}
        <div className="qam-media-remote-card-actions">{onSelectAsset ? <button type="button" onClick={() => onSelectAsset(asset)}>{t.useInPost}</button> : null}{(similarityCounts.get(similarityKey(asset)) ?? 0) > 1 ? <button type="button" onClick={() => toggleSimilarGroupSelection(asset)}>{t.selectSimilar} ({similarityCounts.get(similarityKey(asset))})</button> : null}<button type="button" onClick={() => void copyValue(asset.secureUrl, "url")}>{t.copyUrl}</button><button type="button" onClick={() => void copyValue(asset.publicId, "id")}>{t.copyId}</button></div>
      </div>
    </article>)}</div> : null}
    {cursor ? <button type="button" className="qam-media-remote-more" onClick={() => void load(cursor, false)} disabled={loading}>{loading ? t.loading : t.more}</button> : null}
  </section>;
}
