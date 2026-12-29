"use client";

import { useCallback, useEffect, useState } from "react";

type ProviderId = "openai" | "anthropic";
type TaskId = "draft-content" | "translate" | "summarize" | "seo-metadata";
type Provider = { id: ProviderId; model: string | null; keyPresent: boolean; configured: boolean };
type Task = { enabled: boolean; maxOutputTokens: number };
type Settings = { providers: Record<ProviderId, Provider>; primary: ProviderId; fallback: ProviderId; tasks: Record<TaskId, Task> };
type Status = { open: boolean; state: "open" | "closed"; runtimeConfigured: boolean; providers: Provider[]; routing: { primary: string | null; fallback: string | null; ready: boolean; fallbackReady: boolean; crossCompanyFallback: boolean }; tasks: Record<TaskId, Task> };

function isSettings(value: unknown): value is Settings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Settings>;
  if (!candidate.providers || !candidate.tasks || (candidate.primary !== "openai" && candidate.primary !== "anthropic") || (candidate.fallback !== "openai" && candidate.fallback !== "anthropic")) return false;
  for (const id of ["openai", "anthropic"] as const) {
    const provider = candidate.providers[id];
    if (!provider || provider.id !== id || (provider.model !== null && typeof provider.model !== "string") || typeof provider.keyPresent !== "boolean" || typeof provider.configured !== "boolean") return false;
  }
  for (const id of ["draft-content", "translate", "summarize", "seo-metadata"] as const) {
    const task = candidate.tasks[id];
    if (!task || typeof task.enabled !== "boolean" || !Number.isSafeInteger(task.maxOutputTokens) || task.maxOutputTokens < 64 || task.maxOutputTokens > 8192 || task.maxOutputTokens % 64 !== 0) return false;
  }
  return true;
}
function isStatus(value: unknown): value is Status {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Status>;
  if (typeof candidate.open !== "boolean" || (candidate.state !== "open" && candidate.state !== "closed") || typeof candidate.runtimeConfigured !== "boolean" || !candidate.routing || !candidate.tasks || !Array.isArray(candidate.providers)) return false;
  if (typeof candidate.routing.ready !== "boolean" || typeof candidate.routing.fallbackReady !== "boolean" || typeof candidate.routing.crossCompanyFallback !== "boolean" || (candidate.routing.primary !== null && typeof candidate.routing.primary !== "string") || (candidate.routing.fallback !== null && typeof candidate.routing.fallback !== "string")) return false;
  if (!candidate.providers.every(provider => provider && (provider.id === "openai" || provider.id === "anthropic") && (provider.model === null || typeof provider.model === "string") && typeof provider.keyPresent === "boolean" && typeof provider.configured === "boolean")) return false;
  for (const id of ["draft-content", "translate", "summarize", "seo-metadata"] as const) {
    const task = candidate.tasks[id];
    if (!task || typeof task.enabled !== "boolean" || !Number.isSafeInteger(task.maxOutputTokens) || task.maxOutputTokens < 64 || task.maxOutputTokens > 8192) return false;
  }
  return true;
}

const defaults: Settings = {
  providers: {
    openai: { id: "openai", model: null, keyPresent: false, configured: false },
    anthropic: { id: "anthropic", model: null, keyPresent: false, configured: false }
  },
  primary: "openai", fallback: "anthropic",
  tasks: {
    "draft-content": { enabled: true, maxOutputTokens: 2048 },
    translate: { enabled: true, maxOutputTokens: 2048 },
    summarize: { enabled: true, maxOutputTokens: 2048 },
    "seo-metadata": { enabled: true, maxOutputTokens: 2048 }
  }
};

