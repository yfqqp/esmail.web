"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { EditorNode, EditorOperation, VisualPageDocument } from "./page-document.mjs";
import {
  applyEditorOperation,
  createEditorHistory,
  commitEditorHistory,
  undoEditorHistory,
  redoEditorHistory,
  parsePageDocument,
  serializePageDocument,
  getLocalizedNodeText
} from "./page-document.mjs";
import { VisualPageRenderer } from "./visual-page-renderer";
import { readLocalDraft, writeLocalDraft } from "./local-draft-store.mjs";
import { appendPageRevision, clearPageRevisions, readPageRevisions, restorePageRevision, writePageRevisions } from "./page-revision-history.mjs";
import { editorApi, EditorApiError } from "./editor-api-client.mjs";
import { createEditorSyncGate, reconcileEditorVersions } from "./editor-sync-gate.mjs";
import { addPageToWorkspace, pageDraftStorageKey, readPageWorkspace, removePageFromWorkspace, renamePageInWorkspace, writePageWorkspace } from "./page-workspace.mjs";
import { createEditorNodeId } from "./editor-node-id.mjs";
import { createPageWorkspaceBackup, parsePageWorkspaceBackup, restorePageWorkspaceBackup } from "./page-workspace-backup.mjs";
import { createPageWorkspaceTransaction } from "./page-workspace-transaction.mjs";

type Locale = "ar" | "en" | "ru";
type Breakpoint = "base" | "tablet" | "mobile";
type LocalDraftConflict = { document: VisualPageDocument | null; savedAt: string | null };

