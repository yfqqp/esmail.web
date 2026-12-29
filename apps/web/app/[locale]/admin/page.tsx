"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AdminTotpPanel } from "../../../lib/admin/admin-totp-panel";
import { AdminCmsWorkspace } from "../../../lib/cms/admin-cms-workspace";
import { AdminAiWorkspace } from "../../../lib/ai/admin-ai-workspace";
import { SocialLinksManager } from "../../../lib/cms/social-links-manager";
import { MediaLibraryWorkbench } from "../../../lib/media/media-library-workbench";
import { MediaUploadApiClient } from "../../../lib/media/media-upload-api-client.mjs";

type Locale = "ar" | "en" | "ru";
type WorkspaceTab = "home" | "content" | "media" | "social" | "ai" | "audit" | "security";
type CmsMediaUsageSummary = { assetId?: string; url: string; documentCount: number; placementCount: number; matchType: "verified-id" | "url-only" };
type AuditItem = { id: string; actorId: string; task: string; locale: string; provider: string; model: string; usedFallback: boolean; inputCharacters: number; outputCharacters: number; createdAt: string };

function isAuditItem(value: unknown): value is AuditItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<AuditItem>;
  return typeof item.id === "string" && item.id.length > 0 && item.id.length <= 160
    && typeof item.actorId === "string" && item.actorId.length <= 160
    && typeof item.task === "string" && item.task.length > 0 && item.task.length <= 120
    && typeof item.locale === "string" && item.locale.length <= 16
    && typeof item.provider === "string" && item.provider.length > 0 && item.provider.length <= 80
    && typeof item.model === "string" && item.model.length <= 160
    && typeof item.usedFallback === "boolean"
    && Number.isSafeInteger(item.inputCharacters) && Number(item.inputCharacters) >= 0
    && Number.isSafeInteger(item.outputCharacters) && Number(item.outputCharacters) >= 0
    && typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt));
}