const copy = {
  ar: { title: "مركز الذكاء الاصطناعي", intro: "إعدادات فعلية محفوظة على الخادم، مع بقاء مفاتيح API مخفية.", stateOpen: "المساعد جاهز", stateClosed: "المساعد مغلق", stateUnknown: "حالة المساعد غير معروفة", readiness: "فحص الجاهزية", checking: "بانتظار الحالة", runtimeReady: "محرك التشغيل", primaryReady: "المزود الأساسي", fallbackReady: "المزود الاحتياطي", distinctRoute: "مساران مختلفان", yes: "جاهز", no: "غير جاهز", activeTasks: "المهام المفعّلة", refresh: "تحديث الحالة", providers: "مزودو الذكاء الاصطناعي", configured: "مهيأ", missing: "غير مهيأ", model: "معرّف النموذج", key: "مفتاح API", present: "مفتاح محفوظ — مخفي", absent: "لا يوجد مفتاح", keyPlaceholder: "ألصق مفتاحاً جديداً (اتركه فارغاً للاحتفاظ بالحالي)", primary: "المزود الأساسي", fallback: "المزود الاحتياطي", tasks: "المهام المتاحة", draft: "كتابة المحتوى", draftDesc: "إنشاء مسودات جديدة داخل مساحة إدارة المحتوى، دون نشر تلقائي.", translate: "الترجمة", translateDesc: "تحويل المحتوى بين اللغات المدعومة مع الحفاظ على المعنى والبنية.", summarize: "التلخيص", summarizeDesc: "استخراج خلاصة قصيرة من محتوى طويل لتسهيل المراجعة.", seo: "بيانات SEO", seoDesc: "اقتراح عنوان ووصف وبيانات تعريف لمحركات البحث.", enabled: "مفعّلة", disabled: "متوقفة", serverState: "حالة الخادم", runtimeEnabled: "مفعّلة على الخادم", runtimeDisabled: "متوقفة على الخادم", runtimeUnknown: "لم تُتحقق بعد", pendingApply: "سيُطبّق بعد الحفظ", limit: "حد الإخراج", presets: "اختيار سريع للحد", save: "حفظ الإعدادات", saving: "جارٍ الحفظ…", saved: "تم حفظ الإعدادات المشفرة على الخادم.", error: "تعذر حفظ الإعدادات. تحقق من الجلسة والاتصال والإدخالات.", loadError: "تعذر تحميل إعدادات الذكاء الاصطناعي.", security: "تُشفّر المفاتيح قبل تخزينها في Redis، ولا تُعاد إلى المتصفح. اترك حقل المفتاح فارغاً للاحتفاظ بالمفتاح الحالي.", runtime: "محرك التوليد وسجل الاستخدام مرتبطان. يلزم تطبيق ترحيل قاعدة البيانات وتجهيز مزودين مختلفين قبل فتح الخدمة.", routeError: "اختر مزودين مختلفين.", modelError: "اسم النموذج يجب أن يبدأ بحرف أو رقم، ويحتوي على أحرف أو أرقام أو . _ : - فقط (حتى 120 حرفاً).", admin: "العودة إلى لوحة الإدارة", reset: "إزالة المفتاح المحفوظ", clear: "إزالة المفتاح عند الحفظ", showKey: "إظهار المفتاح", hideKey: "إخفاء المفتاح", autoHideKey: "سيُخفى المفتاح تلقائياً بعد 30 ثانية.", unsaved: "توجد تغييرات غير محفوظة", clean: "كل الإعدادات محفوظة", unsavedHint: "لم تُرسل التغييرات إلى الخادم بعد.", discard: "تراجع عن التغييرات" },
  en: { title: "AI control room", intro: "Persistent server-side settings with hidden API credentials.", stateOpen: "Assistant ready", stateClosed: "Assistant is closed", stateUnknown: "Assistant status unknown", readiness: "Readiness checks", checking: "Waiting for status", runtimeReady: "Generation runtime", primaryReady: "Primary provider", fallbackReady: "Fallback provider", distinctRoute: "Distinct provider routes", yes: "Ready", no: "Not ready", activeTasks: "Enabled tasks", refresh: "Refresh status", providers: "AI providers", configured: "Configured", missing: "Not configured", model: "Model ID", key: "API key", present: "Key saved — hidden", absent: "No key", keyPlaceholder: "Paste a new key (leave blank to keep current)", primary: "Primary provider", fallback: "Fallback provider", tasks: "Available tasks", draft: "Content drafting", draftDesc: "Create new drafts in the content workspace without publishing automatically.", translate: "Translation", translateDesc: "Translate content between supported languages while preserving meaning and structure.", summarize: "Summarization", summarizeDesc: "Produce a concise summary of longer material for faster review.", seo: "SEO metadata", seoDesc: "Suggest search titles, descriptions and metadata for a content item.", enabled: "Enabled", disabled: "Disabled", serverState: "Server state", runtimeEnabled: "Enabled on server", runtimeDisabled: "Disabled on server", runtimeUnknown: "Not checked yet", pendingApply: "Applies after saving", limit: "Output limit", presets: "Quick limit presets", save: "Save settings", saving: "Saving…", saved: "Encrypted settings saved on the server.", error: "Could not save settings. Check your session, connection and inputs.", loadError: "Could not load AI settings.", security: "Keys are encrypted before storage in Redis and never returned to the browser. Leave the key field blank to retain the current key.", runtime: "The generation runtime and usage audit are connected. Apply the database migration and configure two distinct providers before opening the service.", routeError: "Choose two different providers.", modelError: "Model IDs must start with a letter or number and contain only letters, numbers, ., _, : or - (up to 120 characters).", admin: "Back to admin", reset: "Remove saved key", clear: "Remove key on save", showKey: "Show key", hideKey: "Hide key", autoHideKey: "The key is automatically hidden after 30 seconds.", unsaved: "Unsaved changes", clean: "All settings are saved", unsavedHint: "These changes have not been sent to the server.", discard: "Discard changes" },
  ru: { title: "Центр управления ИИ", intro: "Постоянные серверные настройки; API-ключи скрыты.", stateOpen: "Помощник готов", stateClosed: "Помощник выключен", stateUnknown: "Статус помощника неизвестен", readiness: "Проверка готовности", checking: "Ожидание статуса", runtimeReady: "Среда генерации", primaryReady: "Основной провайдер", fallbackReady: "Резервный провайдер", distinctRoute: "Разные маршруты", yes: "Готово", no: "Не готово", activeTasks: "Активные задачи", refresh: "Обновить статус", providers: "Провайдеры ИИ", configured: "Настроен", missing: "Не настроен", model: "ID модели", key: "API-ключ", present: "Ключ сохранён — скрыт", absent: "Ключ отсутствует", keyPlaceholder: "Новый ключ (пусто — оставить текущий)", primary: "Основной провайдер", fallback: "Резервный провайдер", tasks: "Доступные задачи", draft: "Создание контента", draftDesc: "Создание черновиков в рабочем пространстве без автоматической публикации.", translate: "Перевод", translateDesc: "Перевод материалов между поддерживаемыми языками с сохранением смысла и структуры.", summarize: "Сводка", summarizeDesc: "Краткое изложение длинного материала для удобной проверки.", seo: "SEO-метаданные", seoDesc: "Подбор заголовка, описания и метаданных для поисковых систем.", enabled: "Включено", disabled: "Выключено", serverState: "Состояние сервера", runtimeEnabled: "Включено на сервере", runtimeDisabled: "Отключено на сервере", runtimeUnknown: "Ещё не проверено", pendingApply: "Применится после сохранения", limit: "Лимит вывода", presets: "Быстрый выбор лимита", save: "Сохранить настройки", saving: "Сохранение…", saved: "Зашифрованные настройки сохранены на сервере.", error: "Не удалось сохранить настройки. Проверьте сессию, соединение и данные.", loadError: "Не удалось загрузить настройки ИИ.", security: "Ключи шифруются до сохранения в Redis и не возвращаются браузеру. Пустое поле оставляет текущий ключ.", runtime: "Runtime генерации и аудит использования подключены. Примените миграцию БД и настройте двух разных провайдеров перед запуском.", routeError: "Выберите двух разных провайдеров.", modelError: "ID модели должен начинаться с буквы или цифры и содержать только буквы, цифры, ., _, : или - (до 120 символов).", admin: "Назад в панель", reset: "Удалить сохранённый ключ", clear: "Удалить ключ при сохранении", showKey: "Показать ключ", hideKey: "Скрыть ключ", autoHideKey: "Ключ будет автоматически скрыт через 30 секунд.", unsaved: "Есть несохранённые изменения", clean: "Все настройки сохранены", unsavedHint: "Изменения ещё не отправлены на сервер.", discard: "Отменить изменения" }
} as const;