const labels: Record<Locale, Record<string, string>> = {
  ar: { title: "محرر قمرية المرئي", pages: "الصفحة", add: "إضافة عنصر", section: "قسم", container: "حاوية", grid: "شبكة", stack: "تكديس", heading: "عنوان", paragraph: "فقرة", image: "صورة", button: "زر", spacer: "مسافة", divider: "فاصل", properties: "الخصائص", content: "المحتوى", save: "حفظ محلي", undo: "تراجع", redo: "إعادة", preview: "معاينة", desktop: "أساسي", tablet: "لوحي", mobile: "جوال", remove: "حذف العنصر", empty: "اختر عنصراً من شجرة الصفحة لتعديل خصائصه.", status: "مسودة", locale: "لغة المعاينة", draftNotice: "مسودة محلية في هذا المتصفح · تُحفظ التغييرات تلقائياً على هذا الجهاز فقط.", loadingDraft: "جارٍ استعادة المسودة المحلية…", saveLocal: "حفظ المسودة", saving: "جارٍ الحفظ…", saved: "حُفظت على هذا الجهاز", saveError: "تعذّر الحفظ المحلي", restored: "تمت استعادة المسودة المحلية السابقة.", export: "تصدير JSON", import: "استيراد JSON", imported: "تم استيراد الصفحة والتحقق منها.", exported: "تم تجهيز ملف JSON للتنزيل.", width: "العرض", gap: "المسافة", columns: "عدد الأعمدة", tone: "النمط", padding: "الحشو", fit: "ملاءمة الصورة", ratio: "نسبة الصورة", variant: "شكل الزر", size: "الحجم", color: "لون النص", background: "لون الخلفية", fontSize: "حجم الخط", maxWidth: "أقصى عرض", radius: "استدارة الزوايا", textAlign: "محاذاة النص", margin: "الهامش", alignStart: "بداية", alignCenter: "وسط", alignEnd: "نهاية", toneLight: "فاتح", toneDark: "داكن", toneAccent: "مميّز", widthWide: "واسع", widthFull: "كامل", widthNarrow: "ضيّق", gapSmall: "صغير", gapMedium: "متوسط", gapLarge: "كبير", fitCover: "تغطية", fitContain: "احتواء", ratioAuto: "تلقائي", variantPrimary: "أساسي", variantSecondary: "ثانوي", variantOutline: "محدّد", sizeSmall: "صغير", sizeMedium: "متوسط", sizeLarge: "كبير", selectHint: "اضغط على عنصر في المعاينة لتحديده", pageAdd: "إنشاء", pageRename: "إعادة تسمية", pageRenamed: "تمت إعادة تسمية الصفحة وحفظ مسودتها وإصداراتها.", pageDuplicate: "نسخ الصفحة", pageDelete: "حذف الصفحة", pageSlug: "معرّف الصفحة", pagePlaceholder: "مثال: about", pageCreated: "تم إنشاء الصفحة المحلية.", pageDeleted: "تم حذف الصفحة المحلية.", pageConfirmDelete: "هل تريد حذف هذه الصفحة ومسودتها المحلية؟", pageInvalid: "استخدم أحرفاً إنجليزية صغيرة وأرقاماً وشرطات فقط.", pageExists: "توجد صفحة بهذا المعرّف بالفعل؛ غيّر معرّف الملف قبل استيراده.", workspaceLimit: "وصلت مساحة العمل إلى الحد الأقصى وهو 50 صفحة.", localRecovery: "وضع الاستعادة المحلي", remoteSynced: "تمت المزامنة مع الخادم", remoteSaving: "جارٍ الحفظ على الخادم…", remoteLoading: "جارٍ التحقق من الخادم…", remoteConflict: "تعارض مع نسخة الخادم", loadServerVersion: "تحميل نسخة الخادم", remoteVersionLoaded: "تم تحميل نسخة الخادم مع الاحتفاظ بتعديلاتك السابقة في سجل الإصدارات.", remoteForbidden: "يلزم تسجيل الدخول بمستوى AAL2", headingLevel: "مستوى العنوان", url: "الرابط", imageUrl: "رابط الصورة", altText: "النص البديل", moveUp: "نقل لأعلى", moveDown: "نقل لأسفل", duplicate: "تكرار", workspaceExport: "تصدير نسخة كاملة", workspaceImport: "استيراد نسخة كاملة", workspaceExported: "تم تصدير نسخة مساحة العمل بكل صفحاتها.", workspaceImported: "تمت استعادة مساحة العمل وكل صفحاتها.", workspaceImportLabel: "ملف نسخة مساحة العمل", revisions: "الإصدارات", revisionRestore: "استعادة الإصدار", revisionNone: "لا توجد إصدارات محفوظة", revisionRestored: "تمت استعادة الإصدار المحدد.", workspaceConfirmImport: "سيتم استبدال مساحة العمل المحلية الحالية بالكامل. هل تريد المتابعة؟", crossTabConflict: "تم تعديل مسودة هذه الصفحة في تبويب آخر. أوقفنا الحفظ التلقائي حتى تختار النسخة التي تريد الاحتفاظ بها.", crossTabDeleted: "حُذفت مسودة هذه الصفحة من تبويب آخر. يمكنك الاحتفاظ بنسختك الحالية أو التبديل إلى صفحة أخرى بعد حل التعارض.", loadOtherTab: "تحميل نسخة التبويب الآخر", keepMyVersion: "الاحتفاظ بنسختي واستبدال الأخرى", resolveConflictFirst: "حل تعارض التبويبات قبل متابعة الحفظ أو تغيير الصفحات.", overwriteConfirm: "سيتم استبدال نسخة التبويب الآخر بنسختك الحالية. هل تريد المتابعة؟", externalLoaded: "تم تحميل النسخة الأحدث من التبويب الآخر.", externalOverwritten: "تم الاحتفاظ بنسختك واستبدال النسخة الأخرى." },
  en: { title: "QAMARIYA visual editor", pages: "Page", add: "Add component", section: "Section", container: "Container", grid: "Grid", stack: "Stack", heading: "Heading", paragraph: "Paragraph", image: "Image", button: "Button", spacer: "Spacer", divider: "Divider", properties: "Properties", content: "Content", save: "Local save", undo: "Undo", redo: "Redo", preview: "Preview", desktop: "Base", tablet: "Tablet", mobile: "Mobile", remove: "Remove component", empty: "Select a component in the page tree to edit its properties.", status: "Draft", locale: "Preview language", draftNotice: "Browser-local draft · changes autosave on this device only.", loadingDraft: "Restoring your local draft…", saveLocal: "Save draft", saving: "Saving…", saved: "Saved on this device", saveError: "Local save failed", restored: "Previous local draft restored.", export: "Export JSON", import: "Import JSON", imported: "Page imported and validated.", exported: "JSON file prepared for download.", width: "Width", gap: "Gap", columns: "Columns", tone: "Tone", padding: "Padding", fit: "Image fit", ratio: "Image ratio", variant: "Button style", size: "Size", color: "Text color", background: "Background", fontSize: "Font size", maxWidth: "Maximum width", radius: "Corner radius", textAlign: "Text alignment", margin: "Margin", alignStart: "Start", alignCenter: "Center", alignEnd: "End", toneLight: "Light", toneDark: "Dark", toneAccent: "Accent", widthWide: "Wide", widthFull: "Full", widthNarrow: "Narrow", gapSmall: "Small", gapMedium: "Medium", gapLarge: "Large", fitCover: "Cover", fitContain: "Contain", ratioAuto: "Auto", variantPrimary: "Primary", variantSecondary: "Secondary", variantOutline: "Outline", sizeSmall: "Small", sizeMedium: "Medium", sizeLarge: "Large", selectHint: "Click a component in the preview to select it", pageAdd: "Create", pageRename: "Rename", pageRenamed: "Page, draft and revision history renamed.", pageDuplicate: "Duplicate page", pageDelete: "Delete page", pageSlug: "Page slug", pagePlaceholder: "e.g. about", pageCreated: "Local page created.", pageDeleted: "Local page deleted.", pageConfirmDelete: "Delete this page and its local draft?", pageInvalid: "Use lowercase English letters, numbers and hyphens only.", pageExists: "A page with this slug already exists. Change the imported slug before importing it.", workspaceLimit: "The workspace has reached its 50-page limit.", localRecovery: "Local recovery mode", remoteSynced: "Server synced", remoteSaving: "Saving to server…", remoteLoading: "Checking server…", remoteConflict: "Server conflict", loadServerVersion: "Load server version", remoteVersionLoaded: "Server version loaded. Your previous edits remain available in version history.", remoteForbidden: "Sign-in / AAL2 required", headingLevel: "Heading level", url: "URL", imageUrl: "Image URL", altText: "Alt text", moveUp: "Move up", moveDown: "Move down", duplicate: "Duplicate", workspaceExport: "Export workspace backup", workspaceImport: "Restore workspace backup", workspaceExported: "Complete workspace backup exported.", workspaceImported: "Workspace and all page drafts restored.", workspaceImportLabel: "Workspace backup file", revisions: "Versions", revisionRestore: "Restore version", revisionNone: "No saved versions", revisionRestored: "Selected version restored.", workspaceConfirmImport: "This replaces the entire current local workspace. Continue?", crossTabConflict: "This page draft changed in another tab. Autosave is paused until you choose which version to keep.", crossTabDeleted: "This page draft was deleted in another tab. Keep your current version or switch pages after resolving the conflict.", loadOtherTab: "Load the other tab version", keepMyVersion: "Keep my version and replace the other", resolveConflictFirst: "Resolve the tab conflict before saving or changing pages.", overwriteConfirm: "This replaces the other tab version with your current draft. Continue?", externalLoaded: "Loaded the latest version from the other tab.", externalOverwritten: "Your version was kept and the other version was replaced." },
  ru: { title: "Визуальный редактор QAMARIYA", pages: "Страница", add: "Добавить блок", section: "Секция", container: "Контейнер", grid: "Сетка", stack: "Стек", heading: "Заголовок", paragraph: "Абзац", image: "Изображение", button: "Кнопка", spacer: "Отступ", divider: "Разделитель", properties: "Свойства", content: "Содержимое", save: "Локальное сохранение", undo: "Отменить", redo: "Повторить", preview: "Предпросмотр", desktop: "Базовый", tablet: "Планшет", mobile: "Телефон", remove: "Удалить блок", empty: "Выберите блок в дереве страницы для редактирования.", status: "Черновик", locale: "Язык предпросмотра", draftNotice: "Локальный черновик браузера · изменения сохраняются только на этом устройстве.", loadingDraft: "Восстановление локального черновика…", saveLocal: "Сохранить черновик", saving: "Сохранение…", saved: "Сохранено на устройстве", saveError: "Не удалось сохранить", restored: "Предыдущий локальный черновик восстановлен.", export: "Экспорт JSON", import: "Импорт JSON", imported: "Страница импортирована и проверена.", exported: "Файл JSON подготовлен к загрузке.", width: "Ширина", gap: "Интервал", columns: "Колонки", tone: "Стиль", padding: "Отступ", fit: "Вписывание", ratio: "Пропорции", variant: "Стиль кнопки", size: "Размер", color: "Цвет текста", background: "Фон", fontSize: "Размер шрифта", maxWidth: "Макс. ширина", radius: "Скругление", textAlign: "Выравнивание", margin: "Внешний отступ", alignStart: "Начало", alignCenter: "Центр", alignEnd: "Конец", toneLight: "Светлый", toneDark: "Тёмный", toneAccent: "Акцент", widthWide: "Широкий", widthFull: "Полный", widthNarrow: "Узкий", gapSmall: "Маленький", gapMedium: "Средний", gapLarge: "Большой", fitCover: "Заполнение", fitContain: "Вписать", ratioAuto: "Авто", variantPrimary: "Основная", variantSecondary: "Вторичная", variantOutline: "Контурная", sizeSmall: "Маленький", sizeMedium: "Средний", sizeLarge: "Большой", selectHint: "Нажмите на элемент в предпросмотре, чтобы выбрать его", pageAdd: "Создать", pageRename: "Переименовать", pageRenamed: "Страница, черновик и история версий переименованы.", pageDuplicate: "Дублировать страницу", pageDelete: "Удалить страницу", pageSlug: "Адрес страницы", pagePlaceholder: "например, about", pageCreated: "Локальная страница создана.", pageDeleted: "Локальная страница удалена.", pageConfirmDelete: "Удалить эту страницу и её локальный черновик?", pageInvalid: "Используйте строчные латинские буквы, цифры и дефисы.", pageExists: "Страница с таким адресом уже существует. Измените адрес в файле перед импортом.", workspaceLimit: "Достигнут лимит рабочей области — 50 страниц.", localRecovery: "Локальное восстановление", remoteSynced: "Синхронизировано с сервером", remoteSaving: "Сохранение на сервере…", remoteLoading: "Проверка сервера…", remoteConflict: "Конфликт версий сервера", loadServerVersion: "Загрузить версию сервера", remoteVersionLoaded: "Версия сервера загружена. Предыдущие изменения сохранены в истории.", remoteForbidden: "Требуется вход с уровнем AAL2", headingLevel: "Уровень заголовка", url: "Ссылка", imageUrl: "URL изображения", altText: "Альтернативный текст", moveUp: "Переместить вверх", moveDown: "Переместить вниз", duplicate: "Дублировать", workspaceExport: "Экспорт резервной копии", workspaceImport: "Восстановить копию", workspaceExported: "Полная резервная копия экспортирована.", workspaceImported: "Рабочая область и все черновики восстановлены.", workspaceImportLabel: "Файл резервной копии", revisions: "Версии", revisionRestore: "Восстановить версию", revisionNone: "Нет сохранённых версий", revisionRestored: "Выбранная версия восстановлена.", workspaceConfirmImport: "Текущая локальная рабочая область будет полностью заменена. Продолжить?", crossTabConflict: "Черновик этой страницы изменён в другой вкладке. Автосохранение приостановлено до выбора версии.", crossTabDeleted: "Черновик этой страницы удалён в другой вкладке. Сохраните текущую версию или перейдите на другую страницу после разрешения конфликта.", loadOtherTab: "Загрузить версию из другой вкладки", keepMyVersion: "Оставить мою версию и заменить другую", resolveConflictFirst: "Разрешите конфликт вкладок перед сохранением или сменой страницы.", overwriteConfirm: "Текущий черновик заменит версию из другой вкладки. Продолжить?", externalLoaded: "Загружена последняя версия из другой вкладки.", externalOverwritten: "Ваша версия сохранена вместо другой." },
};

