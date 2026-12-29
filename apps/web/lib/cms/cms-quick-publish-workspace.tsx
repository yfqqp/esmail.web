"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { CmsContentDocument, CmsContentType, CmsLocale } from "./content-schema";
import { CmsApiClient, CmsApiError } from "./cms-api-client.mjs";
import { CmsWorkbenchRemoteDataSource } from "./cms-workbench-remote-data-source.mjs";
import { CmsWorkbenchSession } from "./cms-workbench-session.mjs";
import { createCmsPreviewDraft } from "./cms-workbench-model.mjs";
import type { MediaUploadApiClient } from "../media/media-upload-api-client.mjs";
import { MediaAssetInventory } from "../media/media-asset-inventory";

const copy = {
  ar: { title: "مساحة النشر", intro: "اكتب المحتوى واحفظه كمسودة. يمكنك الرجوع لأي مادة موجودة وتعديلها من القائمة.", new: "إنشاء محتوى", post: "منشور", project: "مشروع", article: "مقال", achievement: "إنجاز", list: "كل المحتوى", search: "ابحث بالعنوان أو الرابط", all: "الكل", projects: "المشاريع", posts: "المنشورات", selectAll: "تحديد الظاهر", clearSelection: "إلغاء التحديد", bulkArchive: "أرشفة المحدد", selectedCount: "محدد", bulkConfirm: "سيتم أرشفة العناصر المحددة ويمكن استعادتها لاحقاً. هل تريد المتابعة؟", statusFilter: "الحالة", sort: "الترتيب", manual: "ترتيبي اليدوي", newest: "الأحدث", oldest: "الأقدم", alphabetical: "أبجدياً", moveUp: "تحريك للأعلى", moveDown: "تحريك للأسفل", reorderHint: "اسحب العناصر أو استخدم الأسهم لحفظ ترتيب ظهورها في الموقع. يتطلب الترتيب اليدوي اختيار المشاريع أو المنشورات فقط دون بحث أو فلترة حالة.", orderSaved: "تم حفظ الترتيب الجديد.", draft: "مسودة", review: "قيد المراجعة", published: "منشور", archived: "مؤرشف", titleField: "العنوان", summary: "وصف مختصر", body: "المحتوى", tags: "التصنيفات (افصل بينها بفواصل)", slug: "رابط الصفحة", save: "حفظ المسودة", publish: "نشر", restore: "استعادة", hide: "إخفاء / أرشفة", preview: "معاينة", seo: "تحسين محركات البحث", seoTitle: "عنوان SEO", seoDescription: "وصف محركات البحث", language: "لغة التحرير", media: "إدارة الصور والوسائط", saved: "تم حفظ التغييرات.", created: "تم إنشاء المسودة.", confirm: "هل تريد نشر هذا المحتوى الآن؟", empty: "لا يوجد محتوى هنا بعد.", loading: "جارٍ تحميل المحتوى…", error: "تعذر إكمال العملية.", aal2Blocked: "النشر والأرشفة يحتاجان تحققاً ثنائياً (AAL2). جلسة دخولك الحالية تحققها أساسي فقط، وإعداد تطبيق المصادقة غير متاح بعد. لم يتم تنفيذ العملية؛ يمكنك متابعة حفظ المسودات وتعديلها.", serverError: "حدث خطأ داخلي في الخادم. رقم الطلب: ", security: "حفظ المسودات وتعديلها متاحان. النشر والأرشفة والعمليات الحساسة تبقى مقيدة حتى إعداد التحقق الثنائي.", advanced: "الإدارة المتقدمة", projectHint: "أضف وصف المشروع ومراحله ونتائجه. يمكنك إضافة الصور من مكتبة الوسائط.", type: "نوع المحتوى", noSelection: "اختر مادة من القائمة أو أنشئ واحدة جديدة.", backToList: "العودة إلى قائمة المحتوى", cover: "الصورة الرئيسية", chooseImage: "اختيار صورة من الجهاز", replaceImage: "تغيير الصورة", imageAlt: "وصف الصورة", imageUploading: "جارٍ رفع الصورة والتحقق منها…", imageUploaded: "تم رفع الصورة وربطها بالمسودة. احفظ التغييرات لتثبيتها.", imageError: "تعذّر رفع الصورة. حاول مرة أخرى.", imageRequiredAlt: "اكتب وصفاً للصورة قبل حفظ المنشور.", removeImage: "إزالة الصورة من المعاينة", imageUrl: "رابط الصورة", imageUrlHint: "تقدر تنسخ رابط صورة من مكتبة الوسائط وتلصقه هنا.", chooseFromLibrary: "اختيار من مكتبة الوسائط", closeMediaPicker: "إغلاق المكتبة", mediaSelected: "تم اختيار الصورة. أضف وصفها ثم احفظ المسودة." },
  en: { title: "Publishing space", intro: "Write content and save it as a draft. Open any existing item from the list to edit it.", new: "Create content", post: "Post", project: "Project", article: "Article", achievement: "Achievement", list: "All content", search: "Search by title or URL", all: "All", projects: "Projects", posts: "Posts", selectAll: "Select visible", clearSelection: "Clear selection", bulkArchive: "Archive selected", selectedCount: "selected", bulkConfirm: "Selected items will be archived and can be restored later. Continue?", statusFilter: "Status", sort: "Sort", manual: "Manual order", newest: "Newest", oldest: "Oldest", alphabetical: "A–Z", moveUp: "Move up", moveDown: "Move down", reorderHint: "Drag items or use the arrows to save their order on the public site. Manual ordering is available for projects or posts with no search or status filter.", orderSaved: "The new order has been saved.", draft: "Draft", review: "In review", published: "Published", archived: "Archived", titleField: "Title", summary: "Short description", body: "Content", tags: "Tags (comma separated)", slug: "Page URL", save: "Save draft", publish: "Publish", restore: "Restore", hide: "Hide / archive", preview: "Preview", seo: "Search engine optimization", seoTitle: "SEO title", seoDescription: "Meta description", language: "Editing language", media: "Manage images and media", saved: "Changes saved.", created: "Draft created.", confirm: "Publish this content now?", empty: "There is no content here yet.", loading: "Loading content…", error: "The operation could not be completed.", aal2Blocked: "Publishing and archiving require AAL2. Your current sign-in only has basic verification, and authenticator setup is not available yet. Nothing was published or archived; you can still save and edit drafts.", serverError: "The server encountered an internal error. Request ID: ", security: "Drafts can be saved and edited. Publishing, archiving and other sensitive actions remain locked until two-factor verification is configured.", advanced: "Advanced management", projectHint: "Add the project description, stages and outcomes. Add images from the media library.", type: "Content type", noSelection: "Choose an item from the list or create a new one.", backToList: "Back to content list", cover: "Featured image", chooseImage: "Choose an image", replaceImage: "Change image", imageAlt: "Image description", imageUploading: "Uploading and verifying image…", imageUploaded: "Image uploaded and attached to this draft. Save changes to keep it.", imageError: "Could not upload the image. Try again.", imageRequiredAlt: "Add an image description before saving.", removeImage: "Remove image from preview", imageUrl: "Image URL", imageUrlHint: "Copy an image URL from the media library and paste it here.", chooseFromLibrary: "Choose from media library", closeMediaPicker: "Close library", mediaSelected: "Image selected. Add its description and save the draft." },
  ru: { title: "Публикация", intro: "Создавайте материалы и сохраняйте их как черновики. Выберите существующую запись для редактирования.", new: "Создать материал", post: "Пост", project: "Проект", article: "Статья", achievement: "Достижение", list: "Все материалы", search: "Поиск по заголовку или адресу", all: "Все", projects: "Проекты", posts: "Публикации", selectAll: "Выбрать видимые", clearSelection: "Снять выбор", bulkArchive: "Архивировать выбранное", selectedCount: "выбрано", bulkConfirm: "Выбранные материалы будут архивированы и их можно будет восстановить. Продолжить?", statusFilter: "Статус", sort: "Сортировка", manual: "Мой порядок", newest: "Сначала новые", oldest: "Сначала старые", alphabetical: "По алфавиту", moveUp: "Переместить вверх", moveDown: "Переместить вниз", reorderHint: "Перетаскивайте материалы или используйте стрелки. Новый порядок сохранится на сайте. Доступно для проектов и публикаций без поиска и фильтра статуса.", orderSaved: "Новый порядок сохранён.", draft: "Черновик", review: "На проверке", published: "Опубликовано", archived: "В архиве", titleField: "Заголовок", summary: "Краткое описание", body: "Содержание", tags: "Теги (через запятую)", slug: "Адрес страницы", save: "Сохранить черновик", publish: "Опубликовать", restore: "Восстановить", hide: "Скрыть / архивировать", preview: "Предпросмотр", seo: "Поисковая оптимизация", seoTitle: "SEO-заголовок", seoDescription: "Meta description", language: "Язык редактирования", media: "Управление медиа", saved: "Изменения сохранены.", created: "Черновик создан.", confirm: "Опубликовать этот материал?", empty: "Материалов пока нет.", loading: "Загрузка материалов…", error: "Не удалось выполнить операцию.", aal2Blocked: "Для публикации и архивации требуется AAL2. Текущий вход подтверждён только базовым способом, настройка приложения-аутентификатора пока недоступна. Операция не выполнена; черновики можно сохранять и редактировать.", serverError: "Внутренняя ошибка сервера. Номер запроса: ", security: "Черновики можно сохранять и редактировать. Публикация, архивация и другие важные действия будут закрыты до настройки двухфакторной проверки.", advanced: "Расширенное управление", projectHint: "Добавьте описание проекта, этапы и результаты. Изображения можно добавить через медиатеку.", type: "Тип материала", noSelection: "Выберите запись или создайте новую.", backToList: "Назад к списку материалов", cover: "Обложка", chooseImage: "Выбрать изображение", replaceImage: "Заменить изображение", imageAlt: "Описание изображения", imageUploading: "Загрузка и проверка изображения…", imageUploaded: "Изображение загружено и прикреплено к черновику. Сохраните изменения.", imageError: "Не удалось загрузить изображение. Попробуйте ещё раз.", imageRequiredAlt: "Добавьте описание изображения перед сохранением.", removeImage: "Убрать изображение из предпросмотра", imageUrl: "Ссылка на изображение", imageUrlHint: "Скопируйте URL изображения из медиатеки и вставьте сюда.", chooseFromLibrary: "Выбрать из медиатеки", closeMediaPicker: "Закрыть медиатеку", mediaSelected: "Изображение выбрано. Добавьте описание и сохраните черновик." }
} as const;