export function AdminAiWorkspace({ locale, active = true }: { locale: "ar" | "en" | "ru"; active?: boolean }) {
  const t = copy[locale];
  const [settings, setSettings] = useState<Settings>(defaults);
  const [baseline, setBaseline] = useState<Settings>(defaults);
  const [keys, setKeys] = useState<Record<ProviderId, string>>({ openai: "", anthropic: "" });
  const [clearKeys, setClearKeys] = useState<Record<ProviderId, boolean>>({ openai: false, anthropic: false });
  const [revealKeys, setRevealKeys] = useState<Record<ProviderId, boolean>>({ openai: false, anthropic: false });
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(baseline) || Boolean(keys.openai.trim() || keys.anthropic.trim()) || clearKeys.openai || clearKeys.anthropic;

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError("");
    try {
      const [statusResponse, settingsResponse] = await Promise.all([
        fetch("/api/ai/status", { cache: "no-store", signal }),
        fetch("/api/ai/settings", { cache: "no-store", signal })
      ]);
      if (!statusResponse.ok || !settingsResponse.ok) throw new Error(t.loadError);
      const nextStatus: unknown = await statusResponse.json();
      const payload: unknown = await settingsResponse.json();
      const nextSettings = payload && typeof payload === "object" ? (payload as { data?: unknown }).data : null;
      if (!isStatus(nextStatus) || !isSettings(nextSettings)) throw new Error(t.loadError);
      if (!signal?.aborted) {
        setStatus(nextStatus);
        setSettings(nextSettings);
        setBaseline(nextSettings);
      }
    } catch {
      if (!signal?.aborted) setError(t.loadError);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (!revealKeys.openai && !revealKeys.anthropic) return;
    const timeout = window.setTimeout(() => setRevealKeys({ openai: false, anthropic: false }), 30_000);
    return () => window.clearTimeout(timeout);
  }, [revealKeys]);

  useEffect(() => {
    const hideRevealedKeys = () => setRevealKeys({ openai: false, anthropic: false });
    if (!active || document.visibilityState === "hidden") hideRevealedKeys();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") hideRevealedKeys();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [active]);

  useEffect(() => {
    if (!hasChanges) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [hasChanges]);

  function updateTask(id: TaskId, patch: Partial<Task>) {
    setSettings(current => ({ ...current, tasks: { ...current.tasks, [id]: { ...current.tasks[id], ...patch } } }));
    setNotice(""); setError("");
  }
  function updateProvider(id: ProviderId, patch: Partial<Provider>) {
    setSettings(current => ({ ...current, providers: { ...current.providers, [id]: { ...current.providers[id], ...patch } } }));
    setNotice(""); setError("");
  }

  async function save() {
    if (saving || loading || !hasChanges) return;
    if (settings.primary === settings.fallback) { setError(t.routeError); return; }
    const modelPattern = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,119}$/;
    if ((["openai", "anthropic"] as const).some(id => { const model = settings.providers[id].model?.trim() ?? ""; return model !== "" && !modelPattern.test(model); })) { setError(t.modelError); return; }
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
    if (!csrf) { setError(t.error); return; }
    setSaving(true); setError(""); setNotice("");
    const providers: Record<string, unknown> = {};
    for (const id of ["openai", "anthropic"] as const) {
      providers[id] = {
        model: settings.providers[id].model?.trim() ?? "",
        ...(keys[id].trim() ? { apiKey: keys[id].trim() } : {}),
        ...(clearKeys[id] ? { clearKey: true } : {})
      };
    }
    try {
      const response = await fetch("/api/ai/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: JSON.stringify({ providers, primary: settings.primary, fallback: settings.fallback, tasks: settings.tasks })
      });
      if (!response.ok) throw new Error(t.error);
      const payload: unknown = await response.json();
      const savedSettings = payload && typeof payload === "object" ? (payload as { data?: unknown }).data : null;
      if (!isSettings(savedSettings)) throw new Error(t.error);
      setSettings(savedSettings);
      setBaseline(savedSettings);
      setKeys({ openai: "", anthropic: "" });
      setClearKeys({ openai: false, anthropic: false });
      setRevealKeys({ openai: false, anthropic: false });
      setNotice(t.saved);
      // The PUT response is authoritative for settings. Refresh readiness separately so
      // a transient status endpoint failure cannot report a successful save as failed.
      fetch("/api/ai/status", { cache: "no-store" }).then(async statusResponse => {
        if (statusResponse.ok) {
          const refreshedStatus: unknown = await statusResponse.json();
          if (isStatus(refreshedStatus)) setStatus(refreshedStatus);
        }
      }).catch(() => undefined);
    } catch { setError(t.error); }
    finally { setSaving(false); }
  }

  function discardChanges() {
    if (saving || loading) return;
    setSettings(baseline);
    setKeys({ openai: "", anthropic: "" });
    setClearKeys({ openai: false, anthropic: false });
    setRevealKeys({ openai: false, anthropic: false });
    setError(""); setNotice("");
  }

  const taskLabels: Record<TaskId, string> = { "draft-content": t.draft, translate: t.translate, summarize: t.summarize, "seo-metadata": t.seo };
  const taskDescriptions: Record<TaskId, string> = { "draft-content": t.draftDesc, translate: t.translateDesc, summarize: t.summarizeDesc, "seo-metadata": t.seoDesc };
  return <section className="qam-admin-ai" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} aria-busy={loading || saving} onKeyDownCapture={(event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "s") return;
    if (saving || loading || !hasChanges || settings.primary === settings.fallback) return;
    event.preventDefault();
    void save();
  }}>
    <header className="qam-admin-ai-heading"><div><p>QAMARIYA / AI</p><h2>{t.title}</h2><span>{t.intro}</span></div><button type="button" onClick={() => void load()} disabled={loading || saving || hasChanges} title={hasChanges ? t.unsavedHint : t.refresh}>{loading ? "…" : t.refresh}</button></header>
    {error && <p role="alert" className="qam-admin-ai-error">{error}</p>}
    {notice && <p role="status" className="qam-admin-ai-success">{notice}</p>}
    <div className={"qam-admin-ai-change-state" + (hasChanges ? " is-dirty" : " is-clean")} role="status"><span aria-hidden="true">{hasChanges ? "●" : "✓"}</span><strong>{hasChanges ? t.unsaved : t.clean}</strong>{hasChanges && <small>{t.unsavedHint}</small>}</div>
    <div className={"qam-admin-ai-state " + (status ? status.open ? "is-open" : "is-closed" : "is-unknown")}><span className="qam-admin-ai-indicator" /><div><strong>{status ? status.open ? t.stateOpen : t.stateClosed : t.stateUnknown}</strong><small>{status ? status.open ? "READY" : "OFFLINE" : "UNKNOWN"}</small></div></div>
    <section className="qam-admin-ai-readiness" aria-label={t.readiness}><div className="qam-admin-ai-section-title"><span>00</span><h3>{t.readiness}</h3></div><div className="qam-admin-ai-readiness-grid">{[
      { label: t.runtimeReady, ready: status ? status.runtimeConfigured : null },
      { label: t.primaryReady, ready: status ? status.routing.ready : null },
      { label: t.fallbackReady, ready: status ? status.routing.fallbackReady : null },
      { label: t.distinctRoute, ready: status ? status.routing.crossCompanyFallback : null }
    ].map(check => <article key={check.label} className={check.ready === null ? "is-unknown" : check.ready ? "is-ready" : "is-missing"}><span aria-hidden="true">{check.ready === null ? "…" : check.ready ? "✓" : "—"}</span><div><strong>{check.label}</strong><small>{check.ready === null ? t.checking : check.ready ? t.yes : t.no}</small></div></article>)}</div><p className="qam-admin-ai-task-count">{t.activeTasks}: <strong>{status ? Object.values(status.tasks).filter(task => task.enabled).length : "—"}</strong> / {status ? Object.keys(status.tasks).length : "—"}</p></section>
    <div className="qam-admin-ai-section-title"><span>01</span><h3>{t.providers}</h3></div>
    <div className="qam-admin-ai-grid">{(["openai", "anthropic"] as const).map(id => {
      const provider = settings.providers[id];
      return <article key={id}><header><div><small>{id === "openai" ? "OpenAI" : "Anthropic"}</small><h3>{provider.configured ? t.configured : t.missing}</h3></div><span className={provider.configured ? "is-ready" : "is-missing"}>{provider.keyPresent ? t.present : t.absent}</span></header>
        <label className="qam-admin-ai-field"><span>{t.model}</span><input disabled={saving || loading} value={provider.model ?? ""} onChange={event => updateProvider(id, { model: event.target.value })} maxLength={120} placeholder={id === "openai" ? "gpt-4.1-mini" : "claude-sonnet-4-5"} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
        <label className="qam-admin-ai-field"><span>{t.key}</span><div className="qam-admin-ai-secret-field"><input disabled={saving || loading} type={revealKeys[id] ? "text" : "password"} maxLength={512} value={keys[id]} onChange={event => { setKeys(current => ({ ...current, [id]: event.target.value })); setClearKeys(current => ({ ...current, [id]: false })); }} placeholder={provider.keyPresent ? t.present : t.keyPlaceholder} autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} /><button type="button" disabled={saving || loading || !keys[id]} aria-label={revealKeys[id] ? t.hideKey : t.showKey} aria-pressed={revealKeys[id]} title={t.autoHideKey} onClick={() => setRevealKeys(current => ({ ...current, [id]: !current[id] }))}>{revealKeys[id] ? t.hideKey : t.showKey}</button></div></label>
        {provider.keyPresent && <label className="qam-admin-ai-clear"><input disabled={saving || loading} type="checkbox" checked={clearKeys[id]} onChange={event => { const checked = event.target.checked; setClearKeys(current => ({ ...current, [id]: checked })); if (checked) { setKeys(current => ({ ...current, [id]: "" })); setRevealKeys(current => ({ ...current, [id]: false })); } }} />{t.clear}</label>}
      </article>;
    })}</div>
    <div className="qam-admin-ai-section-title"><span>02</span><h3>{t.primary} / {t.fallback}</h3></div>
    {settings.primary === settings.fallback ? <p className="qam-admin-ai-route-warning" role="alert">{t.routeError}</p> : null}
    <div className="qam-admin-ai-route qam-admin-ai-route-edit"><label className="qam-admin-ai-field"><span>{t.primary}</span><select disabled={saving || loading} value={settings.primary} onChange={event => { setSettings(current => ({ ...current, primary: event.target.value as ProviderId })); setError(""); setNotice(""); }}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></label><b>→</b><label className="qam-admin-ai-field"><span>{t.fallback}</span><select disabled={saving || loading} value={settings.fallback} onChange={event => { setSettings(current => ({ ...current, fallback: event.target.value as ProviderId })); setError(""); setNotice(""); }}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></label></div>
    <div className="qam-admin-ai-section-title"><span>03</span><h3>{t.tasks}</h3></div>
    <div className="qam-admin-ai-tasks">{(Object.keys(settings.tasks) as TaskId[]).map(id => <article key={id}><div className="qam-admin-ai-task-copy"><strong>{taskLabels[id]}</strong><p>{taskDescriptions[id]}</p><label className="qam-admin-ai-switch"><input disabled={saving || loading} type="checkbox" checked={settings.tasks[id].enabled} onChange={event => updateTask(id, { enabled: event.target.checked })}/><span>{settings.tasks[id].enabled ? t.enabled : t.disabled}</span></label>
            <p className={"qam-admin-ai-task-runtime " + (status ? status.tasks[id]?.enabled ? "is-enabled" : "is-disabled" : "is-unknown")} role="status">
              <span>{t.serverState}:</span>
              <strong>{status ? status.tasks[id]?.enabled ? t.runtimeEnabled : t.runtimeDisabled : t.runtimeUnknown}</strong>
              {status && status.tasks[id]?.enabled !== settings.tasks[id].enabled ? <small>{t.pendingApply}</small> : null}
            </p></div><label className="qam-admin-ai-field"><span>{t.limit}</span><input disabled={saving || loading} type="number" min={64} max={8192} step={64} value={settings.tasks[id].maxOutputTokens} onChange={event => { const raw = Number(event.target.value); const bounded = Math.min(8192, Math.max(64, Number.isFinite(raw) ? raw : 64)); updateTask(id, { maxOutputTokens: Math.round(bounded / 64) * 64 }); }}/><small className="qam-admin-ai-presets-label">{t.presets}</small><div className="qam-admin-ai-presets" role="group" aria-label={`${taskLabels[id]} — ${t.presets}`}>{[512, 1024, 2048, 4096].map(value => <button key={value} type="button" disabled={saving || loading} aria-pressed={settings.tasks[id].maxOutputTokens === value} className={settings.tasks[id].maxOutputTokens === value ? "is-active" : ""} onClick={() => updateTask(id, { maxOutputTokens: value })}>{value.toLocaleString(locale)}</button>)}</div></label></article>)}</div>
    <aside className="qam-admin-ai-security"><strong>{t.security}</strong><p>{t.runtime}</p></aside>
    <div className="qam-admin-ai-actions">{hasChanges && <button type="button" className="qam-admin-ai-discard" onClick={discardChanges} disabled={saving || loading}>{t.discard}</button>}<button type="button" aria-keyshortcuts="Control+S Meta+S" title="Ctrl / ⌘ + S" onClick={() => void save()} disabled={saving || loading || !hasChanges}>{saving ? t.saving : t.save}</button><a href={"/" + locale + "/ai"}>{t.admin} ↗</a></div>
    <style jsx>{`
      .qam-admin-ai{--ink:#0e1117;--blue:#002d62;--green:#08735b;display:grid;gap:22px;color:var(--ink)}
      .qam-admin-ai-heading{display:flex;align-items:center;justify-content:space-between;gap:20px}.qam-admin-ai-heading p{margin:0 0 7px;color:#097969;font-size:10px;letter-spacing:.18em}.qam-admin-ai-heading h2{margin:0;font:600 clamp(28px,3vw,42px)/1.2 var(--font-display,Georgia,serif)}.qam-admin-ai-heading span{display:block;margin-top:8px;color:#0e111780;font-size:13px}.qam-admin-ai-heading button{min-height:42px;padding:0 16px;border:1px solid #002d6230;border-radius:999px;background:white;color:var(--blue);cursor:pointer}
      .qam-admin-ai-state{display:flex;align-items:center;gap:14px;padding:20px;border:1px solid #b0002035;border-radius:16px;background:#b0002008;color:#8d3040}.qam-admin-ai-state.is-open{border-color:#08735b40;background:#08735b09;color:var(--green)}.qam-admin-ai-indicator{width:12px;height:12px;border-radius:50%;background:#a33;box-shadow:0 0 0 5px #b0002010}.is-open .qam-admin-ai-indicator{background:#08735b;box-shadow:0 0 0 5px #08735b12}.qam-admin-ai-state div{display:grid;gap:5px}.qam-admin-ai-state.is-unknown{border-color:#66708535;background:#66708508;color:#667085}.qam-admin-ai-state.is-unknown .qam-admin-ai-indicator{background:#667085;box-shadow:0 0 0 5px #66708512}.qam-admin-ai-state strong{font-size:15px} .qam-admin-ai-state small{font-size:11px;opacity:.75}
      .qam-admin-ai-readiness{display:grid;gap:12px}.qam-admin-ai-readiness-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.qam-admin-ai-readiness-grid article{display:flex;align-items:center;gap:10px;min-width:0;padding:13px;border:1px solid #0e11171b;border-radius:12px;background:#ffffffa8}.qam-admin-ai-readiness-grid article>span{display:grid;place-items:center;width:25px;height:25px;flex:0 0 auto;border-radius:50%;background:#b0002010;color:#9b3440;font-weight:700}.qam-admin-ai-readiness-grid article.is-ready>span{background:#08735b12;color:#08735b}.qam-admin-ai-readiness-grid article div{display:grid;gap:4px;min-width:0}.qam-admin-ai-readiness-grid strong{font-size:11px}.qam-admin-ai-readiness-grid small{font-size:10px;color:#8d3040} .qam-admin-ai-readiness-grid .is-ready small{color:#08735b}.qam-admin-ai-readiness-grid article.is-unknown>span{background:#66708512;color:#667085}.qam-admin-ai-readiness-grid article.is-unknown small{color:#667085}.qam-admin-ai-task-count{margin:0;color:#667085;font-size:12px}.qam-admin-ai-task-count strong{color:#0e1117}
      .qam-admin-ai-section-title{display:flex;align-items:center;gap:12px;margin-top:8px}.qam-admin-ai-section-title span{color:#b00020;font-size:11px}.qam-admin-ai-section-title h3{margin:0;font:600 22px var(--font-display,Georgia,serif)}
      .qam-admin-ai-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.qam-admin-ai-grid article{padding:20px;border:1px solid #0e11171b;border-radius:16px;background:#ffffffa8;display:grid;gap:15px}.qam-admin-ai-grid article header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.qam-admin-ai-grid small{color:#097969;font-size:10px}.qam-admin-ai-grid h3{margin:4px 0;font-size:18px}.qam-admin-ai-grid article header>span{font-size:10px;color:#a33}.qam-admin-ai-grid article header>span.is-ready{color:#08735b}
      .qam-admin-ai-field{display:grid;gap:7px;min-width:0}.qam-admin-ai-field>span{font-size:11px;color:#0e111780}.qam-admin-ai-field input,.qam-admin-ai-field select{width:100%;min-height:43px;padding:10px 12px;border:1px solid #0e111725;border-radius:10px;background:#fff;color:#0e1117;font:12px var(--font-body,system-ui,sans-serif);min-width:0}.qam-admin-ai-secret-field{display:flex;gap:7px;min-width:0}.qam-admin-ai-secret-field input{flex:1;min-width:0}.qam-admin-ai-secret-field button{flex:0 0 auto;padding:0 12px;border:1px solid #0e111725;border-radius:10px;background:#fff;color:#002d62;font:11px var(--font-body,system-ui,sans-serif);cursor:pointer}.qam-admin-ai-secret-field button:disabled{opacity:.5;cursor:not-allowed}.qam-admin-ai-route-warning{margin:0;padding:10px 13px;border-inline-start:3px solid #b00020;border-radius:8px;background:#b000200c;color:#8d3040;font-size:12px}.qam-admin-ai-field input:focus,.qam-admin-ai-field select:focus{outline:2px solid #002d6245;outline-offset:1px}
      .qam-admin-ai-clear,.qam-admin-ai-switch{display:flex;align-items:center;gap:8px;font-size:11px;color:#0e1117a6}.qam-admin-ai-clear input,.qam-admin-ai-switch input{accent-color:#002d62}
      .qam-admin-ai-route{display:flex;align-items:end;gap:18px;padding:18px 20px;border:1px solid #0e11171b;border-radius:15px;background:#ffffffa8}.qam-admin-ai-route .qam-admin-ai-field{flex:1}.qam-admin-ai-route>b{padding-bottom:12px;color:#b00020}
      .qam-admin-ai-tasks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.qam-admin-ai-tasks article{display:grid;gap:16px;padding:18px;border:1px solid #0e11171b;border-radius:14px;background:#ffffffa8}.qam-admin-ai-tasks article>div{display:flex;justify-content:space-between;align-items:center;gap:12px}.qam-admin-ai-tasks article strong{font-size:13px}.qam-admin-ai-task-copy{display:grid;gap:8px}.qam-admin-ai-task-copy p{margin:0;color:#667085;font-size:11px;line-height:1.75}.qam-admin-ai-task-runtime{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0;color:#667085;font-size:10px;line-height:1.6}.qam-admin-ai-task-runtime strong{font-size:10px;color:#667085}.qam-admin-ai-task-runtime.is-enabled strong{color:#08735b}.qam-admin-ai-task-runtime.is-disabled strong{color:#9b3440}.qam-admin-ai-task-runtime small{padding:3px 7px;border-radius:999px;background:#ffbf0018;color:#8a641c;font-size:9px}
      .qam-admin-ai-presets-label{color:#667085;font-size:10px}.qam-admin-ai-presets{display:flex;flex-wrap:wrap;gap:6px}.qam-admin-ai-presets button{min-height:30px;padding:4px 9px;border:1px solid #0e111725;border-radius:999px;background:#fff;color:#344054;font:10px var(--font-body,system-ui,sans-serif);cursor:pointer}.qam-admin-ai-presets button.is-active{border-color:#002d62;background:#002d620d;color:#002d62;font-weight:750}.qam-admin-ai-presets button:disabled{opacity:.5;cursor:wait}.qam-admin-ai-presets button:focus-visible{outline:2px solid #002d62;outline-offset:2px}
.qam-admin-ai-security{padding:17px 19px;border-inline-start:3px solid #ffbf00;border-radius:0 12px 12px 0;background:#ffbf0010}.qam-admin-ai-security strong{font-size:13px}.qam-admin-ai-security p{margin:8px 0 0;color:#0e1117a6;font-size:12px;line-height:1.9}
       .qam-admin-ai-change-state{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 13px;border:1px solid #cfe5dc;border-radius:11px;background:#f1f8f5;color:#18745d;font-size:11px}.qam-admin-ai-change-state.is-dirty{border-color:#f0d7a8;background:#fff8e9;color:#956516}.qam-admin-ai-change-state small{color:#8a6b3f;font-size:10px}.qam-admin-ai-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.qam-admin-ai-actions button{min-height:46px;padding:0 24px;border:0;border-radius:999px;background:#002d62;color:#fff;font-weight:650;cursor:pointer}.qam-admin-ai-actions button:disabled{opacity:.55;cursor:wait}.qam-admin-ai-actions button.qam-admin-ai-discard{border:1px solid #d6dbe2;background:#fff;color:#344054}.qam-admin-ai-actions a{color:#002d62;font-size:12px}.qam-admin-ai-error,.qam-admin-ai-success{padding:12px 15px;border-radius:10px;font-size:12px}.qam-admin-ai-error{background:#b0002010;color:#8d3040}.qam-admin-ai-success{background:#08735b10;color:#08735b}
      @media(max-width:900px){.qam-admin-ai-readiness-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){.qam-admin-ai-grid,.qam-admin-ai-tasks{grid-template-columns:1fr}.qam-admin-ai-heading{align-items:flex-start;flex-direction:column}.qam-admin-ai-route{align-items:stretch;flex-direction:column}.qam-admin-ai-route>b{display:none}.qam-admin-ai-actions{align-items:flex-start;flex-direction:column}}
    `}</style>
  </section>;
}