const messages = {
  ar: {
    title: "مساحة عمل قمرية",
    intro: "إدارة المحتوى تبدأ بخطوة بسيطة. أرسل رمز دخول آمن إلى بريد المالك المسجّل.",
    send: "إرسال رمز الدخول",
    code: "رمز التحقق",
    verify: "تأكيد الدخول",
    resend: "إعادة إرسال الرمز",
    logout: "تسجيل الخروج", logoutError: "تعذر تأكيد تسجيل الخروج من الخادم. أعد تحميل الصفحة للتحقق من انتهاء الجلسة.",
    loading: "لحظة، نتحقق…",
    sent: "أرسلنا طلب الرمز. افحص بريدك الوارد والرسائل غير المرغوب فيها.",
    success: "تم التحقق من هويتك. أهلًا بعودتك.",
    panel: "أنت داخل مساحة المالك.",
    pending: "يمكنك الآن الوصول إلى مساحة إدارة المحتوى. بعض الإجراءات الحساسة تبقى مقفلة حتى إعداد التحقق الإضافي.",
    expired: "انتهت صلاحية الرمز. اطلب رمزًا جديدًا.",
    invalid: "الرمز غير صحيح. راجعه وحاول مرة أخرى.",
    limit: "وصلت إلى حد المحاولات. انتظر قليلًا ثم حاول مجددًا.",
    error: "لم نتمكن من إكمال العملية. تحقق من الاتصال وحاول مرة أخرى.",
    step1: "أرسل الرمز إلى بريد المالك",
    step2: "أدخل الرمز المكوّن من 6 أرقام",
    step3: "افتح لوحة إدارة المحتوى",
    privacy: "لا نطلب كلمة مرور، ولا نعرض بريد المالك كاملًا.",
    back: "العودة إلى الموقع",
    identity: "اكتشف هوية قمرية",
    projects: "المشاريع", contact: "تواصل", articles: "المقالات",
    secure: "دخول خاص ومحمي",
    time: "الرمز صالح لمدة 5 دقائق ويُستخدم مرة واحدة.",
    label: "مساحة المالك",
    helper: "هل أنت في المكان الصحيح؟ هذه الصفحة مخصصة لإدارة محتوى الموقع، وليست صفحة تسجيل للزوار.",
    homeTab: "الرئيسية", securityTab: "الأمان", contentTab: "المحتوى", mediaTab: "مكتبة الوسائط", socialTab: "الحسابات والروابط", aiTab: "الذكاء الاصطناعي", auditTab: "سجل الاستخدام", auditTitle: "سجل استخدام الذكاء الاصطناعي", auditIntro: "سجل تشغيلي لا يعرض نصوص الطلبات أو المخرجات.", auditEmpty: "لا توجد عمليات مسجلة بعد.", auditError: "تعذر تحميل سجل الاستخدام.", auditRefresh: "تحديث السجل", aiOpen: "المساعد مفعّل", aiClosed: "المساعد مغلق", aiUnknown: "الحالة غير متاحة", auditFallback: "استخدم المزود الاحتياطي", auditInput: "أحرف الإدخال", auditOutput: "أحرف الإخراج", auditActor: "معرّف المالك", auditTime: "التاريخ", auditSearch: "ابحث بالمهمة أو المزود أو النموذج", auditProvider: "المزود", auditAll: "كل المزودين", auditFallbackOnly: "المسارات الاحتياطية فقط", auditOperations: "العمليات", auditCharacters: "إجمالي الأحرف", auditFallbackCount: "استخدام الاحتياطي", auditExport: "تصدير CSV", auditTask: "المهمة", auditModel: "النموذج", auditExported: "ملف CSV لسجل الذكاء الاصطناعي", auditNoMatches: "لا توجد نتائج تطابق عوامل التصفية.", auditClear: "مسح عوامل التصفية", auditSort: "ترتيب النتائج", auditNewest: "الأحدث أولاً", auditOldest: "الأقدم أولاً", auditMostOutput: "أعلى إخراج أولاً", auditFrom: "من تاريخ", auditTo: "إلى تاريخ", auditLocale: "لغة العملية", auditAllLocales: "كل اللغات"
  },
  en: {
    title: "Your QAMARIYA workspace",
    intro: "Managing your content starts with one simple step. Send a secure sign-in code to the registered owner email.",
    send: "Send sign-in code",
    code: "Verification code",
    verify: "Verify and continue",
    resend: "Send another code",
    logout: "Sign out", logoutError: "The server could not confirm sign-out. Reload the page to verify that the session has ended.",
    loading: "Checking…",
    sent: "Your code request was sent. Check your inbox and spam folder.",
    success: "Your identity is verified. Welcome back.",
    panel: "You are inside the owner workspace.",
    pending: "You can now access content management. Sensitive actions remain locked until additional verification is configured.",
    expired: "This code has expired. Request a new one.",
    invalid: "That code is not correct. Check it and try again.",
    limit: "You have reached the attempt limit. Wait a little and try again.",
    error: "We could not complete the request. Check your connection and try again.",
    step1: "Send a code to the owner email",
    step2: "Enter the six-digit code",
    step3: "Open the content workspace",
    privacy: "No password is required, and the full owner email is never shown.",
    back: "Back to the website",
    identity: "Explore the QAMARIYA identity",
    projects: "Projects", contact: "Contact", articles: "Articles",
    secure: "Private and protected access",
    time: "The code expires in 5 minutes and can only be used once.",
    label: "OWNER WORKSPACE",
    helper: "You are in the right place if you manage this website. This is not a visitor sign-up page.",
    homeTab: "Overview", securityTab: "Security", contentTab: "Content", mediaTab: "Media library", socialTab: "Social accounts", aiTab: "Artificial intelligence", auditTab: "Usage log", auditTitle: "AI usage log", auditIntro: "Operational metadata only. Prompt and output text are never displayed.", auditEmpty: "No usage records yet.", auditError: "Could not load the usage log.", auditRefresh: "Refresh log", aiOpen: "Assistant enabled", aiClosed: "Assistant closed", aiUnknown: "Status unavailable", auditFallback: "Fallback used", auditInput: "Input chars", auditOutput: "Output chars", auditActor: "Owner ID", auditTime: "Date", auditSearch: "Search tasks, providers or models", auditProvider: "Provider", auditAll: "All providers", auditFallbackOnly: "Fallback routes only", auditOperations: "Operations", auditCharacters: "Total characters", auditFallbackCount: "Fallback uses", auditExport: "Export CSV", auditTask: "Task", auditModel: "Model", auditExported: "AI audit export", auditNoMatches: "No entries match these filters.", auditClear: "Clear filters", auditSort: "Sort results", auditNewest: "Newest first", auditOldest: "Oldest first", auditMostOutput: "Most output first", auditFrom: "From date", auditTo: "To date", auditLocale: "Operation language", auditAllLocales: "All languages"
  },
  ru: {
    title: "Рабочее пространство QAMARIYA",
    intro: "Управление контентом начинается с простого шага. Отправьте защищённый код на зарегистрированную почту владельца.",
    send: "Отправить код входа",
    code: "Код подтверждения",
    verify: "Подтвердить и продолжить",
    resend: "Отправить новый код",
    logout: "Выйти", logoutError: "Сервер не подтвердил выход. Перезагрузите страницу, чтобы проверить завершение сеанса.",
    loading: "Проверка…",
    sent: "Запрос отправлен. Проверьте входящие и папку со спамом.",
    success: "Личность подтверждена. С возвращением.",
    panel: "Вы вошли в пространство владельца.",
    pending: "Теперь доступно управление контентом. Чувствительные действия останутся закрыты до настройки дополнительной проверки.",
    expired: "Срок действия кода истёк. Запросите новый.",
    invalid: "Неверный код. Проверьте его и повторите попытку.",
    limit: "Достигнут лимит попыток. Немного подождите.",
    error: "Не удалось выполнить запрос. Проверьте подключение и повторите.",
    step1: "Отправить код на почту владельца",
    step2: "Ввести шестизначный код",
    step3: "Открыть управление контентом",
    privacy: "Пароль не нужен, полный адрес почты владельца не отображается.",
    back: "На сайт",
    identity: "Фирменный стиль QAMARIYA",
    projects: "Проекты", contact: "Контакты", articles: "Статьи",
    secure: "Закрытый и защищённый доступ",
    time: "Код действует 5 минут и используется только один раз.",
    label: "ПРОСТРАНСТВО ВЛАДЕЛЬЦА",
    helper: "Эта страница предназначена для управления сайтом, а не для регистрации посетителей.",
    homeTab: "Обзор", securityTab: "Безопасность", contentTab: "Контент", mediaTab: "Медиатека", socialTab: "Аккаунты и ссылки", aiTab: "Искусственный интеллект", auditTab: "Журнал", auditTitle: "Журнал использования ИИ", auditIntro: "Только операционные метаданные. Тексты запросов и ответов не отображаются.", auditEmpty: "Записей пока нет.", auditError: "Не удалось загрузить журнал.", auditRefresh: "Обновить журнал", aiOpen: "Помощник включён", aiClosed: "Помощник выключен", aiUnknown: "Статус недоступен", auditFallback: "Использован резервный провайдер", auditInput: "Символы ввода", auditOutput: "Символы вывода", auditActor: "ID владельца", auditTime: "Дата", auditSearch: "Поиск по задаче, провайдеру или модели", auditProvider: "Провайдер", auditAll: "Все провайдеры", auditFallbackOnly: "Только резервные маршруты", auditOperations: "Операции", auditCharacters: "Всего символов", auditFallbackCount: "Резервные вызовы", auditExport: "Экспорт CSV", auditTask: "Задача", auditModel: "Модель", auditExported: "Экспорт журнала ИИ", auditNoMatches: "По заданным фильтрам ничего не найдено.", auditClear: "Сбросить фильтры", auditSort: "Сортировка", auditNewest: "Сначала новые", auditOldest: "Сначала старые", auditMostOutput: "Сначала большой вывод", auditFrom: "С даты", auditTo: "По дату", auditLocale: "Язык операции", auditAllLocales: "Все языки"
  }
} as const;

