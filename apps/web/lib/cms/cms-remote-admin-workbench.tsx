"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { CmsContentDocument, CmsLocale, CmsStatus, CmsContentType } from "./content-schema";
import { createCmsPreviewDraft } from "./cms-workbench-model.mjs";
import { CmsWorkbenchSession } from "./cms-workbench-session.mjs";
import type { CmsWorkbenchDataSource } from "./cms-workbench-session.mjs";

type Field = "title" | "summary" | "body" | "seoTitle" | "seoDescription";
type StatusFilter = CmsStatus | "all";
type TypeFilter = CmsContentType | "all";

const locales: CmsLocale[] = ["ar", "en", "ru"];
const statuses: StatusFilter[] = ["all", "draft", "review", "published", "archived"];
const types: TypeFilter[] = ["all", "page", "project", "experience", "achievement", "article"];
const fields: Field[] = ["title", "summary", "body", "seoTitle", "seoDescription"];

const words = {
  ar: {
    title: "إدارة المحتوى", subtitle: "اتصال مباشر بواجهة CMS — لا توجد بيانات تجريبية",
    search: "ابحث في المحتوى…", all: "الكل", create: "مسودة جديدة", reload: "تحديث",
    type: "النوع", status: "الحالة", locale: "اللغة", list: "المحتوى", edit: "تحرير",
    noSelection: "اختر محتوى من القائمة.", noItems: "لا توجد نتائج.", loading: "جارٍ التحميل…",
    titleField: "العنوان", summary: "الملخص", body: "المحتوى", seoTitle: "عنوان SEO", seoDescription: "وصف SEO",
    save: "حفظ على الخادم", review: "إرسال للمراجعة", withdraw: "إرجاع للمسودة",
    publish: "نشر", archive: "أرشفة", restore: "استعادة", restoreVersion: "استعادة الإصدار",
    versions: "سجل الإصدارات", audit: "سجل النشاط", noHistory: "لا يوجد سجل متاح.",
    draft: "مسودة", reviewStatus: "مراجعة", published: "منشور", archived: "مؤرشف",
    saved: "تم الحفظ على الخادم.", created: "تم إنشاء المسودة على الخادم.",
    exported: "تم تصدير المحتوى.", import: "استيراد مسودات", importDone: "اكتمل الاستيراد.",
    working: "جارٍ تنفيذ العملية…", failed: "تعذر تنفيذ الطلب.", dirty: "تعديلات غير محفوظة",
    export: "تصدير JSON", version: "الإصدار", updated: "آخر تحديث", selected: "محدد",
    confirmArchive: "أرشفة هذا المحتوى؟", error: "خطأ من الخادم"
  },
  en: {
    title: "Content management", subtitle: "Connected to the CMS API — no demo data",
    search: "Search content…", all: "All", create: "New draft", reload: "Refresh",
    type: "Type", status: "Status", locale: "Language", list: "Content", edit: "Edit",
    noSelection: "Choose an item from the list.", noItems: "No matching content.", loading: "Loading…",
    titleField: "Title", summary: "Summary", body: "Body", seoTitle: "SEO title", seoDescription: "SEO description",
    save: "Save to server", review: "Submit for review", withdraw: "Return to draft",
    publish: "Publish", archive: "Archive", restore: "Restore", restoreVersion: "Restore version",
    versions: "Version history", audit: "Activity log", noHistory: "No history available.",
    draft: "Draft", reviewStatus: "In review", published: "Published", archived: "Archived",
    saved: "Saved on the server.", created: "Draft created on the server.",
    exported: "Content exported.", import: "Import drafts", importDone: "Import completed.",
    working: "Working…", failed: "The request failed.", dirty: "Unsaved changes",
    export: "Export JSON", version: "Version", updated: "Last updated", selected: "Selected",
    confirmArchive: "Archive this content?", error: "Server error"
  },
  ru: {
    title: "Управление контентом", subtitle: "Подключено к CMS API — без демонстрационных данных",
    search: "Поиск контента…", all: "Все", create: "Новый черновик", reload: "Обновить",
    type: "Тип", status: "Статус", locale: "Язык", list: "Контент", edit: "Редактирование",
    noSelection: "Выберите материал из списка.", noItems: "Ничего не найдено.", loading: "Загрузка…",
    titleField: "Заголовок", summary: "Описание", body: "Текст", seoTitle: "SEO-заголовок", seoDescription: "SEO-описание",
    save: "Сохранить на сервере", review: "Отправить на проверку", withdraw: "Вернуть в черновики",
    publish: "Опубликовать", archive: "В архив", restore: "Восстановить", restoreVersion: "Восстановить версию",
    versions: "История версий", audit: "Журнал действий", noHistory: "История недоступна.",
    draft: "Черновик", reviewStatus: "Проверка", published: "Опубликовано", archived: "Архив",
    saved: "Сохранено на сервере.", created: "Черновик создан на сервере.",
    exported: "Контент экспортирован.", import: "Импорт черновиков", importDone: "Импорт завершён.",
    working: "Выполняется…", failed: "Не удалось выполнить запрос.", dirty: "Есть несохранённые изменения",
    export: "Экспорт JSON", version: "Версия", updated: "Обновлено", selected: "Выбрано",
    confirmArchive: "Переместить материал в архив?", error: "Ошибка сервера"
  }
} as const;