const typeLabels: Record<CmsLocale, Record<CmsContentType, string>> = {
  ar: { page: "صفحة", project: "مشروع", experience: "خبرة", achievement: "إنجاز", article: "مقال / منشور" },
  en: { page: "Page", project: "Project", experience: "Experience", achievement: "Achievement", article: "Article / post" },
  ru: { page: "Страница", project: "Проект", experience: "Опыт", achievement: "Достижение", article: "Статья / пост" }
};

export function CmsQuickPublishWorkspace({ locale, csrfToken, onOpenMediaLibrary, uploadClient }: { locale: CmsLocale; csrfToken: string; onOpenMediaLibrary?: () => void; uploadClient?: MediaUploadApiClient }) {
  const t = copy[locale];
  const session = useMemo(() => new CmsWorkbenchSession({ dataSource: new CmsWorkbenchRemoteDataSource({ client: new CmsApiClient({ getCsrfToken: async () => csrfToken }), maxDocuments: 500, pageSize: 100 }) }), [csrfToken]);
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [query, setQuery] = useState("");
  const [editorMode, setEditorMode] = useState<"list" | "edit">("list");
  const [typeFilter, setTypeFilter] = useState<"all" | CmsContentType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | CmsContentDocument["status"]>("all");
  const [sortBy, setSortBy] = useState<"manual" | "newest" | "oldest" | "title">("manual");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeLocale, setActiveLocale] = useState<CmsLocale>(locale);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [slug, setSlug] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [coverImage, setCoverImage] = useState<CmsContentDocument["coverImage"]>();
  const [imageUploading, setImageUploading] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = snapshot.detail?.document as CmsContentDocument | undefined;
  const items = snapshot.items as CmsContentDocument[];
  const visible = items.filter(item => {
    const text = [item.slug, ...Object.values(item.translations ?? {}).flatMap(value => value ? [value.title, value.summary] : [])].join(" ").toLocaleLowerCase(locale);
    return (!query || text.includes(query.toLocaleLowerCase(locale))) &&
      (typeFilter === "all" || item.type === typeFilter) &&
      (statusFilter === "all" || item.status === statusFilter);
  }).sort((a, b) => {
    if (sortBy === "manual") return 0;
    if (sortBy === "title") return (a.translations?.[locale]?.title || a.translations?.ar?.title || a.slug).localeCompare(b.translations?.[locale]?.title || b.translations?.ar?.title || b.slug, locale);
    const delta = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    return sortBy === "newest" ? delta : -delta;
  });

  useEffect(() => { void session.load({}).catch(error => setNotice(error instanceof Error ? error.message : t.error)); }, [session, t.error]);
  useEffect(() => {
    if (!selected) { setTitle(""); setSummary(""); setBody(""); setTags(""); setSlug(""); setSeoTitle(""); setSeoDescription(""); setCoverImage(undefined); return; }
    const value = selected.translations?.[activeLocale];
    setTitle(value?.title ?? ""); setSummary(value?.summary ?? ""); setBody(value?.body ?? "");
    setTags((selected.tags ?? []).join(", ")); setSlug(selected.slug); setSeoTitle(value?.seoTitle ?? ""); setSeoDescription(value?.seoDescription ?? ""); setCoverImage(selected.coverImage ? { ...selected.coverImage } : undefined);
  }, [selected?.id, selected?.version, activeLocale]);

  async function run(action: () => Promise<unknown>, success?: string) {
    if (busy) return;
    setBusy(true); setNotice("");
    try { await action(); if (success) setNotice(success); }
    catch (error) {
      if (error instanceof CmsApiError && error.code === "CMS_AAL2_REQUIRED") setNotice(t.aal2Blocked);
      else if (error instanceof CmsApiError && error.code === "CMS_INTERNAL_ERROR") setNotice(t.serverError + (error.requestId ?? "—"));
      else setNotice(error instanceof Error ? error.message : t.error);
    }
    finally { setBusy(false); }
  }
  async function create(kind: CmsContentType) {
    if (!globalThis.crypto?.randomUUID) { setNotice(t.error); return; }
    const id = "cms-" + globalThis.crypto.randomUUID();
    const draft = createCmsPreviewDraft(id, "cms-editor") as CmsContentDocument;
    draft.type = kind;
    draft.translations = { [activeLocale]: { title: "", summary: "", body: "", seoTitle: "", seoDescription: "" } };
    await run(() => session.createDraft(draft), t.created);
    if (session.getSnapshot().detail?.document?.id === id) setEditorMode("edit");
  }
  async function uploadCover(file?: File) {
    if (!file || !uploadClient || imageUploading || busy) return;
    setImageUploading(true);
    setNotice("");
    try {
      const asset = await uploadClient.upload(file) as {
        secureUrl: string;
        publicId: string;
        width: number;
        height: number;
        mimeType: string;
      };
      if (!asset || typeof asset.secureUrl !== "string" || !asset.secureUrl.startsWith("https://") ||
          typeof asset.publicId !== "string" || !Number.isSafeInteger(asset.width) ||
          !Number.isSafeInteger(asset.height) || typeof asset.mimeType !== "string") {
        throw new Error(t.imageError);
      }
      setCoverImage(current => ({
        url: asset.secureUrl,
        assetId: asset.publicId,
        width: asset.width,
        height: asset.height,
        mimeType: asset.mimeType,
        alt: current?.alt ?? ""
      }));
      setNotice(t.imageUploaded);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.imageError);
    } finally {
      setImageUploading(false);
    }
  }

  async function save() {
    if (!selected || !slug.trim() || !title.trim()) { setNotice(locale === "ar" ? "أدخل العنوان والرابط أولاً." : locale === "ru" ? "Укажите заголовок и адрес." : "Add a title and URL first."); return; }
    if (coverImage && !coverImage.alt.trim()) { setNotice(t.imageRequiredAlt); return; }
    const translation = { title, summary, body, seoTitle, seoDescription };
    const normalizedTags = [...new Set(tags.split(",").map(tag => tag.trim()).filter(Boolean))].slice(0, 20);
    await run(() => session.saveDraft({ slug: slug.trim(), tags: normalizedTags, translations: { [activeLocale]: translation }, ...(coverImage ? { coverImage } : {}) }), t.saved);
  }
  async function publish() {
    if (!selected || !window.confirm(t.confirm)) return;
    const missing = (["ar", "en", "ru"] as CmsLocale[]).filter(code => {
      const value = selected.translations?.[code];
      return !value?.title?.trim() || !value?.summary?.trim() || !value?.body?.trim();
    });
    if (missing.length) {
      setNotice(locale === "ar" ? "أكمل العنوان والوصف والمحتوى بالعربية والإنجليزية والروسية قبل إرسال المادة للنشر." : locale === "ru" ? "Перед публикацией заполните заголовок, описание и текст на арабском, английском и русском." : "Complete the title, summary and body in Arabic, English and Russian before publishing.");
      return;
    }
    await run(async () => { await session.submitForReview(); await session.publish(); }, t.publish);
  }
  async function archive() {
    if (!selected || !window.confirm(locale === "ar" ? "سيتم نقل المحتوى إلى الأرشيف ويمكن استعادته لاحقاً. متابعة؟" : locale === "ru" ? "Материал будет архивирован и его можно будет восстановить. Продолжить?" : "This item will be archived and can be restored later. Continue?")) return;
    await run(() => session.archive(), t.hide);
  }
  async function restore() { if (selected) await run(() => session.restoreArchived(), t.restore); }
  const reorderEnabled = (typeFilter === "project" || typeFilter === "article") && statusFilter === "all" && !query.trim() && sortBy === "manual" && visible.length > 1;
  async function moveItem(sourceId: string, targetId: string) {
    const from = visible.findIndex(item => item.id === sourceId);
    const to = visible.findIndex(item => item.id === targetId);
    if (from < 0 || to < 0 || from === to || (typeFilter !== "project" && typeFilter !== "article")) return;
    const ordered = [...visible];
    const [moved] = ordered.splice(from, 1);
    ordered.splice(to, 0, moved);
    setDraggedId(null);
    await run(() => session.reorder(typeFilter, ordered.map(item => item.id)), t.orderSaved);
  }
  async function archiveSelected() {
    const targets = visible.filter(item => selectedIds.includes(item.id) && item.status !== "archived");
    if (!targets.length || !window.confirm(t.bulkConfirm)) return;
    await run(async () => {
      for (const item of targets) {
        await session.select(item.id);
        await session.archive();
      }
      setSelectedIds([]);
      await session.load({});
    }, locale === "ar" ? "تمت أرشفة العناصر المحددة." : locale === "ru" ? "Выбранные материалы архивированы." : "Selected items archived.");
  }

  return <section className="qam-quick-publish" aria-label={t.title}>
    <header className="qam-quick-heading"><div><p className="qam-quick-kicker">QAMARIYA / STUDIO</p><h2>{t.title}</h2><p>{t.intro}</p></div><div className="qam-quick-create">{(["article", "project", "achievement", "experience"] as CmsContentType[]).map(kind => <button key={kind} type="button" disabled={busy} onClick={() => void create(kind)}>＋ {kind === "article" ? t.post : kind === "project" ? t.project : kind === "achievement" ? t.achievement : typeLabels[locale][kind]}</button>)}</div></header>
    <div className={"qam-quick-grid" + (editorMode === "edit" ? " is-editing" : "")}>
      {editorMode === "list" && <aside className="qam-quick-library"><div className="qam-quick-library-head"><h3>{t.list} <span>{visible.length} / {items.length}</span></h3><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t.search} aria-label={t.search}/><div className="qam-quick-filters" aria-label={t.list}><button type="button" aria-pressed={typeFilter === "all"} onClick={() => setTypeFilter("all")}>{t.all}</button><button type="button" aria-pressed={typeFilter === "project"} onClick={() => setTypeFilter("project")}>{t.projects}</button><button type="button" aria-pressed={typeFilter === "article"} onClick={() => setTypeFilter("article")}>{t.posts}</button><button type="button" aria-pressed={typeFilter === "achievement"} onClick={() => setTypeFilter("achievement")}>{t.achievement}</button></div><div className="qam-quick-filter-row"><label>{t.statusFilter}<select value={statusFilter} onChange={event => setStatusFilter(event.target.value as typeof statusFilter)}><option value="all">{t.all}</option><option value="draft">{t.draft}</option><option value="review">{t.review}</option><option value="published">{t.published}</option><option value="archived">{t.archived}</option></select></label><label>{t.sort}<select value={sortBy} onChange={event => setSortBy(event.target.value as typeof sortBy)}><option value="manual">{t.manual}</option><option value="newest">{t.newest}</option><option value="oldest">{t.oldest}</option><option value="title">{t.alphabetical}</option></select></label></div></div>
        {snapshot.status === "loading" && <p role="status">{t.loading}</p>}
        {reorderEnabled ? <p className="qam-quick-order-hint">{t.reorderHint}</p> : null}
        <div className="qam-quick-bulk"><button type="button" onClick={() => setSelectedIds(visible.filter(item => item.status !== "archived").map(item => item.id))} disabled={!visible.some(item => item.status !== "archived")}>{t.selectAll}</button><button type="button" onClick={() => setSelectedIds([])} disabled={!selectedIds.length}>{t.clearSelection}</button><span>{selectedIds.length} {t.selectedCount}</span><button type="button" className="is-danger" onClick={() => void archiveSelected()} disabled={busy || !selectedIds.length}>{t.bulkArchive}</button></div>
        {visible.length ? <ul>{visible.map((item, index) => { const name = item.translations?.[locale]?.title || item.translations?.ar?.title || item.slug; return <li key={item.id} className={"qam-quick-list-row" + (draggedId === item.id ? " is-dragging" : "")} draggable={reorderEnabled} onDragStart={event => { if (!reorderEnabled) { event.preventDefault(); return; } setDraggedId(item.id); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", item.id); }} onDragOver={event => { if (reorderEnabled && draggedId && draggedId !== item.id) event.preventDefault(); }} onDrop={event => { event.preventDefault(); const sourceId = draggedId || event.dataTransfer.getData("text/plain"); if (sourceId && sourceId !== item.id) void moveItem(sourceId, item.id); setDraggedId(null); }} onDragEnd={() => setDraggedId(null)}><input aria-label={name || item.slug} type="checkbox" checked={selectedIds.includes(item.id)} disabled={item.status === "archived"} onChange={event => setSelectedIds(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))}/><button type="button" className={selected?.id === item.id ? "is-current" : ""} onClick={() => { setEditorMode("edit"); void run(() => session.select(item.id)); }}><span><strong>{name || item.slug}</strong><small>{typeLabels[locale][item.type]} · {t[item.status]}</small></span><span aria-hidden="true">‹</span></button>{reorderEnabled ? <div className="qam-quick-order-controls"><button type="button" aria-label={t.moveUp + " " + name} title={t.moveUp} disabled={busy || index === 0} onClick={() => void moveItem(item.id, visible[index - 1].id)}>↑</button><button type="button" aria-label={t.moveDown + " " + name} title={t.moveDown} disabled={busy || index === visible.length - 1} onClick={() => void moveItem(item.id, visible[index + 1].id)}>↓</button></div> : null}</li>; })}</ul> : snapshot.status !== "loading" ? <p className="qam-quick-empty">{t.empty}</p> : null}
      </aside>}
      {editorMode === "edit" && <div className="qam-quick-editor">
        {selected ? <>
          <div className="qam-quick-editor-top"><button type="button" className="qam-quick-back" onClick={() => setEditorMode("list")}>← {t.backToList}</button><div><span className={"qam-quick-status is-" + selected.status}>{t[selected.status]}</span><small>v{selected.version} · {typeLabels[locale][selected.type]}</small></div><label>{t.language}<select value={activeLocale} onChange={event => setActiveLocale(event.target.value as CmsLocale)}><option value="ar">العربية</option><option value="en">English</option><option value="ru">Русский</option></select></label></div>
          <label className="qam-quick-field">{t.titleField}<input value={title} maxLength={90} onChange={event => setTitle(event.target.value)} placeholder={t.titleField}/></label>
          <label className="qam-quick-field">{t.summary}<textarea value={summary} maxLength={180} rows={2} onChange={event => setSummary(event.target.value)} placeholder={t.summary}/></label>
          <label className="qam-quick-field">{t.body}<textarea value={body} maxLength={20000} rows={9} onChange={event => setBody(event.target.value)} placeholder={selected.type === "project" ? t.projectHint : t.body}/></label>
          <section className="qam-quick-cover" aria-label={t.cover}>
            <div className="qam-quick-cover-head"><strong>{t.cover}</strong><span>{coverImage ? "✓" : "اختياري"}</span></div>
            {coverImage ? <div className="qam-quick-cover-preview"><img src={coverImage.url} alt={coverImage.alt || ""}/></div> : <div className="qam-quick-cover-empty"><span aria-hidden="true">▧</span><p>{t.cover}</p></div>}
            <input id="qam-quick-cover-file" className="qam-quick-cover-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!uploadClient || imageUploading || busy} onChange={event => { void uploadCover(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/>
            <label className="qam-quick-cover-pick" htmlFor="qam-quick-cover-file">{imageUploading ? t.imageUploading : coverImage ? t.replaceImage : t.chooseImage}</label>
            <button type="button" className="qam-quick-cover-pick" disabled={!selected || imageUploading || busy} onClick={() => setShowMediaPicker(true)}>{t.chooseFromLibrary}</button>
            <label className="qam-quick-field">{t.imageUrl}<input dir="ltr" inputMode="url" value={coverImage?.url ?? ""} maxLength={2048} onChange={event => { const url = event.target.value; setCoverImage(current => url.trim() ? { ...(current ?? { alt: "" }), url } : undefined); }}/></label>
            <small className="qam-quick-cover-help">{t.imageUrlHint}</small>
            {coverImage && <label className="qam-quick-field">{t.imageAlt}<input value={coverImage.alt} maxLength={300} onChange={event => setCoverImage(current => current ? { ...current, alt: event.target.value } : current)} placeholder={t.imageAlt}/></label>}
            {!uploadClient && <small className="qam-quick-cover-help">{t.media}</small>}
          </section>
          {showMediaPicker && <div className="qam-quick-media-picker" role="dialog" aria-modal="true" aria-label={t.chooseFromLibrary}><div className="qam-quick-media-picker-head"><strong>{t.chooseFromLibrary}</strong><button type="button" onClick={() => setShowMediaPicker(false)}>{t.closeMediaPicker} ×</button></div><MediaAssetInventory locale={locale} onSelectAsset={asset => { setCoverImage(current => ({ url: asset.secureUrl, assetId: asset.publicId, width: asset.width, height: asset.height, mimeType: asset.mimeType, alt: current?.alt ?? "" })); setShowMediaPicker(false); setNotice(t.mediaSelected); }} /></div>}
          <label className="qam-quick-field">{t.tags}<input value={tags} maxLength={500} onChange={event => setTags(event.target.value)} placeholder={t.tags}/></label>
          <div className="qam-quick-field"><label>{t.slug}<input dir="ltr" value={slug} maxLength={120} onChange={event => setSlug(event.target.value)}/></label></div>
          <details className="qam-quick-seo"><summary>{t.seo}</summary><label className="qam-quick-field">{t.seoTitle}<input value={seoTitle} maxLength={60} onChange={event => setSeoTitle(event.target.value)} placeholder={title}/></label><label className="qam-quick-field">{t.seoDescription}<textarea rows={2} maxLength={160} value={seoDescription} onChange={event => setSeoDescription(event.target.value)} placeholder={summary}/></label></details>
          <div className="qam-quick-preview"><span>{t.preview}</span><article><small>QAMARIYA · {selected.type.toUpperCase()}</small><h3>{title || t.titleField}</h3><p>{summary || body || "…"}</p>{coverImage ? <img className="qam-quick-preview-image" src={coverImage.url} alt={coverImage.alt}/> : null}<small dir="ltr">/{slug}</small></article></div>
          <div className="qam-quick-actions"><button type="button" disabled={busy || selected.status === "archived"} onClick={() => void save()}>{t.save}</button>{selected.status === "archived" ? <button type="button" disabled={busy} onClick={() => void restore()}>{t.restore}</button> : <><button type="button" disabled={busy || selected.status !== "draft"} onClick={() => void publish()}>{t.publish}</button><button type="button" className="is-subtle" disabled={busy} onClick={() => void archive()}>{t.hide}</button></>}</div>
          <button type="button" className="qam-quick-media" onClick={onOpenMediaLibrary}>{t.media} ↗</button>
        </> : <div className="qam-quick-no-selection">{t.noSelection}</div>}
        <p className="qam-quick-security">{t.security}</p>
      </div>}
    </div>
    {notice && <p className="qam-quick-notice" role="status" aria-live="polite">{notice}</p>}
    <style jsx>{`
      .qam-quick-publish{display:grid;gap:22px;color:#0e1117}.qam-quick-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:22px;flex-wrap:wrap}.qam-quick-kicker{margin:0 0 8px;color:#08735b;font-size:10px;letter-spacing:.14em;font-weight:700}.qam-quick-heading h2{margin:0;font:600 clamp(28px,4vw,42px)/1.2 var(--font-display,Georgia,serif)}.qam-quick-heading p:not(.qam-quick-kicker){max-width:620px;color:#667085;font-size:13px;line-height:1.8}.qam-quick-create{display:flex;flex-wrap:wrap;gap:8px}.qam-quick-create button,.qam-quick-actions button{min-height:42px;padding:0 15px;border:1px solid #002d6230;border-radius:999px;background:#002d62;color:#fff;font:inherit;font-size:12px;cursor:pointer}.qam-quick-create button:disabled,.qam-quick-actions button:disabled{opacity:.5;cursor:wait}.qam-quick-grid{display:grid;grid-template-columns:minmax(230px,.72fr) minmax(0,1.7fr);gap:18px;align-items:start}.qam-quick-grid.is-editing{grid-template-columns:minmax(0,1fr)}.qam-quick-back{justify-self:start;min-height:40px;padding:8px 12px;border:1px solid #0e111720;border-radius:10px;background:#fff;color:#344054;font:inherit;font-size:11px;cursor:pointer}.qam-quick-library,.qam-quick-editor{border:1px solid #0e11171b;border-radius:16px;background:#ffffffa8;padding:17px;min-width:0}.qam-quick-library-head{display:grid;gap:12px}.qam-quick-filters{display:flex;flex-wrap:wrap;gap:6px}.qam-quick-filters button{padding:7px 10px;border:1px solid #0e111720;border-radius:999px;background:#fff;color:#344054;font:inherit;font-size:10px;cursor:pointer}.qam-quick-filters button[aria-pressed="true"]{background:#002d62;color:#fff;border-color:#002d62}.qam-quick-filter-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.qam-quick-filter-row label{display:grid;gap:5px;color:#667085;font-size:10px}.qam-quick-filter-row select{min-width:0;width:100%;min-height:38px;padding:7px;border:1px solid #0e11172b;border-radius:9px;background:#fff;color:#0e1117;font:inherit;font-size:11px}.qam-quick-library h3{margin:0;font-size:15px}.qam-quick-library h3 span{color:#667085;font-size:12px}.qam-quick-library input,.qam-quick-field input,.qam-quick-field textarea,.qam-quick-editor select{width:100%;min-height:42px;padding:10px 12px;border:1px solid #0e11172b;border-radius:10px;background:#fff;color:#0e1117;font:inherit;font-size:13px}.qam-quick-bulk{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}.qam-quick-bulk button{padding:7px 9px;border:1px solid #0e111720;border-radius:999px;background:#fff;color:#344054;font:inherit;font-size:10px;cursor:pointer}.qam-quick-bulk button:disabled{opacity:.45;cursor:not-allowed}.qam-quick-bulk button.is-danger{background:#fff5f4;color:#a52a20;border-color:#f1c7c3}.qam-quick-bulk span{color:#667085;font-size:10px}.qam-quick-library ul{display:grid;gap:5px;margin:14px 0 0;padding:0;list-style:none;max-height:680px;overflow:auto}.qam-quick-library li.qam-quick-list-row{display:grid;grid-template-columns:18px minmax(0,1fr) auto;align-items:center;gap:5px}.qam-quick-library li.qam-quick-list-row>input{width:15px;min-height:15px;margin:0;padding:0;accent-color:#002d62}.qam-quick-library li button{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;border:1px solid transparent;border-radius:10px;background:transparent;text-align:start;color:inherit;cursor:pointer}.qam-quick-library li button.is-current{border-color:#002d6240;background:#002d620a}.qam-quick-library li.is-dragging{opacity:.45}.qam-quick-order-hint{margin:0;padding:10px 12px;border:1px dashed #002d6240;border-radius:10px;color:#475467;font-size:11px;line-height:1.7}.qam-quick-order-controls{display:flex;gap:3px}.qam-quick-order-controls button{width:44px;height:44px;padding:0;border:1px solid #0e111720;border-radius:8px;background:#fff;color:#344054;cursor:pointer}.qam-quick-order-controls button:disabled{opacity:.35;cursor:not-allowed}.qam-quick-library li button span:first-child{display:grid;gap:5px;min-width:0}.qam-quick-library li strong{font-size:12px;overflow-wrap:anywhere}.qam-quick-library li small,.qam-quick-editor-top small{color:#667085;font-size:10px}.qam-quick-editor{display:grid;gap:14px}.qam-quick-editor-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.qam-quick-editor-top .qam-quick-back{margin-inline-end:auto}.qam-quick-editor-top>div{display:flex;align-items:center;gap:10px}.qam-quick-editor-top label{display:flex;align-items:center;gap:8px;font-size:11px;color:#667085}.qam-quick-editor select{width:auto;min-width:115px}.qam-quick-status{padding:5px 9px;border-radius:999px;background:#eef2f6;font-size:10px}.qam-quick-status.is-published{background:#e8f5ef;color:#08735b}.qam-quick-status.is-archived{background:#f1eeee;color:#667085}.qam-quick-field{display:grid;gap:7px;font-size:12px;font-weight:650}.qam-quick-field textarea{resize:vertical;line-height:1.8}.qam-quick-seo{border:1px solid #0e11171b;border-radius:12px;padding:12px}.qam-quick-seo summary{cursor:pointer;font-size:12px;font-weight:700}.qam-quick-seo .qam-quick-field{margin-top:13px}.qam-quick-preview{display:grid;gap:8px}.qam-quick-preview>span{font-size:11px;color:#667085}.qam-quick-preview article{padding:17px;border-radius:12px;background:#f7f4ec;border:1px solid #0e111710}.qam-quick-preview article small{color:#667085;font-size:9px;letter-spacing:.08em}.qam-quick-preview h3{margin:9px 0;font:600 23px/1.3 var(--font-display,Georgia,serif)}.qam-quick-preview p{margin:0 0 12px;color:#667085;font-size:12px;line-height:1.8}.qam-quick-actions{display:flex;flex-wrap:wrap;gap:8px}.qam-quick-actions button.is-subtle{background:#fff;color:#344054}.qam-quick-cover{display:grid;gap:10px;padding:14px;border:1px solid #0e11171b;border-radius:13px;background:#fff}.qam-quick-cover-head{display:flex;justify-content:space-between;align-items:center;font-size:12px}.qam-quick-cover-head span,.qam-quick-cover-help{color:#667085;font-size:10px}.qam-quick-cover-empty{min-height:110px;display:grid;place-content:center;justify-items:center;gap:6px;border:1px dashed #0e11172b;border-radius:10px;background:#f7f4ec;color:#667085}.qam-quick-cover-empty span{font-size:28px}.qam-quick-cover-empty p{margin:0;font-size:11px}.qam-quick-cover-preview{display:grid;gap:8px}.qam-quick-cover-preview img{display:block;width:100%;max-height:260px;object-fit:cover;border-radius:10px;background:#f7f4ec}.qam-quick-preview-image{display:block;width:100%;max-height:180px;object-fit:cover;border-radius:9px;margin:12px 0}.qam-quick-preview-image{display:block;width:100%;max-height:180px;object-fit:cover;border-radius:9px;margin:12px 0}.qam-quick-cover-input{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;clip-path:inset(50%)}.qam-quick-cover-pick{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 14px;border:1px solid #002d6230;border-radius:10px;background:#002d62;color:#fff;font-size:12px;font-weight:650;cursor:pointer}.qam-quick-cover-pick:focus-within{outline:2px solid #002d62}.qam-quick-media{justify-self:start;border:0;background:transparent;color:#002d62;text-decoration:underline;text-underline-offset:3px;cursor:pointer;font:inherit;font-size:12px}.qam-quick-notice,.qam-quick-security{margin:0;padding:11px 13px;border-radius:10px;background:#f2f5f8;color:#475467;font-size:11px;line-height:1.8}.qam-quick-no-selection,.qam-quick-empty{padding:25px;color:#667085;text-align:center}.qam-quick-empty{font-size:12px}@media(max-width:850px){.qam-quick-grid{grid-template-columns:1fr}.qam-quick-library ul{max-height:320px}}@media(max-width:520px){.qam-quick-library,.qam-quick-editor{padding:13px}.qam-quick-heading{align-items:flex-start}.qam-quick-create{width:100%}.qam-quick-create button{flex:1 1 42%}.qam-quick-editor-top{align-items:flex-start}.qam-quick-editor-top label{width:100%;justify-content:space-between}.qam-quick-editor select{flex:1}}
      /* Mobile Chrome: keep native text editing, caret and tap target available in the publishing editor. */
      .qam-quick-editor :is(input,textarea){position:relative;z-index:1;display:block;opacity:1;visibility:visible;pointer-events:auto;touch-action:manipulation;-webkit-user-select:text;user-select:text;-webkit-appearance:none;appearance:none;color:#0e1117;-webkit-text-fill-color:#0e1117;caret-color:#0e1117;color-scheme:light;}
      .qam-quick-editor :is(input,textarea):focus{outline:2px solid #002d62;outline-offset:2px;border-color:#002d62;}
      @media(hover:none) and (pointer:coarse){.qam-quick-editor :is(input,textarea){min-height:48px;font-size:16px;line-height:1.5;touch-action:pan-y;}}
      .qam-quick-editor :is(label,.qam-quick-field){min-width:0;}
      .qam-quick-media-picker{position:relative;margin:18px 0;padding:16px;border:1px solid #0e11172b;border-radius:16px;background:#fff;max-height:70vh;overflow:auto;}
      .qam-quick-media-picker-head{position:sticky;top:0;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0 14px;background:#fff;}
      .qam-quick-media-picker-head button{min-height:42px;padding:8px 12px;border:1px solid #0e11172b;border-radius:10px;background:#fff;color:#0e1117;}
      .qam-quick-media-picker .qam-media-remote-inventory>header{display:none;}
      .qam-quick-media-picker .qam-media-remote-grid{grid-template-columns:repeat(auto-fit,minmax(170px,1fr));}
`
    }</style>
  </section>;
}