export default function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const [locale, setLocale] = useState<Locale>("ar");
  const [authenticated, setAuthenticated] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [assuranceLevel, setAssuranceLevel] = useState<"aal1" | "aal2">("aal1");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"request" | "verify" | "ready">("request");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("home");
  const [auditItems, setAuditItems] = useState<AuditItem[]>([]);
  const [auditError, setAuditError] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditQuery, setAuditQuery] = useState("");
  const [auditProvider, setAuditProvider] = useState("all");
  const [auditFallbackOnly, setAuditFallbackOnly] = useState(false);
  const [auditSort, setAuditSort] = useState<"newest" | "oldest" | "output">("newest");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditLocale, setAuditLocale] = useState("all");
  const [aiOpen, setAiOpen] = useState<boolean | null>(null);
  const [cmsMediaUsage, setCmsMediaUsage] = useState<CmsMediaUsageSummary[] | null>(null);
  const handleCmsMediaUsageChange = useCallback((usage: CmsMediaUsageSummary[] | null) => setCmsMediaUsage(usage), []);
  const mediaUploadClient = useMemo(() => csrfToken ? new MediaUploadApiClient({ getCsrfToken: () => csrfToken }) : undefined, [csrfToken]);
  const t = messages[locale];

  function selectWorkspaceTab(next: WorkspaceTab, historyMode: "push" | "replace" = "push") {
    setWorkspaceTab(next);
    const url = new URL(window.location.href);
    if (next === "home") url.searchParams.delete("workspace");
    else url.searchParams.set("workspace", next);
    const nextUrl = url.pathname + url.search + url.hash;
    if (historyMode === "replace") window.history.replaceState(null, "", nextUrl);
    else if (window.location.pathname + window.location.search + window.location.hash !== nextUrl) window.history.pushState(null, "", nextUrl);
  }

  useEffect(() => {
    const readWorkspaceTab = () => {
      const value = new URLSearchParams(window.location.search).get("workspace");
      const allowed: WorkspaceTab[] = ["home", "content", "media", "social", "ai", "audit", "security"];
      const next = value && allowed.includes(value as WorkspaceTab) ? value as WorkspaceTab : "home";
      if (value && !allowed.includes(value as WorkspaceTab)) {
        const url = new URL(window.location.href);
        url.searchParams.delete("workspace");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
      setWorkspaceTab(next);
      };
    readWorkspaceTab();
    window.addEventListener("popstate", readWorkspaceTab);
    return () => window.removeEventListener("popstate", readWorkspaceTab);
  }, []);

  useEffect(() => {
    let active = true;
    params.then(({ locale: value }) => {
      if (active && (value === "ar" || value === "en" || value === "ru")) setLocale(value);
    });
    fetch("/api/admin/auth", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (active && response.ok && data.authenticated) {
        setAuthenticated(true);
        setCsrfToken(typeof data.csrfToken === "string" ? data.csrfToken : "");
        setTotpEnabled(data.totpEnabled === true);
        setAssuranceLevel(data.assuranceLevel === "aal2" ? "aal2" : "aal1");
        setStage("ready");
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [params]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const action = stage === "request" ? "request" : "verify";
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(action === "request" ? { action } : { action, code })
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.error === "OTP_EXPIRED") setNotice(t.expired);
        else if (data.error === "INVALID_OTP" || data.error === "OTP_ATTEMPTS_EXCEEDED") setNotice(data.error === "OTP_ATTEMPTS_EXCEEDED" ? t.limit : t.invalid);
        else if (data.error === "OTP_RATE_LIMITED") setNotice(t.limit);
        else setNotice(t.error);
        return;
      }
      if (action === "request") {
        setStage("verify");
        setNotice(t.sent);
      } else {
        const sessionResponse = await fetch("/api/admin/auth", { cache: "no-store" });
        const sessionData = await sessionResponse.json();
        if (!sessionResponse.ok || !sessionData.authenticated || typeof sessionData.csrfToken !== "string") {
          setNotice(t.error);
          return;
        }
        setAuthenticated(true);
        setCsrfToken(sessionData.csrfToken);
        setTotpEnabled(sessionData.totpEnabled === true);
        setAssuranceLevel(sessionData.assuranceLevel === "aal2" ? "aal2" : "aal1");
        setStage("ready");
        setNotice(t.success);
        setCode("");
      }
    } catch {
      setNotice(t.error);
    } finally {
      setBusy(false);
    }
  }

  function exportAuditCsv() {
    const headers = [t.auditTime, t.auditActor, t.auditTask, t.auditProvider, t.auditModel, t.auditInput, t.auditOutput, t.auditFallback];
    const rows = filteredAuditItems.map(item => [item.createdAt, item.actorId, item.task, item.provider, item.model, item.inputCharacters, item.outputCharacters, item.usedFallback ? "true" : "false"]);
    const escapeCell = (value: string | number) => { const raw = String(value); const safe = typeof value === "string" && /^\s*[=+@-]/.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/g, '""') + '"'; };
    const csv = [headers, ...rows].map(row => row.map(escapeCell).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "qamariya-ai-audit-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const loadAudit = useCallback(async (signal?: AbortSignal) => {
    setAuditLoading(true); setAuditError("");
    try {
      const response = await fetch("/api/ai/audit?limit=50", { cache: "no-store", credentials: "same-origin", signal });
      if (!response.ok) throw new Error("AUDIT_LOAD_FAILED");
      const payload: unknown = await response.json();
      const data = payload && typeof payload === "object" ? (payload as { data?: unknown }).data : null;
      const rawItems = data && typeof data === "object" ? (data as { items?: unknown }).items : null;
      if (!Array.isArray(rawItems) || !rawItems.every(isAuditItem)) throw new Error("AUDIT_INVALID_RESPONSE");
      if (!signal?.aborted) setAuditItems(rawItems);
    } catch {
      if (!signal?.aborted) setAuditError(t.auditError);
    } finally {
      if (!signal?.aborted) setAuditLoading(false);
    }
  }, [t.auditError]);

  useEffect(() => {
    if (!authenticated || !csrfToken || workspaceTab !== "audit") return;
    const controller = new AbortController();
    void loadAudit(controller.signal);
    return () => controller.abort();
  }, [authenticated, csrfToken, workspaceTab, loadAudit]);

  const normalizedAuditQuery = auditQuery.trim().normalize("NFKC").toLocaleLowerCase(locale);
  const filteredAuditItems = auditItems.filter(item => {
    const searchable = [item.task, item.provider, item.model, item.actorId, item.locale, item.id, item.createdAt];
    const matchesQuery = !normalizedAuditQuery || searchable.some(value => value.normalize("NFKC").toLocaleLowerCase(locale).includes(normalizedAuditQuery));
    const timestamp = Date.parse(item.createdAt);
    const from = auditFrom ? Date.parse(auditFrom + "T00:00:00") : Number.NEGATIVE_INFINITY;
    const to = auditTo ? Date.parse(auditTo + "T23:59:59.999") : Number.POSITIVE_INFINITY;
    const matchesDate = Number.isFinite(timestamp) && timestamp >= from && timestamp <= to;
    return matchesQuery && matchesDate && (auditProvider === "all" || item.provider === auditProvider) && (auditLocale === "all" || item.locale === auditLocale) && (!auditFallbackOnly || item.usedFallback);
  }).sort((a, b) => auditSort === "oldest" ? Date.parse(a.createdAt) - Date.parse(b.createdAt) : auditSort === "output" ? b.outputCharacters - a.outputCharacters : Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const auditCharacters = filteredAuditItems.reduce((sum, item) => sum + item.inputCharacters + item.outputCharacters, 0);
  const auditFallbackCount = filteredAuditItems.filter(item => item.usedFallback).length;

  useEffect(() => {
    if (!authenticated || !csrfToken) return;
    const controller = new AbortController();
    fetch("/api/ai/status", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("AI_STATUS_UNAVAILABLE");
        const payload = await response.json() as { open?: unknown };
        if (typeof payload.open === "boolean") setAiOpen(payload.open);
        else setAiOpen(null);
      })
      .catch(() => { if (!controller.signal.aborted) setAiOpen(null); });
    return () => controller.abort();
  }, [authenticated, csrfToken, workspaceTab]);

  async function logout() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    let logoutConfirmed = false;
    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", body: JSON.stringify({ action: "logout" })
      });
      if (response.ok) {
        const payload: unknown = await response.json();
        logoutConfirmed = Boolean(payload && typeof payload === "object" && (payload as { ok?: unknown }).ok === true);
      }
    } catch {
      logoutConfirmed = false;
    } finally {
      if (logoutConfirmed) {
        setAuthenticated(false);
        setCmsMediaUsage(null);
        setCsrfToken("");
        setStage("request");
      }
      setBusy(false);
      setNotice(logoutConfirmed ? "" : t.logoutError);
    }
  }

  if (authenticated && csrfToken) return (
    <main className="admin-root" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
      <header className="admin-topbar">
        <a href={`/${locale}`} className="admin-brand"><Image src="/assets/brand/emblem-rosette.svg" alt="" width={38} height={38}/><span>QAMARIYA<small>{t.label}</small></span></a>
        <div className="top-actions"><a href={`/${locale}/projects`}>{t.projects}</a><a href={`/${locale}/articles`}>{t.articles}</a><a href={`/${locale}/contact`}>{t.contact}</a><a href={`/${locale}/brand`}>{t.identity}</a><button type="button" onClick={logout} disabled={busy}>{t.logout}</button></div>
      </header>
      <section className="workspace-heading"><div><p className="eyebrow">{t.label}</p><h1>{t.panel}</h1><p>{t.pending}</p></div><div className="workspace-seal"><Image src="/assets/brand/emblem-arch.svg" alt="" width={180} height={100}/></div></section>
      <div className="admin-workspace-shell"><nav className="admin-dashboard-nav" role="tablist" aria-orientation="horizontal" aria-label={locale === "ar" ? "أقسام لوحة الإدارة" : locale === "ru" ? "Разделы панели управления" : "Workspace sections"} onKeyDown={event => {
        const order: WorkspaceTab[] = ["home", "content", "media", "social", "ai", "audit", "security"];
        const current = order.indexOf(workspaceTab);
        const rtl = locale === "ar";
        let next = current;
        if (event.key === "Home") next = 0;
        else if (event.key === "End") next = order.length - 1;
        else if (event.key === "ArrowRight") next = (current + (rtl ? -1 : 1) + order.length) % order.length;
        else if (event.key === "ArrowLeft") next = (current + (rtl ? 1 : -1) + order.length) % order.length;
        else return;
        event.preventDefault();
        selectWorkspaceTab(order[next]);
        document.getElementById("workspace-tab-" + order[next])?.focus();
      }}>
        <button id="workspace-tab-home" type="button" role="tab" aria-selected={workspaceTab === "home"} aria-controls="workspace-tabpanel" tabIndex={workspaceTab === "home" ? 0 : -1} className={workspaceTab === "home" ? "is-active" : ""} onClick={() => selectWorkspaceTab("home")}><span>00</span>{t.homeTab}</button>
        <button id="workspace-tab-content" type="button" role="tab" aria-selected={workspaceTab === "content"} aria-controls="workspace-tabpanel" tabIndex={workspaceTab === "content" ? 0 : -1} className={workspaceTab === "content" ? "is-active" : ""} onClick={() => selectWorkspaceTab("content")}><span>01</span>{t.contentTab}</button>
        <button id="workspace-tab-media" type="button" role="tab" aria-selected={workspaceTab === "media"} aria-controls="workspace-tabpanel" tabIndex={workspaceTab === "media" ? 0 : -1} className={workspaceTab === "media" ? "is-active" : ""} onClick={() => selectWorkspaceTab("media")}><span>02</span>{t.mediaTab}</button>
        <button id="workspace-tab-social" type="button" role="tab" aria-selected={workspaceTab === "social"} aria-controls="workspace-tabpanel" tabIndex={workspaceTab === "social" ? 0 : -1} className={workspaceTab === "social" ? "is-active" : ""} onClick={() => selectWorkspaceTab("social")}><span>03</span>{t.socialTab}</button>
        <button id="workspace-tab-ai" type="button" role="tab" aria-selected={workspaceTab === "ai"} aria-controls="workspace-tabpanel" tabIndex={workspaceTab === "ai" ? 0 : -1} className={"admin-ai-tab " + (workspaceTab === "ai" ? "is-active" : "")} aria-label={t.aiTab + " — " + (aiOpen === null ? t.aiUnknown : aiOpen ? t.aiOpen : t.aiClosed)} onClick={() => selectWorkspaceTab("ai")}><span className="admin-tab-number">04</span><svg className="admin-ai-tab-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.2a5.2 5.2 0 0 0-5.1 6.2A4.4 4.4 0 0 0 8.2 18h7.6a4.4 4.4 0 0 0 1.3-8.6A5.2 5.2 0 0 0 12 3.2Z" stroke="currentColor" strokeWidth="1.7"/><path d="M9 11.2h.01M15 11.2h.01M9.5 14.5c1.5 1.1 3.5 1.1 5 0M12 1v2M4.7 5.1 6 6.4M19.3 5.1 18 6.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg><span className="admin-ai-tab-copy">{t.aiTab}<small className={aiOpen === null ? "is-unknown" : aiOpen ? "is-open" : "is-closed"}><i/>{aiOpen === null ? t.aiUnknown : aiOpen ? t.aiOpen : t.aiClosed}</small></span></button>
        <button id="workspace-tab-audit" type="button" role="tab" aria-selected={workspaceTab === "audit"} aria-controls="workspace-tabpanel" tabIndex={workspaceTab === "audit" ? 0 : -1} className={workspaceTab === "audit" ? "is-active" : ""} onClick={() => selectWorkspaceTab("audit")}><span>05</span>{t.auditTab}</button>
        <button id="workspace-tab-security" type="button" role="tab" aria-selected={workspaceTab === "security"} aria-controls="workspace-tabpanel" tabIndex={workspaceTab === "security" ? 0 : -1} className={workspaceTab === "security" ? "is-active" : ""} onClick={() => selectWorkspaceTab("security")}><span>06</span>{t.securityTab}</button>
      </nav><section id="workspace-tabpanel" role="tabpanel" aria-labelledby={"workspace-tab-" + workspaceTab} className="workspace-content">{workspaceTab === "home" && <section className="admin-home" aria-labelledby="admin-home-title"><p className="eyebrow">QAMARIYA / STUDIO</p><h2 id="admin-home-title">{locale === "ar" ? "مساحة عملك، بدون تعقيد." : locale === "ru" ? "Ваше рабочее пространство — просто." : "Your workspace, made simple."}</h2><p>{locale === "ar" ? "اختر ما تريد إنجازه. ستظهر أدوات كل قسم عند فتحه فقط." : locale === "ru" ? "Выберите задачу. Инструменты каждого раздела появятся только при его открытии." : "Choose what you want to do. Each section appears only when you open it."}</p><div className="admin-home-grid"><button type="button" onClick={() => selectWorkspaceTab("content")}><strong>{locale === "ar" ? "إدارة المحتوى" : locale === "ru" ? "Управление контентом" : "Manage content"}</strong><span>{locale === "ar" ? "المنشورات والمقالات والإنجازات" : locale === "ru" ? "Публикации, статьи и достижения" : "Posts, articles and achievements"}</span></button><button type="button" onClick={() => selectWorkspaceTab("media")}><strong>{locale === "ar" ? "مكتبة الوسائط" : locale === "ru" ? "Медиатека" : "Media library"}</strong><span>{locale === "ar" ? "إدارة الصور والملفات" : locale === "ru" ? "Управление изображениями и файлами" : "Manage images and files"}</span></button><button type="button" onClick={() => selectWorkspaceTab("social")}><strong>{locale === "ar" ? "الحسابات والروابط" : locale === "ru" ? "Аккаунты и ссылки" : "Social accounts"}</strong><span>{locale === "ar" ? "روابط التواصل" : locale === "ru" ? "Ссылки на профили" : "Your public links"}</span></button><button type="button" onClick={() => selectWorkspaceTab("security")}><strong>{locale === "ar" ? "حماية الحساب" : locale === "ru" ? "Защита аккаунта" : "Account security"}</strong><span>{locale === "ar" ? "المصادقة الثنائية والجلسة" : locale === "ru" ? "Двухфакторная аутентификация и сеанс" : "Two-factor authentication and session"}</span></button></div></section>}{workspaceTab === "content" && <AdminCmsWorkspace locale={locale} csrfToken={csrfToken} uploadClient={mediaUploadClient} onOpenMediaLibrary={() => selectWorkspaceTab("media")} onMediaUsageChange={handleCmsMediaUsageChange} />}{workspaceTab === "media" && <MediaLibraryWorkbench locale={locale} uploadClient={mediaUploadClient} cmsMediaUsage={cmsMediaUsage} />}{workspaceTab === "social" && <SocialLinksManager locale={locale} csrfToken={csrfToken} />}{workspaceTab === "ai" && <AdminAiWorkspace locale={locale} active={workspaceTab === "ai"} />}{workspaceTab === "security" && <section className="admin-security"><p className="eyebrow">QAMARIYA / SECURITY</p><h2>{t.securityTab}</h2><p>{locale === "ar" ? "إعداد المصادقة الثنائية والتحقق الإضافي للعمليات الحساسة." : locale === "ru" ? "Настройка двухфакторной проверки для важных действий." : "Configure two-factor verification for sensitive actions."}</p><AdminTotpPanel locale={locale} enabled={totpEnabled} assuranceLevel={assuranceLevel} onVerified={() => { setTotpEnabled(true); setAssuranceLevel("aal2"); }} /></section>}{workspaceTab === "audit" && <div><section className="qam-ai-audit" aria-labelledby="ai-audit-title"><header><div><p className="eyebrow">QAMARIYA / AI / AUDIT</p><h2 id="ai-audit-title">{t.auditTitle}</h2><p>{t.auditIntro}</p></div><div className="audit-actions"><button type="button" onClick={exportAuditCsv} disabled={auditLoading || filteredAuditItems.length === 0}>{t.auditExport}</button><button type="button" onClick={() => void loadAudit()} disabled={auditLoading}>{auditLoading ? "…" : t.auditRefresh}</button></div></header>{auditError ? <p role="alert">{auditError}</p> : null}<div className="audit-metrics"><article><small>{t.auditOperations}</small><strong>{filteredAuditItems.length}</strong></article><article><small>{t.auditCharacters}</small><strong>{auditCharacters.toLocaleString(locale)}</strong></article><article><small>{t.auditFallbackCount}</small><strong>{auditFallbackCount}</strong></article></div><div className="audit-filters"><label>{t.auditSearch}<input type="search" autoComplete="off" maxLength={160} value={auditQuery} onChange={event => setAuditQuery(event.target.value)} placeholder={t.auditSearch}/></label><label>{t.auditProvider}<select value={auditProvider} onChange={event => setAuditProvider(event.target.value)}><option value="all">{t.auditAll}</option>{Array.from(new Set(auditItems.map(item => item.provider))).sort().map(provider => <option key={provider} value={provider}>{provider}</option>)}</select></label><label>{t.auditSort}<select value={auditSort} onChange={event => setAuditSort(event.target.value as typeof auditSort)}><option value="newest">{t.auditNewest}</option><option value="oldest">{t.auditOldest}</option><option value="output">{t.auditMostOutput}</option></select></label><label>{t.auditFrom}<input type="date" value={auditFrom} max={auditTo || undefined} onChange={event => setAuditFrom(event.target.value)}/></label><label>{t.auditTo}<input type="date" value={auditTo} min={auditFrom || undefined} onChange={event => setAuditTo(event.target.value)}/></label><label>{t.auditLocale}<select value={auditLocale} onChange={event => setAuditLocale(event.target.value)}><option value="all">{t.auditAllLocales}</option>{Array.from(new Set(auditItems.map(item => item.locale))).sort().map(value => <option key={value} value={value}>{value.toUpperCase()}</option>)}</select></label><label className="audit-fallback-filter"><input type="checkbox" checked={auditFallbackOnly} onChange={event => setAuditFallbackOnly(event.target.checked)}/>{t.auditFallbackOnly}</label><button type="button" className="audit-clear-filters" disabled={!auditQuery.trim() && auditProvider === "all" && !auditFallbackOnly && auditSort === "newest" && !auditFrom && !auditTo && auditLocale === "all"} onClick={() => { setAuditQuery(""); setAuditProvider("all"); setAuditFallbackOnly(false); setAuditSort("newest"); setAuditFrom(""); setAuditTo(""); setAuditLocale("all"); }}>{t.auditClear}</button></div><p className="audit-results-count" role="status" aria-live="polite">{filteredAuditItems.length} / {auditItems.length}</p>{!auditLoading && !auditError && auditItems.length === 0 ? <p className="audit-empty">{t.auditEmpty}</p> : null}{!auditLoading && !auditError && auditItems.length > 0 && filteredAuditItems.length === 0 ? <p className="audit-empty">{t.auditNoMatches}</p> : null}<div className="audit-list" aria-busy={auditLoading} aria-live="polite">{filteredAuditItems.map(item => <article key={item.id}><div className="audit-top"><strong>{item.task}</strong><span>{item.provider} · {item.model}</span></div><div className="audit-meta"><span>{t.auditActor}: {item.actorId}</span><span>{t.auditInput}: {item.inputCharacters}</span><span>{t.auditOutput}: {item.outputCharacters}</span><span>{new Date(item.createdAt).toLocaleString(locale)}</span>{item.usedFallback ? <b>{t.auditFallback}</b> : null}</div></article>)}</div></section></div>}</section></div>
      <style jsx>{styles}</style>
    </main>
  );

  return (
    <main className="admin-root" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
      <header className="admin-topbar">
        <a href={`/${locale}`} className="admin-brand"><Image src="/assets/brand/emblem-rosette.svg" alt="" width={42} height={42}/><span>QAMARIYA<small>{t.label}</small></span></a>
        <div className="top-actions">
          <div className="locale-switch" aria-label="Language">
            {(["ar","en","ru"] as const).map(item => <a key={item} aria-current={locale === item ? "page" : undefined} href={`/${item}/admin`}>{item.toUpperCase()}</a>)}
          </div>
          <a className="back-link" href={`/${locale}/projects`}>{t.projects}</a>
          <a className="back-link" href={`/${locale}/contact`}>{t.contact}</a>
          <a className="back-link" href={`/${locale}`}>{t.back}</a>
        </div>
      </header>
      <div className="admin-layout">
        <section className="login-panel" aria-labelledby="admin-title">
          <p className="eyebrow"><span className="eyebrow-line"/> {t.secure}</p>
          <h1 id="admin-title">{t.title}</h1>
          <p className="login-intro">{t.intro}</p>
          <div className="steps" aria-label="Sign-in steps">
            <div className={stage !== "request" ? "step complete" : "step current"}><span>01</span><p>{t.step1}</p></div>
            <div className={stage === "verify" ? "step current" : stage === "ready" ? "step complete" : "step"}><span>02</span><p>{t.step2}</p></div>
            <div className={stage === "ready" ? "step complete" : "step"}><span>03</span><p>{t.step3}</p></div>
          </div>
          {authenticated ? <div className="authenticated-state" role="status"><span className="state-icon">✓</span><strong>{t.panel}</strong><p>{t.pending}</p><button type="button" onClick={logout} disabled={busy}>{t.logout}</button></div> : (
            <form onSubmit={submit} className="login-form">
              {stage === "verify" ? <label>{t.code}<input value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus placeholder="000000" /></label> : null}
              <button className="primary-action" type="submit" disabled={busy || (stage === "verify" && code.length !== 6)}>
                {busy ? t.loading : stage === "request" ? t.send : t.verify}<span aria-hidden="true">↗</span>
              </button>
              {stage === "verify" ? <button className="text-action" type="button" onClick={() => { setStage("request"); setCode(""); setNotice(""); }} disabled={busy}>{t.resend}</button> : null}
            </form>
          )}
          {notice ? <p className="notice" role="status" aria-live="polite">{notice}</p> : null}
          <div className="privacy-note"><span>◈</span><p>{t.privacy} {t.time}</p></div>
          <p className="helper-note">{t.helper}</p>
        </section>
        <aside className="identity-panel">
          <div className="identity-glow"/>
          <div className="identity-emblem"><Image src="/assets/brand/emblem-rosette.svg" alt="QAMARIYA" width={340} height={340} priority/></div>
          <div className="identity-copy"><p className="identity-kicker">QAMARIYA / 01</p><h2>{locale === "ar" ? "من الفكرة، يبدأ الضوء." : locale === "ru" ? "Свет начинается с идеи." : "Where ideas find their light."}</h2><p>{locale === "ar" ? "مساحة تجمع المعرفة والتجربة والعمل. صُممت لتكون واضحة، هادئة، وقريبة منك." : locale === "ru" ? "Пространство для знаний, экспериментов и работы. Ясное, спокойное и близкое человеку." : "A space for knowledge, experiments and meaningful work. Designed to feel clear, calm and human."}</p><a href={`/${locale}/brand`}>{t.identity}<span>↗</span></a></div>
          <div className="identity-footer"><span>ARABIC ROOTS</span><span>·</span><span>GLOBAL PERSPECTIVE</span></div>
        </aside>
      </div>
      <style jsx>{styles}</style>
    </main>
  );
}