function documentTitle(document: CmsContentDocument, locale: CmsLocale) {
  return document.translations[locale]?.title || document.translations.en?.title ||
    document.translations.ar?.title || document.slug;
}

function downloadJson(value: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Production-capable CMS UI. It is rendered only when an explicit remote data
 * source is supplied; this component has no preview-data or localStorage fallback.
 */
export function CmsRemoteAdminWorkbench({
  locale,
  dataSource
}: {
  locale: CmsLocale;
  dataSource: CmsWorkbenchDataSource;
}) {
  const t = words[locale];
  const session = useMemo(() => new CmsWorkbenchSession({ dataSource }), [dataSource]);
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [localeFilter, setLocaleFilter] = useState<CmsLocale | "all">("all");
  const [activeLocale, setActiveLocale] = useState<CmsLocale>(locale);
  const [form, setForm] = useState<Partial<Record<Field, string>>>({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const filters = useMemo(() => ({
    ...(status !== "all" ? { status } : {}),
    ...(type !== "all" ? { type } : {}),
    ...(localeFilter !== "all" ? { locale: localeFilter } : {}),
    ...(query.trim() ? { search: query.trim() } : {})
  }), [status, type, localeFilter, query]);

  useEffect(() => {
    session.load(filters).catch((error) => setNotice(error instanceof Error ? error.message : t.failed));
  }, [session, filters, t.failed]);

  const documents = snapshot.items as unknown as CmsContentDocument[];
  const selected = snapshot.detail?.document as CmsContentDocument | undefined;
  const translation = selected?.translations[activeLocale];
  const dirty = Object.keys(form).length > 0;
  const isBusy = busy || Boolean(snapshot.busyAction) || snapshot.status === "loading";

  useEffect(() => {
    setForm({});
    setNotice("");
  }, [snapshot.selectedId, selected?.version, activeLocale]);

  async function run(action: () => Promise<unknown>, success?: string) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await action();
      setForm({});
      if (success) setNotice(success);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.failed);
    } finally {
      setBusy(false);
    }
  }

  function edit(field: Field, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setNotice("");
  }

  async function createDraft() {
    await run(async () => {
      if (!globalThis.crypto?.randomUUID) throw new Error("Secure draft IDs are unavailable in this browser.");
      const draft = createCmsPreviewDraft("cms-" + globalThis.crypto.randomUUID(), "cms-editor") as CmsContentDocument;
      await session.createDraft(draft);
    }, t.created);
  }

  async function importFile(file?: File) {
    if (!file) return;
    await run(async () => {
      if (file.size > 2 * 1024 * 1024) throw new RangeError("Import files cannot exceed 2 MB.");
      const parsed: unknown = JSON.parse(await file.text());
      if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 50) {
        throw new TypeError("Import must contain between 1 and 50 content documents.");
      }
      await session.importDrafts(parsed);
    }, t.importDone);
  }

  async function save() {
    if (!selected || !dirty) return;
    const nextTranslation = { ...translation, ...form };
    await run(() => session.saveDraft({
      translations: { [activeLocale]: nextTranslation }
    }), t.saved);
  }

  const currentStatus = selected?.status;
  const statusLabel = (value: CmsStatus) => value === "draft" ? t.draft :
    value === "review" ? t.reviewStatus : value === "published" ? t.published : t.archived;

  return <main className="qam-cms qam-cms-remote" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-cms-header">
      <div><p>QAMARIYA / CMS</p><h1>{t.title}</h1><span>{t.subtitle}</span></div>
      <div className="qam-cms-header-actions">
        <button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => run(() => session.load(filters))}>{t.reload}</button>
        <button type="button" className="qam-cms-secondary" disabled={!snapshot.items.length} onClick={() => downloadJson(snapshot.items, "qamariya-cms-export.json")}>{t.export}</button>
        <label className="qam-cms-secondary" aria-disabled={isBusy}>{t.import}<input type="file" accept="application/json,.json" disabled={isBusy} hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void importFile(file); }} /></label>
        <button type="button" className="qam-cms-primary" disabled={isBusy} onClick={() => void createDraft()}>＋ {t.create}</button>
      </div>
    </header>

    <section className="qam-cms-stats" aria-label={t.title}>
      {(["draft", "review", "published", "archived"] as const).map((value) =>
        <article className="qam-cms-stat" key={value}><span>{statusLabel(value)}</span><strong>{snapshot.items.filter((item) => item.status === value).length}</strong></article>)}
      <article className="qam-cms-stat"><span>{t.selected}</span><strong>{snapshot.items.length}</strong></article>
    </section>

    <section className="qam-cms-toolbar" aria-label={t.list}>
      <label className="qam-cms-search"><span className="qam-cms-visually-hidden">{t.search}</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} /></label>
      <label><span>{t.status}</span><select value={status} onChange={(event) => setStatus(event.target.value as StatusFilter)}>{statuses.map((value) => <option key={value} value={value}>{value === "all" ? t.all : statusLabel(value)}</option>)}</select></label>
      <label><span>{t.type}</span><select value={type} onChange={(event) => setType(event.target.value as TypeFilter)}>{types.map((value) => <option key={value} value={value}>{value === "all" ? t.all : value}</option>)}</select></label>
      <label><span>{t.locale}</span><select value={localeFilter} onChange={(event) => setLocaleFilter(event.target.value as CmsLocale | "all")}><option value="all">{t.all}</option><option value="ar">العربية</option><option value="en">English</option><option value="ru">Русский</option></select></label>
    </section>

    {notice && <p className="qam-cms-notice" role="status" aria-live="polite">{notice}</p>}
    {snapshot.error !== null && snapshot.error !== undefined && <p className="qam-cms-notice" role="alert">{t.error}: {snapshot.error instanceof Error ? snapshot.error.message : t.failed}</p>}
    {snapshot.status === "loading" && <p role="status">{t.loading}</p>}

    <div className="qam-cms-layout">
      <section className="qam-cms-list-panel" aria-label={t.list}>
        <h2>{t.list} · {snapshot.items.length}</h2>
        {snapshot.items.length ? <ul className="qam-cms-list">
          {documents.map((item) => <li key={item.id}>
            <button type="button" className={snapshot.selectedId === item.id ? "is-selected" : ""} aria-current={snapshot.selectedId === item.id ? "true" : undefined} onClick={() => run(() => session.select(item.id))}>
              <strong>{documentTitle(item, locale)}</strong>
              <span>{item.slug} · {statusLabel(item.status as CmsStatus)}</span>
              <small>v{item.version} · {item.type}</small>
            </button>
          </li>)}
        </ul> : snapshot.status === "ready" ? <p>{t.noItems}</p> : null}
      </section>

      <section className="qam-cms-editor-panel" aria-label={t.edit}>
        {selected ? <>
          <header className="qam-cms-editor-heading">
            <div><h2>{documentTitle(selected, activeLocale)}</h2><p>{selected.slug} · {statusLabel(currentStatus!)} · v{selected.version}</p></div>
            <select aria-label={t.locale} value={activeLocale} onChange={(event) => setActiveLocale(event.target.value as CmsLocale)}>{locales.map((value) => <option key={value} value={value}>{value.toUpperCase()}</option>)}</select>
          </header>
          {fields.map((field) => <label className="qam-cms-field" key={field}>
            <span>{t[field === "title" ? "titleField" : field]}</span>
            {field === "body" ? <textarea rows={9} value={form[field] ?? translation?.[field] ?? ""} onChange={(event) => edit(field, event.target.value)} disabled={isBusy || currentStatus !== "draft"} /> :
              <input value={form[field] ?? translation?.[field] ?? ""} onChange={(event) => edit(field, event.target.value)} disabled={isBusy || currentStatus !== "draft"} />}
          </label>)}
          {dirty && <p className="qam-cms-workspace-status is-saving">{t.dirty}</p>}
          <div className="qam-cms-editor-actions">
            {currentStatus === "draft" && <button type="button" className="qam-cms-primary" disabled={isBusy || !dirty} onClick={() => void save()}>{t.save}</button>}
            {currentStatus === "draft" && <button type="button" className="qam-cms-secondary" disabled={isBusy || dirty} onClick={() => void run(() => session.submitForReview())}>{t.review}</button>}
            {currentStatus === "review" && <button type="button" className="qam-cms-secondary" disabled={isBusy} onClick={() => void run(() => session.withdrawFromReview())}>{t.withdraw}</button>}
            {currentStatus === "review" && <button type="button" className="qam-cms-primary" disabled={isBusy} onClick={() => void run(() => session.publish())}>{t.publish}</button>}
            {currentStatus !== "archived" && <button type="button" className="qam-cms-secondary" disabled={isBusy || dirty} onClick={() => { if (window.confirm(t.confirmArchive)) void run(() => session.archive()); }}>{t.archive}</button>}
            {currentStatus === "archived" && <button type="button" className="qam-cms-primary" disabled={isBusy} onClick={() => void run(() => session.restoreArchived())}>{t.restore}</button>}
          </div>
          <div className="qam-cms-remote-history">
            <section><h3>{t.versions}</h3>
              {snapshot.detail?.versions.length ? <ol>{snapshot.detail.versions.map((entry, index) => {
                const value = entry as { version?: number; createdAt?: string; created_at?: string; snapshot?: CmsContentDocument; document?: CmsContentDocument };
                const version = value.version ?? value.snapshot?.version ?? value.document?.version;
                return <li key={version ?? index}><span>v{version ?? "—"} · {value.createdAt ?? value.created_at ?? ""}</span>
                  {version && <button type="button" disabled={isBusy || dirty || currentStatus === "archived"} onClick={() => void run(() => session.restoreVersion(version))}>{t.restoreVersion}</button>}</li>;
              })}</ol> : <p>{t.noHistory}</p>}
            </section>
            <section><h3>{t.audit}</h3>
              {snapshot.detail?.audit.length ? <ol>{snapshot.detail.audit.map((entry, index) => <li key={index}><pre>{JSON.stringify(entry, null, 2)}</pre></li>)}</ol> : <p>{t.noHistory}</p>}
            </section>
          </div>
        </> : <p className="qam-cms-empty">{snapshot.status === "loading" ? t.loading : t.noSelection}</p>}
      </section>
    </div>
  </main>;
}