const initialDocument: VisualPageDocument = {
  id: "qam-home-page",
  slug: "home",
  status: "draft",
  version: 1,
  nodes: [{
    id: "hero-section",
    type: "section",
    props: { tone: "light", padding: "large" },
    children: [
      { id: "hero-container", type: "container", props: { width: "wide", gap: "large" }, children: [
        { id: "hero-heading", type: "heading", props: { level: 1, align: "start" }, content: { ar: "أفكار تتحوّل إلى أعمال لها معنى.", en: "Ideas shaped into meaningful work.", ru: "Идеи, превращённые в значимые проекты." } },
        { id: "hero-copy", type: "paragraph", props: { align: "start" }, content: { ar: "مساحة تجمع الهندسة والإبداع والتجارب الرقمية المفيدة.", en: "A space for engineering, creativity and useful digital experiences.", ru: "Пространство инженерии, творчества и полезных цифровых решений." } },
        { id: "hero-cta", type: "button", props: { href: "/en/projects", label: "Explore projects", variant: "primary" }, content: { ar: "استكشف المشاريع", en: "Explore projects", ru: "Посмотреть проекты" } }
      ]}
    ]
  }]
};

function makePageFromTemplate(slug: string, source: VisualPageDocument = initialDocument): VisualPageDocument {
  const page = structuredClone(source);
  return { ...page, id: `pg-${slug}`, slug, status: "draft", version: 1 };
}

function findNode(nodes: EditorNode[], id: string): EditorNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const nested = findNode(node.children ?? [], id);
    if (nested) return nested;
  }
  return undefined;
}

function findLocation(nodes: EditorNode[], id: string, parentId?: string): { parentId?: string; index: number } | undefined {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node.id === id) return { parentId, index };
    const nested = findLocation(node.children ?? [], id, node.id);
    if (nested) return nested;
  }
  return undefined;
}

function reidentifyTree(node: EditorNode, prefix: string, counter: { value: number }): EditorNode {
  const nextId = `${prefix}-${counter.value++}`;
  return {
    ...structuredClone(node),
    id: nextId,
    ...(node.children ? { children: node.children.map((child) => reidentifyTree(child, prefix, counter)) } : {})
  };
}

function makeNode(type: EditorNode["type"], id: string): EditorNode {
  const base: Record<EditorNode["type"], EditorNode> = {
    section: { id, type, props: { tone: "light", padding: "large" }, children: [] },
    container: { id, type, props: { width: "wide", gap: "medium" }, children: [] },
    grid: { id, type, props: { columns: 2, gap: "medium" }, children: [] },
    stack: { id, type, props: { align: "start", gap: "medium" }, children: [] },
    heading: { id, type, props: { level: 2, align: "start" }, content: { ar: "عنوان جديد", en: "New heading", ru: "Новый заголовок" } },
    paragraph: { id, type, props: { align: "start" }, content: { ar: "اكتب النص هنا", en: "Write your text here", ru: "Введите текст здесь" } },
    image: { id, type, props: { src: "/assets/profile.webp", alt: "Founder portrait", fit: "cover" } },
    button: { id, type, props: { href: "/en/about", label: "Learn more", variant: "primary" }, content: { ar: "اعرف المزيد", en: "Learn more", ru: "Подробнее" } },
    spacer: { id, type, props: { size: "medium" } },
    divider: { id, type, props: { tone: "subtle" } }
  };
  return base[type];
}