const styles = `
  .qam-ai-audit{display:grid;gap:18px}.qam-ai-audit>header{display:flex;justify-content:space-between;align-items:center;gap:18px}.qam-ai-audit h2{margin:0;font:600 clamp(25px,3vw,36px)/1.2 var(--font-display,Georgia,serif)}.qam-ai-audit header p:not(.eyebrow){color:#0e1117a6;font-size:13px}.qam-ai-audit header button{min-height:42px;padding:0 16px;border:1px solid #002d6230;border-radius:999px;background:white;color:#002d62;cursor:pointer}.audit-results-count{margin:-5px 0 12px;color:#667085;font-size:11px;font-variant-numeric:tabular-nums;text-align:end}.audit-list{display:grid;gap:10px}.audit-list article{padding:17px;border:1px solid #0e11171b;border-radius:14px;background:#ffffffa8}.audit-top,.audit-meta{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.audit-top strong{font-size:13px}.audit-top span,.audit-meta{color:#0e1117a0;font-size:11px}.audit-meta{justify-content:flex-start;margin-top:12px}.audit-meta b{color:#08735b}.audit-empty{padding:28px;border:1px dashed #0e111730;border-radius:14px;color:#0e111780;text-align:center}.admin-home{max-width:1000px;margin:0 auto;padding:10px 0 30px}.admin-home h2,.admin-security h2{margin:0 0 12px;font:600 clamp(28px,4vw,42px)/1.25 var(--font-display,Georgia,serif)}.admin-home>p:not(.eyebrow),.admin-security>p:not(.eyebrow){color:#667085;line-height:1.8;font-size:13px}.admin-home-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:28px}.admin-home-grid button{display:grid;gap:8px;min-height:112px;padding:20px;text-align:start;border:1px solid #0e11171b;border-radius:14px;background:#fff;color:#0e1117;cursor:pointer}.admin-home-grid button:hover{border-color:#002d6266;background:#002d6206}.admin-home-grid strong{font-size:15px}.admin-home-grid span{font-size:12px;color:#667085;line-height:1.7}.admin-security{display:grid;gap:12px;max-width:900px;margin:auto}.admin-workspace-shell{max-width:1600px;margin:0 auto;padding:0 clamp(20px,5vw,76px) 60px;display:grid;grid-template-columns:230px minmax(0,1fr);align-items:start;gap:28px}.admin-dashboard-nav{position:sticky;top:18px;margin:0;padding:14px;display:grid;grid-template-columns:1fr;gap:7px;border:1px solid #0e11171b;border-radius:16px;background:#f7f4ec}
  .admin-dashboard-nav button{position:relative;min-width:0;min-height:48px;padding:11px 12px;display:flex;align-items:center;justify-content:flex-start;gap:11px;border:1px solid transparent;border-radius:10px;background:transparent;color:#0e1117a6;text-align:start;font:600 13px var(--font-body,system-ui,sans-serif);cursor:pointer;transition:border-color .18s ease,background .18s ease,transform .18s ease}
  .admin-dashboard-nav button:hover{border-color:#002d6228;background:#ffffffa8}
  .admin-dashboard-nav button .admin-tab-number{flex:0 0 auto;font-size:12px;color:#b00020}
  .admin-dashboard-nav button.is-active{border-color:#002d6228;background:#002d620d;color:#002d62;box-shadow:inset 0 0 0 1px #002d6208}
  .admin-dashboard-nav .admin-ai-tab-icon{width:25px;height:25px;flex:0 0 auto;color:#002d62}
  .admin-ai-tab-copy{display:grid;gap:5px;min-width:0}.admin-ai-tab-copy small{display:flex;align-items:center;gap:6px;color:#8b4b28;font-size:10px;font-weight:500;white-space:normal}.admin-ai-tab-copy small.is-open{color:#08735b}.admin-ai-tab-copy small.is-unknown{color:#667085}.admin-ai-tab-copy i{width:7px;height:7px;flex:0 0 auto;border-radius:50%;background:#a33}.admin-ai-tab-copy small.is-open i{background:#08735b}.admin-ai-tab-copy small.is-unknown i{background:#9aa1aa}
  .workspace-heading{max-width:1600px;margin:0 auto;padding-inline:clamp(20px,5vw,76px)}
  .workspace-content{min-width:0;max-width:none;margin:0;padding:18px 0 40px}
  @media(max-width:1050px){.admin-workspace-shell{grid-template-columns:200px minmax(0,1fr);gap:18px}}@media(max-width:760px){.admin-workspace-shell{grid-template-columns:1fr;gap:10px;padding-inline:16px}.admin-dashboard-nav{position:static;display:flex;overflow-x:auto;gap:6px;padding:8px;border-radius:12px;scrollbar-width:thin}.admin-dashboard-nav button{flex:0 0 auto;min-height:42px;padding:9px 12px;white-space:nowrap}.workspace-content{padding:14px 0 42px}.admin-home-grid{grid-template-columns:1fr}}@media(max-width:390px){.admin-dashboard-nav button{font-size:12px;padding:8px 10px}.admin-dashboard-nav button .admin-tab-number{font-size:10px}}
  .audit-actions{display:flex;flex-wrap:wrap;gap:8px}.audit-actions button{min-height:42px;padding:8px 14px;border:1px solid #0e11172b;border-radius:999px;background:#fff;color:#002d62;font:inherit;font-size:12px;cursor:pointer}.audit-actions button:disabled{opacity:.5;cursor:not-allowed}
  .audit-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:20px 0}.audit-metrics article{display:grid;gap:8px;padding:15px 17px;border:1px solid #0e11171b;border-radius:13px;background:#ffffffa8}.audit-metrics small{font-size:11px;color:#667085}.audit-metrics strong{font-size:23px;font-variant-numeric:tabular-nums}.audit-filters{display:grid;grid-template-columns:minmax(180px,1fr) minmax(150px,.5fr) auto auto;align-items:end;gap:12px;margin:16px 0}.audit-filters label{display:grid;gap:6px;color:#667085;font-size:11px}.audit-filters input[type=search],.audit-filters select{width:100%;min-height:44px;padding:9px 12px;border:1px solid #0e11172b;border-radius:10px;background:#fff;color:#0e1117;font:inherit}.audit-filters .audit-fallback-filter{display:flex;align-items:center;gap:8px;min-height:44px;color:#344054}.audit-fallback-filter input{width:17px;height:17px;accent-color:#002d62}.audit-clear-filters{min-height:44px;padding:8px 13px;border:1px solid #0e11172b;border-radius:10px;background:#fff;color:#344054;font:inherit;font-size:11px;white-space:nowrap;cursor:pointer}.audit-clear-filters:disabled{opacity:.45;cursor:not-allowed}@media(max-width:700px){.audit-metrics{grid-template-columns:1fr}.audit-filters{grid-template-columns:1fr}}
  .admin-root{--ivory:#F7F4EC;--ink:#0E1117;--blue:#002D62;--red:#B00020;--gold:#FFBF00;--green:#097969;min-height:100svh;background:var(--ivory);color:var(--ink);font-family:var(--font-body,system-ui,sans-serif)}
  .admin-topbar{min-height:82px;padding:12px clamp(20px,5vw,76px);display:flex;align-items:center;justify-content:space-between;gap:20px;border-bottom:1px solid #0e11171b;background:#f7f4eced}
  .admin-brand{display:flex;align-items:center;gap:11px;font-size:13px;font-weight:750;letter-spacing:.14em}.admin-brand img{width:42px;height:42px}.admin-brand span{display:grid;gap:4px}.admin-brand small{font-size:8px;letter-spacing:.16em;color:var(--green)}
  .top-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:10px 18px;font-size:12px}.top-actions>a{color:#002d62}
  .locale-switch{display:flex;gap:3px;padding:4px;border:1px solid #0e11171c;border-radius:99px}.locale-switch a{padding:7px 9px;border-radius:99px;font-size:10px;color:#0e11177a}.locale-switch a[aria-current=page]{background:var(--blue);color:#fff}
  .admin-layout{max-width:1440px;min-height:calc(100svh - 83px);margin:auto;padding:56px clamp(20px,7vw,100px);display:grid;grid-template-columns:minmax(0,1.05fr) minmax(340px,.95fr);align-items:stretch;gap:clamp(35px,7vw,100px)}
  .login-panel{align-self:center;max-width:620px;padding:35px 0}.eyebrow{display:flex;align-items:center;gap:10px;margin:0 0 22px;color:var(--green);font-size:11px;font-weight:700;letter-spacing:.08em}.eyebrow-line{width:26px;height:2px;background:var(--red)}
  h1{max-width:13ch;margin:0;font:600 clamp(38px,5vw,66px)/1.17 var(--font-display,Georgia,serif);letter-spacing:-.04em}.login-intro{max-width:530px;margin:20px 0 30px;color:#0e1117b5;font-size:15px;line-height:1.9}
  .steps{display:grid;gap:0;margin:0 0 30px;border-top:1px solid #0e11171b}.step{display:flex;align-items:center;gap:16px;min-height:54px;border-bottom:1px solid #0e11171b;color:#0e11177a}.step>span{font-size:10px;letter-spacing:.12em}.step p{margin:0;font-size:12px}.step.current{color:var(--blue);font-weight:650}.step.complete>span{color:var(--green)}.step.complete p{text-decoration:line-through;text-decoration-color:#09796970}
  .login-form{display:grid;gap:13px}.login-form label{display:grid;gap:9px;font-size:13px;font-weight:650}.login-form input{width:100%;height:58px;padding:0 18px;border:1px solid #0e11172b;border-radius:12px;background:#fff;color:var(--ink);font-size:24px;letter-spacing:.45em;direction:ltr;text-align:left}.login-form input:focus{outline:3px solid #002d6226;border-color:var(--blue)}
  .primary-action{min-height:56px;padding:0 22px;display:flex;align-items:center;justify-content:space-between;gap:20px;border:0;border-radius:999px;background:var(--blue);color:white;font-size:14px;font-weight:650;cursor:pointer;transition:background .2s,transform .2s}.primary-action:hover:not(:disabled){background:#06417f;transform:translateY(-1px)}.primary-action:disabled{opacity:.55;cursor:wait}.text-action{justify-self:start;padding:9px 0;border:0;background:transparent;color:var(--blue);font-size:12px;text-decoration:underline;text-underline-offset:4px;cursor:pointer}
  .notice{margin:15px 0 0;padding:13px 15px;border-inline-start:3px solid var(--green);background:#09796910;color:#285d52;font-size:13px;line-height:1.8}
  .privacy-note{display:flex;align-items:flex-start;gap:12px;margin-top:24px;padding:15px 16px;border:1px solid #0e11171b;border-radius:12px;background:#ffffff8c}.privacy-note>span{color:var(--green);font-size:19px}.privacy-note p{margin:0;color:#0e1117a6;font-size:11px;line-height:1.8}.helper-note{margin:18px 0 0;color:#0e11177a;font-size:11px;line-height:1.8}
  .identity-panel{position:relative;min-height:620px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;padding:38px;border-radius:5px;background:var(--blue);color:white;isolation:isolate}.identity-glow{position:absolute;z-index:-1;inset:0;background:radial-gradient(circle at 50% 32%,#00a36c38,transparent 42%),radial-gradient(circle at 10% 100%,#b0002040,transparent 45%)}.identity-emblem{display:grid;place-items:center;min-height:340px}.identity-emblem img{width:min(82%,340px);height:auto;filter:drop-shadow(0 22px 40px #0004)}.identity-copy{max-width:440px;margin-top:24px}.identity-kicker{color:var(--gold);font-size:9px;letter-spacing:.2em}.identity-copy h2{margin:10px 0 12px;font:600 clamp(29px,3vw,42px)/1.25 var(--font-display,Georgia,serif)}.identity-copy>p:not(.identity-kicker){max-width:380px;color:#ffffffbd;font-size:13px;line-height:1.9}.identity-copy a{display:inline-flex;align-items:center;gap:22px;margin-top:12px;padding-bottom:7px;border-bottom:1px solid #ffffff70;font-size:12px}.identity-footer{display:flex;gap:10px;margin-top:34px;color:#ffffff80;font-size:8px;letter-spacing:.16em}
  .authenticated-state{display:grid;gap:12px;padding:22px;border:1px solid #09796935;border-radius:14px;background:#0979690c}.state-icon{width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:#097969;color:white}.authenticated-state strong{font-size:15px}.authenticated-state p{margin:0;color:#0e1117a6;font-size:13px;line-height:1.8}.authenticated-state button,.top-actions button{min-height:42px;padding:0 17px;border:1px solid #0e11172b;border-radius:999px;background:transparent;color:var(--ink);font-size:12px;cursor:pointer}
  .workspace-heading{max-width:1300px;margin:0 auto;padding:54px clamp(20px,5vw,72px) 25px;display:flex;align-items:center;justify-content:space-between;gap:24px}.workspace-heading h1{max-width:none;font-size:clamp(30px,4vw,48px)}.workspace-heading p:not(.eyebrow){max-width:760px;color:#0e1117a8;font-size:13px;line-height:1.8}.workspace-seal img{width:180px;height:auto}.workspace-content{max-width:1400px;margin:auto;padding:0 clamp(20px,5vw,72px) 70px}
  [dir=rtl] h1,[dir=rtl] h2{letter-spacing:0;line-height:1.35}[dir=rtl] .eyebrow{letter-spacing:0}
  a:focus-visible,button:focus-visible{outline:3px solid var(--red);outline-offset:4px}
  @media(max-width:900px){.admin-layout{grid-template-columns:1fr;gap:28px;padding-top:34px}.login-panel{max-width:100%;padding:18px 0}.identity-panel{min-height:500px;order:-1}.identity-emblem{min-height:260px}.identity-emblem img{width:min(65%,280px)}.workspace-seal{display:none}}
  @media(max-width:520px){.admin-topbar{min-height:72px;padding:10px 16px;align-items:flex-start}.admin-brand{font-size:11px}.admin-brand img{width:36px;height:36px}.top-actions{gap:8px 10px;max-width:62%}.top-actions>a{font-size:10px}.locale-switch a{padding:6px 7px}.admin-layout{padding:24px 20px 42px}.identity-panel{min-height:410px;padding:24px}.identity-emblem{min-height:220px}.identity-emblem img{width:min(70%,220px)}.identity-copy h2{font-size:29px}.identity-footer{font-size:7px}.login-panel{padding-top:10px}.workspace-heading{padding-top:32px}.workspace-content{padding-bottom:40px}}
`;