export function VisualEditorWorkbench() {
  const [locale, setLocale] = useState<Locale>("ar");
  const [breakpoint, setBreakpoint] = useState<Breakpoint>("base");
  const [history, setHistory] = useState(() => createEditorHistory(initialDocument));
  const [selectedId, setSelectedId] = useState("hero-heading");
  const [notice, setNotice] = useState("");
  const [localConflict, setLocalConflict] = useState<LocalDraftConflict | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [pageSlugs, setPageSlugs] = useState<string[]>(["home"]);
  const [revisions, setRevisions] = useState<Array<{id:string;savedAt:string;document:VisualPageDocument}>>([]);
  const [selectedRevisionId, setSelectedRevisionId] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [remoteStatus, setRemoteStatus] = useState<"offline" | "loading" | "synced" | "saving" | "conflict" | "forbidden">("offline");
  const [remoteReady, setRemoteReady] = useState(false);
  const remoteIdRef = useRef<string | null>(null);
  const remoteVersionRef = useRef<number | null>(null);
  const skipRemoteSnapshotRef = useRef<string | null>(null);
  const remoteGateRef = useRef<ReturnType<typeof createEditorSyncGate> | null>(null);
  if (!remoteGateRef.current) remoteGateRef.current = createEditorSyncGate();
  const [remoteError, setRemoteError] = useState("");
  const document = history.present;
  const draftKey = pageDraftStorageKey(document.slug);
  const t = labels[locale];
  const selected = useMemo(() => findNode(document.nodes, selectedId), [document, selectedId]);

  useEffect(() => {
    try {
      const workspace = readPageWorkspace(window.localStorage);
      const slugs = workspace?.slugs ?? ["home"];
      const activeSlug = workspace?.activeSlug ?? "home";
      setPageSlugs(slugs);
      const restored = readLocalDraft(window.localStorage, pageDraftStorageKey(activeSlug));
      const nextDocument = restored?.document ?? makePageFromTemplate(activeSlug);
      setHistory(createEditorHistory(nextDocument));
      setRevisions(readPageRevisions(window.localStorage, activeSlug));
      setSelectedRevisionId("");
      setSelectedId("hero-heading");
      if (restored) {
        setNotice(labels[locale].restored);
        setSaveStatus("saved");
      } else if (!workspace) {
        writePageWorkspace(window.localStorage, { slugs, activeSlug });
      }
      setDraftReady(true);
    } catch (error) {
      // Never replace a damaged workspace index or recovery draft with starter content.
      setNotice(error instanceof Error ? error.message : labels[locale].saveError);
      setSaveStatus("error");
    }
  // Workspace restoration intentionally runs once on mount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    const controller = new AbortController();
    const gate = remoteGateRef.current!;
    const slug = document.slug;
    const loadToken = gate.begin(slug);
    setRemoteReady(false);
    remoteIdRef.current = null;
    remoteVersionRef.current = null;
    setRemoteStatus("loading");
    editorApi.list({ limit: 100, search: slug, signal: controller.signal }).then((result) => {
      if (controller.signal.aborted || !gate.isCurrent(slug, loadToken)) return;
      const match = result.items.find((item) => item.slug === slug);
      remoteIdRef.current = match?.id ?? null;
      remoteVersionRef.current = match?.version ?? null;
      let requiresRemoteChoice = false;
      if (match) {
        const remoteDocument = match as unknown as VisualPageDocument;
        const localRecovery = readLocalDraft(window.localStorage, pageDraftStorageKey(slug));
        if (!localRecovery) {
          setHistory(createEditorHistory(remoteDocument));
          setSelectedId(remoteDocument.nodes[0]?.id ?? "");
        } else {
          const reconciliation = reconcileEditorVersions(
            { version: localRecovery.document.version, snapshot: serializePageDocument(localRecovery.document) },
            { version: remoteDocument.version, snapshot: serializePageDocument(remoteDocument) }
          );
          requiresRemoteChoice = reconciliation === "remote-ahead" || reconciliation === "same-version-conflict";
        }
      }
      gate.markReady(loadToken);
      setRemoteStatus(requiresRemoteChoice ? "conflict" : match ? "synced" : "offline");
      setRemoteReady(!requiresRemoteChoice);
      setRemoteError("");
    }).catch((error) => {
      if (controller.signal.aborted || !gate.isCurrent(slug, loadToken)) return;
      gate.markReady(loadToken);
      setRemoteStatus(error instanceof EditorApiError && error.status === 403 ? "forbidden" : "offline");
      setRemoteReady(true);
      setRemoteError(error instanceof EditorApiError && error.status === 403 ? "forbidden" : "unavailable");
    });
    return () => {
      controller.abort();
      gate.invalidateIfCurrent(slug, loadToken);
    };
  // Reconcile on page changes only; local drafts remain the recovery source.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftReady, document.slug]);

  // Detect writes from other tabs before autosave can replace a newer draft.
  useEffect(() => {
    if (!draftReady) return;
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || event.key !== draftKey) return;
      if (event.newValue === null) {
        setLocalConflict({ document: null, savedAt: null });
        setSaveStatus("error");
        return;
      }
      try {
        const external = readLocalDraft({
          getItem: () => event.newValue,
          setItem: () => undefined
        }, draftKey);
        if (!external) return;
        if (serializePageDocument(external.document) === serializePageDocument(document)) return;
        setLocalConflict({ document: external.document, savedAt: external.savedAt });
        setSaveStatus("error");
      } catch {
        // An unreadable external write is still a conflict; never overwrite it silently.
        setLocalConflict({ document: null, savedAt: null });
        setSaveStatus("error");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [draftReady, draftKey, document]);

  useEffect(() => {
    if (!draftReady || !remoteReady || localConflict) return;
    const slug = document.slug;
    const gate = remoteGateRef.current!;
    const saveToken = gate.capture(slug);
    if (saveToken === null) return;
    setSaveStatus("saving");
    const timeout = window.setTimeout(() => {
      if (!gate.isCurrent(slug, saveToken) || !gate.isReady(slug)) return;
      try {
        const nextRevisions = createPageWorkspaceTransaction(window.localStorage, [slug], () => {
          writeLocalDraft(window.localStorage, draftKey, document);
          const revisions = appendPageRevision(window.localStorage, slug, document);
          writePageWorkspace(window.localStorage, { slugs: pageSlugs.includes(slug) ? pageSlugs : [...pageSlugs, slug], activeSlug: slug });
          return revisions;
        });
        setRevisions(nextRevisions);
        setSaveStatus("saved");
        if (skipRemoteSnapshotRef.current === serializePageDocument(document)) {
          skipRemoteSnapshotRef.current = null;
          setRemoteStatus("synced");
          setRemoteError("");
          return;
        }
        skipRemoteSnapshotRef.current = null;
        setRemoteStatus("saving");
        const snapshot = structuredClone(document);
        const currentRemoteId = remoteIdRef.current;
        const currentRemoteVersion = remoteVersionRef.current;
        const pending = currentRemoteId && currentRemoteVersion !== null ? editorApi.update(currentRemoteId, snapshot, currentRemoteVersion) : editorApi.create(snapshot);
        pending.then((saved) => {
          if (!gate.isCurrent(slug, saveToken)) return;
          remoteIdRef.current = saved.id;
          remoteVersionRef.current = saved.version;
          setRemoteStatus("synced");
          setRemoteError("");
        }).catch((error) => {
          if (!gate.isCurrent(slug, saveToken)) return;
          if (error instanceof EditorApiError && error.code === "EDITOR_VERSION_CONFLICT") {
            setRemoteStatus("conflict");
            setRemoteError("The server page changed (version " + (error.actualVersion ?? "unknown") + "). Your local recovery draft is preserved. Reload the server version before saving again.");
          } else if (error instanceof EditorApiError && error.status === 403) {
            setRemoteStatus("forbidden");
            setRemoteError("Remote saving requires an authenticated editor session with AAL2.");
          } else {
            setRemoteStatus("offline");
            setRemoteError(error instanceof Error ? error.message : "Remote save unavailable; local recovery remains active.");
          }
        });
      } catch {
        if (gate.isCurrent(slug, saveToken)) setSaveStatus("error");
      }
    }, 700);
    return () => window.clearTimeout(timeout);
  }, [draftReady, remoteReady, document, draftKey, pageSlugs, localConflict]);

  // Flush the latest recoverable draft when the tab is backgrounded or closed.
  // The debounced autosave remains the normal path; this is a final synchronous safety net.
  useEffect(() => {
    if (!draftReady || localConflict) return;
    const persistRecoveryDraft = () => {
      try {
        createPageWorkspaceTransaction(window.localStorage, [document.slug], () => {
          writeLocalDraft(window.localStorage, draftKey, document);
          writePageWorkspace(window.localStorage, {
            slugs: pageSlugs.includes(document.slug) ? pageSlugs : [...pageSlugs, document.slug],
            activeSlug: document.slug
          });
        });
      } catch {
        setSaveStatus("error");
      }
    };
    const onVisibilityChange = () => {
      if (window.document.visibilityState === "hidden") persistRecoveryDraft();
    };
    window.addEventListener("pagehide", persistRecoveryDraft);
    window.document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", persistRecoveryDraft);
      window.document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [draftReady, draftKey, document, pageSlugs, localConflict]);

  function switchPage(slug: string) {
    if (localConflict) { setNotice(t.resolveConflictFirst); return; }
    try {
      const restored = readLocalDraft(window.localStorage, pageDraftStorageKey(slug));
      createPageWorkspaceTransaction(window.localStorage, [document.slug, slug], () => {
        writeLocalDraft(window.localStorage, draftKey, document);
        writePageWorkspace(window.localStorage, { slugs: pageSlugs, activeSlug: slug });
      });
      setHistory(createEditorHistory(restored?.document ?? makePageFromTemplate(slug)));
      setRevisions(readPageRevisions(window.localStorage, slug));
      setSelectedRevisionId("");
      setSelectedId("hero-heading");
      setNotice(restored ? labels[locale].restored : "");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : labels[locale].saveError);
    }
  }

  function createPage() {
    if (localConflict) { setNotice(t.resolveConflictFirst); return; }
    const slug = newPageSlug.trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 60) {
      setNotice(t.pageInvalid);
      return;
    }
    try {
      const workspace = addPageToWorkspace({ schemaVersion: 1, slugs: pageSlugs, activeSlug: document.slug }, slug);
      const nextDocument = makePageFromTemplate(slug);
      createPageWorkspaceTransaction(window.localStorage, [document.slug, slug], () => {
        writeLocalDraft(window.localStorage, draftKey, document);
        writeLocalDraft(window.localStorage, pageDraftStorageKey(slug), nextDocument);
        writePageWorkspace(window.localStorage, workspace);
      });
      setPageSlugs(workspace.slugs);
      setHistory(createEditorHistory(nextDocument));
      setRevisions(readPageRevisions(window.localStorage, slug));
      setSelectedRevisionId("");
      setSelectedId("hero-heading");
      setNewPageSlug("");
      setNotice(t.pageCreated);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.saveError);
    }
  }

  function renamePage() {
    if (localConflict) { setNotice(t.resolveConflictFirst); return; }
    const nextSlug = newPageSlug.trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(nextSlug) || nextSlug.length > 60) { setNotice(t.pageInvalid); return; }
    if (nextSlug === document.slug) { setNotice(t.pageExists); return; }
    if (pageSlugs.includes(nextSlug)) { setNotice(t.pageExists); return; }
    try {
      const previousSlug = document.slug;
      const renamedDocument = parsePageDocument(JSON.stringify({ ...document, slug: nextSlug }));
      const workspace = renamePageInWorkspace({ schemaVersion: 1, slugs: pageSlugs, activeSlug: previousSlug }, previousSlug, nextSlug);
      const renamedRevisions = readPageRevisions(window.localStorage, previousSlug).map((revision) => ({
        ...revision,
        document: parsePageDocument(JSON.stringify({ ...revision.document, slug: nextSlug }))
      }));
      createPageWorkspaceTransaction(window.localStorage, [previousSlug, nextSlug], () => {
        writeLocalDraft(window.localStorage, pageDraftStorageKey(nextSlug), renamedDocument);
        writePageRevisions(window.localStorage, nextSlug, renamedRevisions);
        window.localStorage.removeItem(draftKey);
        clearPageRevisions(window.localStorage, previousSlug);
        writePageWorkspace(window.localStorage, workspace);
      });
      setPageSlugs(workspace.slugs);
      setHistory(createEditorHistory(renamedDocument));
      setRevisions(readPageRevisions(window.localStorage, nextSlug));
      setSelectedRevisionId("");
      setNewPageSlug("");
      setSaveStatus("saved");
      setNotice(t.pageRenamed);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.saveError);
    }
  }

  function duplicatePage() {
    if (localConflict) { setNotice(t.resolveConflictFirst); return; }
    let slug = `${document.slug}-copy`.slice(0, 60);
    let suffix = 2;
    while (pageSlugs.includes(slug)) {
      const ending = `-${suffix++}`;
      slug = `${document.slug.slice(0, 60 - ending.length)}${ending}`;
    }
    try {
      const workspace = addPageToWorkspace({ schemaVersion: 1, slugs: pageSlugs, activeSlug: document.slug }, slug);
      const duplicate = makePageFromTemplate(slug, document);
      createPageWorkspaceTransaction(window.localStorage, [document.slug, slug], () => {
        writeLocalDraft(window.localStorage, draftKey, document);
        writeLocalDraft(window.localStorage, pageDraftStorageKey(slug), duplicate);
        writePageWorkspace(window.localStorage, workspace);
      });
      setPageSlugs(workspace.slugs);
      setHistory(createEditorHistory(duplicate));
      setRevisions(readPageRevisions(window.localStorage, slug));
      setSelectedRevisionId("");
      setSelectedId("hero-heading");
      setNotice(t.pageCreated);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.saveError);
    }
  }

  function deletePage() {
    if (localConflict) { setNotice(t.resolveConflictFirst); return; }
    if (pageSlugs.length <= 1) return;
    if (!window.confirm(t.pageConfirmDelete)) return;
    try {
      const workspace = removePageFromWorkspace({ schemaVersion: 1, slugs: pageSlugs, activeSlug: document.slug }, document.slug);
      const restored = readLocalDraft(window.localStorage, pageDraftStorageKey(workspace.activeSlug));
      createPageWorkspaceTransaction(window.localStorage, [document.slug, workspace.activeSlug], () => {
        window.localStorage.removeItem(draftKey);
        clearPageRevisions(window.localStorage, document.slug);
        writePageWorkspace(window.localStorage, workspace);
      });
      setPageSlugs(workspace.slugs);
      setHistory(createEditorHistory(restored?.document ?? makePageFromTemplate(workspace.activeSlug)));
      setRevisions(readPageRevisions(window.localStorage, workspace.activeSlug));
      setSelectedRevisionId("");
      setSelectedId("hero-heading");
      setNotice(t.pageDeleted);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.saveError);
    }
  }

  function restoreSelectedRevision() {
    if (localConflict) { setNotice(t.resolveConflictFirst); return; }
    if (!selectedRevisionId) return;
    try {
      const restored = createPageWorkspaceTransaction(window.localStorage, [document.slug], () => {
        writeLocalDraft(window.localStorage, draftKey, document);
        appendPageRevision(window.localStorage, document.slug, document);
        const selected = restorePageRevision(window.localStorage, document.slug, selectedRevisionId);
        if (!selected) throw new Error("The selected revision is no longer available.");
        writeLocalDraft(window.localStorage, draftKey, selected.document);
        return selected;
      });
      setHistory(createEditorHistory(restored.document));
      setSelectedId(restored.document.nodes[0]?.id ?? "");
      setRevisions(readPageRevisions(window.localStorage, document.slug));
      setSelectedRevisionId("");
      setSaveStatus("saved");
      setNotice(t.revisionRestored);
    } catch (error) { setNotice(error instanceof Error ? error.message : t.saveError); }
  }

  function loadOtherTabVersion() {
    if (!localConflict?.document) return;
    try {
      const externalDocument = localConflict.document;
      setHistory(createEditorHistory(externalDocument));
      setSelectedId((current) => findNode(externalDocument.nodes, current) ? current : externalDocument.nodes[0]?.id ?? "");
      setRevisions(readPageRevisions(window.localStorage, document.slug));
      setLocalConflict(null);
      setSaveStatus("saved");
      setNotice(t.externalLoaded);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.saveError);
    }
  }

  function keepMyVersion() {
    if (!localConflict || !window.confirm(t.overwriteConfirm)) return;
    try {
      let resolvedDocument: VisualPageDocument | null = null;
      const nextRevisions = createPageWorkspaceTransaction(window.localStorage, [document.slug], () => {
        const latestVersion = readPageRevisions(window.localStorage, document.slug)[0]?.document.version ?? document.version;
        if (!Number.isSafeInteger(latestVersion) || latestVersion >= Number.MAX_SAFE_INTEGER) {
          throw new RangeError("The page version cannot be advanced safely.");
        }
        // Conflict resolution is a new revision, even when keeping the older tab's content.
        resolvedDocument = { ...document, version: Math.max(document.version, latestVersion) + 1 };
        writeLocalDraft(window.localStorage, draftKey, resolvedDocument);
        const revisions = appendPageRevision(window.localStorage, document.slug, resolvedDocument);
        writePageWorkspace(window.localStorage, {
          slugs: pageSlugs.includes(document.slug) ? pageSlugs : [...pageSlugs, document.slug],
          activeSlug: document.slug
        });
        return revisions;
      });
      if (!resolvedDocument) throw new Error("The local version could not be resolved.");
      setHistory((current) => ({ ...current, present: resolvedDocument! }));
      setRevisions(nextRevisions);
      setLocalConflict(null);
      setSaveStatus("saved");
      setNotice(t.externalOverwritten);
    } catch (error) {
      setSaveStatus("error");
      setNotice(error instanceof Error ? error.message : t.saveError);
    }
  }

  function saveDraftNow() {
    if (localConflict) { setNotice(t.resolveConflictFirst); return; }
    try {
      const nextRevisions = createPageWorkspaceTransaction(window.localStorage, [document.slug], () => {
        writeLocalDraft(window.localStorage, draftKey, document);
        return appendPageRevision(window.localStorage, document.slug, document);
      });
      setRevisions(nextRevisions);
      setSaveStatus("saved");
      setNotice(labels[locale].saved);
    } catch (error) {
      setSaveStatus("error");
      setNotice(error instanceof Error ? error.message : labels[locale].saveError);
    }
  }

  async function loadRemoteVersion() {
    const remoteId = remoteIdRef.current;
    if (remoteStatus !== "conflict" || !remoteId) return;
    const slug = document.slug;
    const gate = remoteGateRef.current!;
    const token = gate.begin(slug);
    setRemoteReady(false);
    setRemoteStatus("loading");
    try {
      const latest = await editorApi.get(remoteId);
      if (!gate.isCurrent(slug, token)) return;
      const serverDocument = parsePageDocument(JSON.stringify(latest));
      if (serverDocument.slug !== slug) throw new Error("The server returned a different page.");
      const nextRevisions = createPageWorkspaceTransaction(window.localStorage, [slug], () => {
        const revisions = appendPageRevision(window.localStorage, slug, document);
        writeLocalDraft(window.localStorage, draftKey, serverDocument);
        writePageWorkspace(window.localStorage, {
          slugs: pageSlugs.includes(slug) ? pageSlugs : [...pageSlugs, slug],
          activeSlug: slug
        });
        return revisions;
      });
      remoteIdRef.current = latest.id;
      remoteVersionRef.current = latest.version;
      skipRemoteSnapshotRef.current = serializePageDocument(serverDocument);
      setRevisions(nextRevisions);
      setHistory(createEditorHistory(serverDocument));
      setSelectedId((current) => findNode(serverDocument.nodes, current) ? current : serverDocument.nodes[0]?.id ?? "");
      setSelectedRevisionId("");
      setSaveStatus("saved");
      setRemoteError("");
      setRemoteStatus("synced");
      setRemoteReady(true);
      gate.markReady(token);
      setNotice(t.remoteVersionLoaded);
    } catch (error) {
      if (!gate.isCurrent(slug, token)) return;
      setRemoteStatus("conflict");
      setRemoteError(error instanceof Error ? error.message : "The server version could not be loaded.");
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (["INPUT", "TEXTAREA", "SELECT"] as string[]).includes(target.tagName)) return;
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        setHistory((current) => event.shiftKey ? redoEditorHistory(current, "local-editor-session") : undoEditorHistory(current, "local-editor-session"));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function exportWorkspace() {
    try {
      const serialized = createPageWorkspaceBackup(window.localStorage, { slugs: pageSlugs, activeSlug: document.slug }, document);
      const blob = new Blob([serialized], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = "qamariya-editor-workspace-backup.json";
      window.document.body.appendChild(link);
      link.click();
      // Keep the connected anchor alive briefly so Chromium can begin the blob download.
      window.setTimeout(() => {
        link.remove();
        URL.revokeObjectURL(url);
      }, 1000);
      setNotice(t.workspaceExported);
    } catch (error) {
      console.error("QAMARIYA workspace backup export failed", error);
      setNotice(error instanceof Error ? error.message : "The workspace could not be exported.");
    }
  }

  async function importWorkspace(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (localConflict) { setNotice(t.resolveConflictFirst); input.value = ""; return; }
    try {
      if (file.size > 5 * 1024 * 1024) throw new RangeError("Workspace backup files must not exceed 5 MB.");
      const backup = parsePageWorkspaceBackup(await file.text());
      if (!window.confirm(t.workspaceConfirmImport)) return;
      const result = restorePageWorkspaceBackup(window.localStorage, backup);
      const active = backup.pages.find((page) => page.slug === result.workspace.activeSlug);
      if (!active) throw new Error("The restored active page is missing.");
      setPageSlugs(result.workspace.slugs);
      setHistory(createEditorHistory(active.document));
      setRevisions(readPageRevisions(window.localStorage, active.slug));
      setSelectedRevisionId("");
      setSelectedId(active.document.nodes[0]?.id ?? "");
      setSaveStatus("saved");
      setNotice(t.workspaceImported);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The workspace could not be restored.");
    } finally {
      input.value = "";
    }
  }

  function exportPage() {
    try {
      const blob = new Blob([serializePageDocument(document)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = `qamariya-${document.slug}-v${document.version}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t.exported);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The page could not be exported.");
    }
  }

  async function importPage(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (localConflict) { setNotice(t.resolveConflictFirst); input.value = ""; return; }
    try {
      if (file.size > 1_000_000) throw new RangeError("Import files must be no larger than 1 MB.");
      const imported = parsePageDocument(await file.text());
      if (imported.slug !== document.slug && pageSlugs.includes(imported.slug)) {
        throw new Error(t.pageExists);
      }
      if (!pageSlugs.includes(imported.slug) && pageSlugs.length >= 50) {
        throw new Error(t.workspaceLimit);
      }
      const nextSlugs = pageSlugs.includes(imported.slug) ? pageSlugs : [...pageSlugs, imported.slug];
      const nextRevisions = createPageWorkspaceTransaction(window.localStorage, [...new Set([document.slug, imported.slug])], () => {
        writeLocalDraft(window.localStorage, draftKey, document);
        writeLocalDraft(window.localStorage, pageDraftStorageKey(imported.slug), imported);
        const revisions = appendPageRevision(window.localStorage, imported.slug, imported);
        writePageWorkspace(window.localStorage, { slugs: nextSlugs, activeSlug: imported.slug });
        return revisions;
      });
      setPageSlugs(nextSlugs);
      setHistory(createEditorHistory(imported));
      setRevisions(nextRevisions);
      setSelectedRevisionId("");
      setSelectedId(imported.nodes[0]?.id ?? "");
      setSaveStatus("saved");
      setNotice(t.imported);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The page could not be imported.");
    } finally {
      input.value = "";
    }
  }

  function commit(operation: EditorOperation) {
    try {
      setHistory((current) => commitEditorHistory(current, operation, "local-editor-session"));
      setNotice("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The edit could not be applied.");
    }
  }

  function updateText(value: string) {
    if (!selected) return;
    commit({ type: "set-content", nodeId: selected.id, locale, value });
  }

  function updateProperty(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    if (!selected) return;
    const key = event.currentTarget.name;
    const value = event.currentTarget.value;
    if (key === "level") commit({ type: "set-props", nodeId: selected.id, props: { level: Number(value) } });
    else commit({ type: "set-props", nodeId: selected.id, props: { [key]: value } });
  }

  function moveSelected(offset: -1 | 1) {
    if (!selected) return;
    const location = findLocation(document.nodes, selected.id);
    if (!location) return;
    const siblings = location.parentId ? findNode(document.nodes, location.parentId)?.children ?? [] : document.nodes;
    const nextIndex = location.index + offset;
    if (nextIndex < 0 || nextIndex >= siblings.length) return;
    commit({ type: "move", nodeId: selected.id, parentId: location.parentId, index: nextIndex });
  }

  function duplicateSelected() {
    if (!selected) return;
    const location = findLocation(document.nodes, selected.id);
    if (!location) return;
    const clone = reidentifyTree(selected, `copy-${document.version + 1}`, { value: 0 });
    commit({ type: "add", node: clone, parentId: location.parentId, index: location.index + 1 });
    setSelectedId(clone.id);
  }

  function addComponent(type: EditorNode["type"]) {
    const id = createEditorNodeId(document.version + 1);
    const node = makeNode(type, id);
    const parent = selected && (["section", "container", "grid", "stack"] as string[]).includes(selected.type) ? selected.id : undefined;
    commit({ type: "add", node, parentId: parent });
    setSelectedId(id);
  }

  const selectedText = selected ? getLocalizedNodeText(selected, locale) : "";

  if (!draftReady) {
    return <main className="qam-editor" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} aria-busy="true">
      <header className="qam-editor-topbar"><div><strong>{t.title}</strong><span>QAMARIYA / STUDIO</span></div></header>
      <p className="qam-editor-notice" role={saveStatus === "error" ? "alert" : "status"}>{notice || t.loadingDraft}</p>
    </main>;
  }

  return <main className="qam-editor" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
    <header className="qam-editor-topbar">
      <div><strong>{t.title}</strong><span>QAMARIYA / STUDIO</span></div>
      <div className="qam-editor-toolbar">
        <label>{t.locale}<select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}><option value="ar">العربية</option><option value="en">English</option><option value="ru">Русский</option></select></label>
        <label>{t.pages}<select aria-label={t.pages} value={document.slug} onChange={(event) => switchPage(event.target.value)}>{pageSlugs.map((slug) => <option key={slug} value={slug}>/{slug}</option>)}</select></label>
        <label className="qam-editor-page-slug">{t.pageSlug}<input aria-label={t.pageSlug} value={newPageSlug} onChange={(event) => setNewPageSlug(event.target.value)} placeholder={t.pagePlaceholder} maxLength={60} /></label>
        <button type="button" onClick={createPage}>{t.pageAdd}</button>
        <button type="button" onClick={renamePage} disabled={Boolean(localConflict)}>{t.pageRename}</button>
        <button type="button" onClick={duplicatePage}>{t.pageDuplicate}</button>
        <button type="button" onClick={deletePage} disabled={pageSlugs.length <= 1}>{t.pageDelete}</button>
        <button type="button" onClick={() => setHistory((current) => undoEditorHistory(current, "local-editor-session"))} disabled={!history.past.length}>{t.undo}</button>
        <button type="button" onClick={() => setHistory((current) => redoEditorHistory(current, "local-editor-session"))} disabled={!history.future.length}>{t.redo}</button>
        <button type="button" className="qam-editor-save" onClick={saveDraftNow} disabled={Boolean(localConflict)}>{t.saveLocal}</button><span className={`qam-editor-save-status is-${saveStatus}`} role="status" aria-live="polite">{saveStatus === "saving" ? t.saving : saveStatus === "saved" ? t.saved : saveStatus === "error" ? t.saveError : ""}</span><label className="qam-editor-revision-picker">{t.revisions}<select aria-label={t.revisions} value={selectedRevisionId} onChange={(event) => setSelectedRevisionId(event.target.value)}><option value="">{revisions.length ? t.revisions : t.revisionNone}</option>{revisions.map((revision) => <option key={revision.id} value={revision.id}>{new Date(revision.savedAt).toLocaleString(locale === "ar" ? "ar" : locale === "ru" ? "ru-RU" : "en-GB")} · v{revision.document.version}</option>)}</select></label><button type="button" onClick={restoreSelectedRevision} disabled={!selectedRevisionId}>{t.revisionRestore}</button><button type="button" onClick={exportPage}>{t.export}</button><button type="button" onClick={exportWorkspace}>{t.workspaceExport}</button><label className="qam-editor-file-import">{t.workspaceImport}<input aria-label={t.workspaceImportLabel} type="file" accept="application/json,.json" onChange={importWorkspace} /></label>
        <label className="qam-editor-file-import">{t.import}<input type="file" accept="application/json,.json" onChange={importPage} /></label>
      </div>
    </header>
    <div className="qam-editor-notice">{t.draftNotice} <span>{t.status} · v{document.version}</span><span className={"qam-editor-remote-status is-" + remoteStatus} role="status" aria-live="polite">{remoteStatus === "synced" ? t.remoteSynced : remoteStatus === "saving" ? t.remoteSaving : remoteStatus === "loading" ? t.remoteLoading : remoteStatus === "conflict" ? t.remoteConflict : remoteStatus === "forbidden" ? t.remoteForbidden : t.localRecovery}</span></div>
    {remoteStatus === "conflict" && <button type="button" onClick={loadRemoteVersion}>{t.loadServerVersion}</button>}
    {localConflict && <section className="qam-editor-conflict" role="alert" aria-live="assertive">
      <div><strong>{t.crossTabConflict}</strong><p>{localConflict.document ? t.crossTabConflict : t.crossTabDeleted}</p></div>
      <div className="qam-editor-conflict-actions">
        <button type="button" onClick={loadOtherTabVersion} disabled={!localConflict.document}>{t.loadOtherTab}</button>
        <button type="button" onClick={keepMyVersion}>{t.keepMyVersion}</button>
      </div>
    </section>}
    <div className="qam-editor-layout">
      <aside className="qam-editor-sidebar">
        <div className="qam-editor-panel-title"><strong>{t.pages}</strong><span>/home</span></div>
        <div className="qam-editor-tree">
          {document.nodes.map((node) => <TreeNode key={node.id} node={node} selectedId={selectedId} onSelect={setSelectedId} labels={t} />)}
        </div>
        <div className="qam-editor-add">
          <strong>{t.add}</strong>
          <div className="qam-editor-add-grid">
            {(["section", "container", "grid", "stack", "heading", "paragraph", "image", "button", "spacer", "divider"] as const).map((type) => <button key={type} type="button" onClick={() => addComponent(type)}>+ {t[type]}</button>)}
          </div>
        </div>
      </aside>
      <section className="qam-editor-stage" aria-label={t.preview}>
        <div className="qam-editor-stagebar">
          <div><span className="qam-editor-live-dot" />{t.preview}</div>
          <div className="qam-editor-breakpoints">
            {(["base", "tablet", "mobile"] as const).map((item) => <button key={item} type="button" aria-pressed={breakpoint === item} onClick={() => setBreakpoint(item)}>{t[item]}</button>)}
          </div>
        </div>
        <div className={`qam-editor-preview qam-preview-${breakpoint}`}>
          <p className="qam-editor-select-hint">{t.selectHint}</p>
          <VisualPageRenderer document={document} locale={locale} selectedId={selectedId} onSelect={setSelectedId} />
        </div>
      </section>
      <aside className="qam-editor-inspector">
        <div className="qam-editor-panel-title"><strong>{t.properties}</strong><span>{selected?.type ?? "—"}</span></div>
        {selected ? <div className="qam-editor-fields">
          {(selected.type === "heading" || selected.type === "paragraph" || selected.type === "button") && <label>{t.content}<textarea value={selectedText} onChange={(event) => updateText(event.target.value)} rows={4} /></label>}
          {selected.type === "heading" && <label>{t.headingLevel}<select name="level" value={String(selected.props.level ?? 2)} onChange={updateProperty}><option value="1">H1</option><option value="2">H2</option><option value="3">H3</option><option value="4">H4</option></select></label>}
          {selected.type === "button" && <label>{t.url}<input name="href" value={String(selected.props.href ?? "")} onChange={updateProperty} /></label>}
          {selected.type === "image" && <><label>{t.imageUrl}<input name="src" value={String(selected.props.src ?? "")} onChange={updateProperty} /></label><label>{t.altText}<input name="alt" value={String(selected.props.alt ?? "")} onChange={updateProperty} /></label></>}
          {(["heading", "paragraph", "container", "stack"] as string[]).includes(selected.type) && <label>{t.textAlign}<select value={String(selected.props.align ?? "start")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { align: event.target.value } })}><option value="start">{t.alignStart}</option><option value="center">{t.alignCenter}</option><option value="end">{t.alignEnd}</option></select></label>}
          {selected.type === "section" && <><label>{t.tone}<select value={String(selected.props.tone ?? "light")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { tone: event.target.value } })}><option value="light">{t.toneLight}</option><option value="dark">{t.toneDark}</option><option value="accent">{t.toneAccent}</option></select></label><label>{t.width}<select value={String(selected.props.width ?? "wide")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { width: event.target.value } })}><option value="wide">{t.widthWide}</option><option value="full">{t.widthFull}</option><option value="narrow">{t.widthNarrow}</option></select></label></>}
          {selected.type === "container" && <><label>{t.width}<select value={String(selected.props.width ?? "wide")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { width: event.target.value } })}><option value="wide">{t.widthWide}</option><option value="full">{t.widthFull}</option><option value="narrow">{t.widthNarrow}</option></select></label><label>{t.gap}<select value={String(selected.props.gap ?? "medium")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { gap: event.target.value } })}><option value="small">{t.gapSmall}</option><option value="medium">{t.gapMedium}</option><option value="large">{t.gapLarge}</option></select></label></>}
          {selected.type === "grid" && <><label>{t.columns}<select value={String(selected.props.columns ?? 2)} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { columns: Number(event.target.value) } })}><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label><label>{t.gap}<select value={String(selected.props.gap ?? "medium")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { gap: event.target.value } })}><option value="small">{t.gapSmall}</option><option value="medium">{t.gapMedium}</option><option value="large">{t.gapLarge}</option></select></label></>}
          {selected.type === "stack" && <label>{t.gap}<select value={String(selected.props.gap ?? "medium")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { gap: event.target.value } })}><option value="small">{t.gapSmall}</option><option value="medium">{t.gapMedium}</option><option value="large">{t.gapLarge}</option></select></label>}
          {selected.type === "image" && <><label>{t.fit}<select value={String(selected.props.fit ?? "cover")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { fit: event.target.value } })}><option value="cover">{t.fitCover}</option><option value="contain">{t.fitContain}</option></select></label><label>{t.ratio}<select value={String(selected.props.ratio ?? "auto")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { ratio: event.target.value } })}><option value="auto">{t.ratioAuto}</option><option value="16/9">16:9</option><option value="4/3">4:3</option><option value="1/1">1:1</option></select></label></>}
          {selected.type === "button" && <label>{t.variant}<select value={String(selected.props.variant ?? "primary")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { variant: event.target.value } })}><option value="primary">{t.variantPrimary}</option><option value="secondary">{t.variantSecondary}</option><option value="outline">{t.variantOutline}</option></select></label>}
          {selected.type === "spacer" && <label>{t.size}<select value={String(selected.props.size ?? "medium")} onChange={(event) => commit({ type: "set-props", nodeId: selected.id, props: { size: event.target.value } })}><option value="small">{t.sizeSmall}</option><option value="medium">{t.sizeMedium}</option><option value="large">{t.sizeLarge}</option></select></label>}
          {(["heading", "paragraph", "container", "grid", "stack", "section"] as string[]).includes(selected.type) && <div className="qam-editor-style-fields">
            {([{key:"color",label:t.color,placeholder:"#0E1117"},{key:"backgroundColor",label:t.background,placeholder:"#F7F4EC"},{key:"fontSize",label:t.fontSize,placeholder:"1.5rem"},{key:"maxWidth",label:t.maxWidth,placeholder:"960px"},{key:"borderRadius",label:t.radius,placeholder:"12px"},{key:"padding",label:t.padding,placeholder:"24px"},{key:"margin",label:t.margin,placeholder:"16px"},{key:"gap",label:t.gap,placeholder:"16px"},{key:"textAlign",label:t.textAlign,placeholder:"center"}] as const).map((field) => <label key={field.key}>{field.label}<input type="text" value={selected.styles?.[breakpoint]?.[field.key] ?? ""} placeholder={field.placeholder} onChange={(event) => commit({ type: "set-styles", nodeId: selected.id, breakpoint, styles: { [field.key]: event.target.value } })} /></label>)}
          </div>}
          <div className="qam-editor-node-actions">
            <button type="button" onClick={() => moveSelected(-1)}>{t.moveUp}</button>
            <button type="button" onClick={() => moveSelected(1)}>{t.moveDown}</button>
            <button type="button" onClick={duplicateSelected}>{t.duplicate}</button>
          </div>
          <button className="qam-editor-danger" type="button" disabled={document.nodes.length === 1 && document.nodes[0]?.id === selected.id} onClick={() => { commit({ type: "remove", nodeId: selected.id }); setSelectedId(document.nodes[0]?.id ?? ""); }}>{t.remove}</button>
        </div> : <p className="qam-editor-empty">{t.empty}</p>}
        {remoteError && <p className="qam-editor-error" role="alert">{remoteError}</p>}{notice && <p className="qam-editor-error" role="alert">{notice}</p>}
      </aside>
    </div>
  </main>;
}

function TreeNode({ node, selectedId, onSelect, labels }: { node: EditorNode; selectedId: string; onSelect: (id: string) => void; labels: Record<string, string> }) {
  return <div className="qam-editor-tree-node">
    <button type="button" className={selectedId === node.id ? "is-selected" : ""} onClick={() => onSelect(node.id)} aria-pressed={selectedId === node.id}><span aria-hidden="true">◇</span>{labels[node.type] ?? node.type}<small>{node.id}</small></button>
    {node.children?.map((child) => <div className="qam-editor-tree-child" key={child.id}><TreeNode node={child} selectedId={selectedId} onSelect={onSelect} labels={labels} /></div>)}
  </div>;
}
