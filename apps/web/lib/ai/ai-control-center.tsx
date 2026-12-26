"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AiProviderStatus } from "./provider-registry.mjs";
import { AiGenerationApiClient, AiGenerationApiError, type AiGenerationTask } from "./ai-generation-api-client.mjs";
import { createAiControlDraft, validateAiControlDraft } from "./control-center-model.mjs";
import type { AiControlDraft, AiControlSnapshot } from "./control-center-model.mjs";

type Locale = "ar" | "en" | "ru";
const messages = {
  ar: {
    title: "مركز تحكم الذكاء الاصطناعي", subtitle: "إدارة مزودي النماذج وسياسات المهام", preview: "معاينة محلية — لا تُحفظ التعديلات؛ وتجربة التوليد تستخدم مسار الخادم المحمي.", previewBadge: "معاينة", modelStatus: "حالة النموذج", crossCompany: "تحويل احتياطي بين شركتين مختلفتين", generationServerPolicy: "تستخدم تجربة التوليد مسار المزود وسياسة الحدود المفعّلة على الخادم؛ تعديلات هذه المعاينة لا تغيّر إعدادات الخادم.", inputLimit: "الحد الأقصى 30,000 حرف", fallbackUsed: "تم استخدام المزود الاحتياطي.", validationErrors: { AI_CONTROL_INVALID_INPUT: "بيانات إعدادات التحكم غير صالحة.", AI_CONTROL_INVALID_ROUTE: "اختر مزودين مختلفين للمسار الأساسي والاحتياطي.", AI_CONTROL_COMPANY_MISMATCH: "يجب أن ينتمي المزودان إلى شركتين مختلفتين.", AI_CONTROL_PRIMARY_UNAVAILABLE: "المزود الأساسي غير مهيأ على الخادم.", AI_CONTROL_FALLBACK_UNAVAILABLE: "المزود الاحتياطي غير مهيأ على الخادم.", AI_CONTROL_INVALID_TASK_POLICY: "تحقق من مهام الذكاء الاصطناعي وحدود الإخراج.", AI_CONTROL_MISSING_TASKS: "يجب تحديد سياسة لكل مهمة مدعومة.", unknown: "تعذر التحقق من إعدادات التحكم." }, generationErrors: { REQUEST_FORBIDDEN: "يلزم تسجيل الدخول بصلاحية المالك أو المسؤول والتحقق AAL2.", AI_INVALID_REQUEST: "الطلب غير صالح أو لا يملك المستخدم الصلاحية المطلوبة.", AI_TASK_DISABLED: "هذه المهمة متوقفة وفق سياسة الخادم.", AI_TASK_POLICY_UNAVAILABLE: "سياسة مهام الذكاء الاصطناعي غير متاحة حالياً.", AI_AUDIT_FAILED: "تعذر تسجيل الاستخدام؛ لم يُعرض أي ناتج.", AI_GENERATION_FAILED: "تعذر على مزودي الذكاء الاصطناعي إكمال الطلب.", AI_RATE_LIMITED: "تم بلوغ حد الطلبات؛ حاول لاحقاً.", AI_API_UNAVAILABLE: "تعذر الوصول إلى خدمة الذكاء الاصطناعي.", AI_INTERNAL_ERROR: "خدمة الذكاء الاصطناعي غير متاحة حالياً." },
    providers: "المزودون", primary: "المزود الأساسي", fallback: "المزود الاحتياطي", tasks: "سياسات المهام",
    enabled: "مفعّل", disabled: "متوقف", configured: "مهيأ على الخادم", missing: "يحتاج إعداد مفتاح ونموذج على الخادم",
    key: "المفتاح", model: "النموذج", present: "موجود — مخفي", absent: "غير مضبوط", valid: "صالح", invalid: "غير صالح",
    limit: "حد الإخراج", save: "التحقق من الإعدادات", ready: "المسار جاهز حسب إعدادات الخادم", notReady: "لا يوجد مسار AI مكتمل على الخادم",
    saved: "الإعدادات صحيحة، لكن لم تُحفظ. يلزم ربط مخزن الإعدادات والمصادقة أولاً.",
    safety: "المفاتيح لا تُعرض في المتصفح. لا توجد مفاتيح أو نماذج افتراضية مخترعة.",
    taskNames: { "draft-content": "كتابة المحتوى", translate: "الترجمة", summarize: "التلخيص", "seo-metadata": "بيانات SEO" },
    error: "الإعدادات غير صالحة:", generateTitle: "تجربة التوليد الآمن", generateHelp: "أرسل نصاً تجريبياً إلى مسار الخادم المحمي. لا تُرسل مفاتيح المزودين من المتصفح.", source: "النص المصدر", chooseTask: "نوع المهمة", generate: "توليد", generating: "جارٍ التوليد…", output: "الناتج", providerInfo: "المزود والنموذج", generationUnavailable: "تعذر التوليد. تحقق من تسجيل الدخول وإعداد الخادم.", csrfMissing: "رمز الحماية غير متاح؛ لم يُرسل أي طلب.", cancelGeneration: "إلغاء التوليد", generationCancelled: "تم إلغاء التوليد.", copyOutput: "نسخ الناتج", copiedOutput: "تم نسخ الناتج.", copyFailed: "تعذر النسخ؛ يمكنك تحديد النص ونسخه يدوياً."
  },
  en: {
    title: "AI Control Center", subtitle: "Provider routing and task policies", preview: "Local preview — edits are not saved; the generation test uses the protected server route.", previewBadge: "PREVIEW", modelStatus: "Model status", crossCompany: "Cross-company fallback", generationServerPolicy: "Generation uses the active server provider route and task limits. Changes in this preview do not alter server settings.", inputLimit: "Maximum 30,000 characters", fallbackUsed: "The fallback provider was used.", validationErrors: { AI_CONTROL_INVALID_INPUT: "The AI control settings are invalid.", AI_CONTROL_INVALID_ROUTE: "Choose different primary and fallback providers.", AI_CONTROL_COMPANY_MISMATCH: "The providers must belong to different companies.", AI_CONTROL_PRIMARY_UNAVAILABLE: "The primary provider is not configured on the server.", AI_CONTROL_FALLBACK_UNAVAILABLE: "The fallback provider is not configured on the server.", AI_CONTROL_INVALID_TASK_POLICY: "Check the supported tasks and output limits.", AI_CONTROL_MISSING_TASKS: "A policy is required for every supported task.", unknown: "The AI control settings could not be validated." }, generationErrors: { REQUEST_FORBIDDEN: "Owner/admin access with AAL2 verification is required.", AI_INVALID_REQUEST: "The request is invalid or the user is not authorized.", AI_TASK_DISABLED: "This task is disabled by the active server policy.", AI_TASK_POLICY_UNAVAILABLE: "The AI task policy is unavailable.", AI_AUDIT_FAILED: "Usage could not be recorded; the generated result was withheld.", AI_GENERATION_FAILED: "The configured AI providers could not complete the request.", AI_RATE_LIMITED: "The request limit was reached. Try again later.", AI_API_UNAVAILABLE: "The AI service could not be reached.", AI_INTERNAL_ERROR: "The AI service is temporarily unavailable." },
    providers: "Providers", primary: "Primary provider", fallback: "Fallback provider", tasks: "Task policies",
    enabled: "Enabled", disabled: "Disabled", configured: "Configured on server", missing: "Server key and model required",
    key: "API key", model: "Model", present: "Present — hidden", absent: "Not configured", valid: "Valid", invalid: "Invalid",
    limit: "Output limit", save: "Validate settings", ready: "Server routing is configured", notReady: "No complete AI route is configured on the server",
    saved: "Settings are valid, but not saved. A persistent settings store and authentication are still required.",
    safety: "API keys never enter the browser. No provider keys or model IDs are invented.",
    taskNames: { "draft-content": "Content drafting", translate: "Translation", summarize: "Summarization", "seo-metadata": "SEO metadata" },
    error: "Invalid settings:", generateTitle: "Secure generation test", generateHelp: "Send sample text to the protected server route. Provider keys never leave the server.", source: "Source text", chooseTask: "Task", generate: "Generate", generating: "Generating…", output: "Output", providerInfo: "Provider and model", generationUnavailable: "Generation failed. Check sign-in and server configuration.", csrfMissing: "CSRF token is unavailable; no request was sent.", cancelGeneration: "Cancel generation", generationCancelled: "Generation cancelled.", copyOutput: "Copy output", copiedOutput: "Copied.", copyFailed: "Could not copy. You can select and copy the text manually."
  },
  ru: {
    title: "Центр управления ИИ", subtitle: "Маршрутизация провайдеров и политики задач", preview: "Локальный просмотр — изменения не сохраняются; генерация выполняется через защищённый серверный маршрут.", previewBadge: "ПРЕДПРОСМОТР", modelStatus: "Состояние модели", crossCompany: "Резервный маршрут между разными компаниями", generationServerPolicy: "Генерация использует активный серверный маршрут и лимиты задач. Изменения в предпросмотре не меняют настройки сервера.", inputLimit: "Не более 30 000 символов", fallbackUsed: "Использован резервный провайдер.", validationErrors: { AI_CONTROL_INVALID_INPUT: "Настройки центра управления некорректны.", AI_CONTROL_INVALID_ROUTE: "Выберите разных основного и резервного провайдеров.", AI_CONTROL_COMPANY_MISMATCH: "Провайдеры должны принадлежать разным компаниям.", AI_CONTROL_PRIMARY_UNAVAILABLE: "Основной провайдер не настроен на сервере.", AI_CONTROL_FALLBACK_UNAVAILABLE: "Резервный провайдер не настроен на сервере.", AI_CONTROL_INVALID_TASK_POLICY: "Проверьте задачи и лимиты вывода.", AI_CONTROL_MISSING_TASKS: "Нужна политика для каждой поддерживаемой задачи.", unknown: "Не удалось проверить настройки центра управления." }, generationErrors: { REQUEST_FORBIDDEN: "Требуется вход с правами владельца или администратора и проверкой AAL2.", AI_INVALID_REQUEST: "Запрос некорректен или у пользователя нет доступа.", AI_TASK_DISABLED: "Эта задача отключена активной политикой сервера.", AI_TASK_POLICY_UNAVAILABLE: "Политика задач ИИ сейчас недоступна.", AI_AUDIT_FAILED: "Не удалось записать использование; результат не показан.", AI_GENERATION_FAILED: "Провайдеры ИИ не смогли выполнить запрос.", AI_RATE_LIMITED: "Достигнут лимит запросов. Попробуйте позже.", AI_API_UNAVAILABLE: "Не удалось связаться со службой ИИ.", AI_INTERNAL_ERROR: "Служба ИИ временно недоступна." },
    providers: "Провайдеры", primary: "Основной провайдер", fallback: "Резервный провайдер", tasks: "Политики задач",
    enabled: "Включено", disabled: "Выключено", configured: "Настроено на сервере", missing: "Требуется ключ и модель на сервере",
    key: "API-ключ", model: "Модель", present: "Есть — скрыт", absent: "Не настроен", valid: "Корректна", invalid: "Некорректна",
    limit: "Лимит вывода", save: "Проверить настройки", ready: "Маршрут настроен на сервере", notReady: "Полный маршрут ИИ не настроен",
    saved: "Настройки корректны, но не сохранены. Сначала нужны хранилище настроек и авторизация.",
    safety: "API-ключи не передаются в браузер. Ключи и модели не выдумываются.",
    taskNames: { "draft-content": "Создание контента", translate: "Перевод", summarize: "Сводка", "seo-metadata": "SEO-метаданные" },
    error: "Некорректные настройки:", generateTitle: "Проверка безопасной генерации", generateHelp: "Отправьте пример текста в защищённый серверный маршрут. Ключи провайдеров остаются на сервере.", source: "Исходный текст", chooseTask: "Задача", generate: "Создать", generating: "Выполняется…", output: "Результат", providerInfo: "Провайдер и модель", generationUnavailable: "Не удалось выполнить генерацию. Проверьте вход и настройки сервера.", csrfMissing: "CSRF-токен недоступен; запрос не отправлен.", cancelGeneration: "Отменить генерацию", generationCancelled: "Генерация отменена.", copyOutput: "Скопировать результат", copiedOutput: "Скопировано.", copyFailed: "Не удалось скопировать. Вы можете выделить и скопировать текст вручную."
  }
} as const;

export function AiControlCenter({ locale, providers, routing }: {
  locale: Locale;
  providers: AiProviderStatus[];
  routing: AiControlSnapshot["routing"];
}) {
  const t = messages[locale];
  const snapshot = useMemo(() => ({ providers, routing }), [providers, routing]);
  const [draft, setDraft] = useState<AiControlDraft>(() => createAiControlDraft(snapshot));
  const [notice, setNotice] = useState("");
  const [generationTask, setGenerationTask] = useState<AiGenerationTask>("draft-content");
  const [generationInput, setGenerationInput] = useState("");
  const [generationOutput, setGenerationOutput] = useState<{ text: string; provider: string; model: string; usedFallback: boolean } | null>(null);
  const [generationStatus, setGenerationStatus] = useState<"idle" | "loading" | "error">("idle");
  const [generationError, setGenerationError] = useState("");
  const [generationNotice, setGenerationNotice] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const generationControllerRef = useRef<AbortController | null>(null);
  const names = { openai: "OpenAI", anthropic: "Anthropic" } as const;
  const routeReady = routing.ready && routing.fallbackReady && routing.crossCompanyFallback;

  function updateTask(id: keyof AiControlDraft["tasks"], patch: Partial<AiControlDraft["tasks"][typeof id]>) {
    setDraft((current) => ({ ...current, tasks: { ...current.tasks, [id]: { ...current.tasks[id], ...patch } } }));
    setNotice("");
  }

  function invalidateGeneration() {
    generationControllerRef.current?.abort();
    generationControllerRef.current = null;
    setGenerationStatus("idle");
    setGenerationError("");
    setGenerationNotice("");
    setGenerationOutput(null);
    setCopyStatus("idle");
  }

  async function generate() {
    generationControllerRef.current?.abort();
    const controller = new AbortController();
    generationControllerRef.current = controller;
    setGenerationStatus("loading");
    setGenerationError("");
    setGenerationNotice("");
    setGenerationOutput(null);
    setCopyStatus("idle");
    const client = new AiGenerationApiClient({ getCsrfToken: () => document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? null });
    try {
      const result = await client.generate({ locale, task: generationTask, input: generationInput, signal: controller.signal });
      if (controller.signal.aborted) return;
      setGenerationOutput({ text: result.text, provider: result.provider, model: result.model, usedFallback: result.usedFallback });
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) return;
      setGenerationError(error instanceof AiGenerationApiError && error.code === "AI_CSRF_TOKEN_UNAVAILABLE" ? t.csrfMissing : error instanceof AiGenerationApiError ? (t.generationErrors[error.code as keyof typeof t.generationErrors] ?? t.generationUnavailable) : t.generationUnavailable);
      setGenerationStatus("error");
    } finally {
      if (generationControllerRef.current === controller) {
        generationControllerRef.current = null;
        setGenerationStatus((current) => current === "loading" ? "idle" : current);
      }
    }
  }

  function cancelGeneration() {
    const controller = generationControllerRef.current;
    if (!controller) return;
    generationControllerRef.current = null;
    controller.abort();
    setGenerationStatus("idle");
    setGenerationError("");
    setGenerationOutput(null);
    setCopyStatus("idle");
    setGenerationNotice(t.generationCancelled);
  }

  async function copyOutput() {
    if (!generationOutput) return;
    setCopyStatus("idle");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable.");
      await navigator.clipboard.writeText(generationOutput.text);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  useEffect(() => () => {
    generationControllerRef.current?.abort();
    generationControllerRef.current = null;
  }, []);

  function validate() {
    try {
      validateAiControlDraft(draft, snapshot);
      setNotice(t.saved);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "unknown";
      setNotice(t.error + " " + (t.validationErrors[code as keyof typeof t.validationErrors] ?? t.validationErrors.unknown));
    }
  }

  return <main className="qam-ai-control" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-ai-header">
      <div><p>QAMARIYA / AI</p><h1>{t.title}</h1><span>{t.subtitle}</span></div>
      <span className={"qam-ai-readiness " + (routeReady ? "is-ready" : "is-blocked")}>{routeReady ? t.ready : t.notReady}</span>
    </header>
    <p className="qam-ai-preview" role="note"><strong>{t.previewBadge}</strong>{t.preview}</p>
    <section className="qam-ai-provider-grid" aria-label={t.providers}>
      {providers.map((provider) => <article className="qam-ai-provider" key={provider.id}>
        <div className="qam-ai-provider-heading"><div><span>{provider.company}</span><h2>{provider.label}</h2></div><span className={"qam-ai-state " + (provider.configured ? "is-ready" : "is-blocked")}>{provider.configured ? t.configured : t.missing}</span></div>
        <dl><div><dt>{t.key}</dt><dd>{provider.keyPresent ? t.present : t.absent}</dd></div><div><dt>{t.model}</dt><dd>{provider.model ?? "—"}</dd></div><div><dt>{t.modelStatus}</dt><dd>{provider.modelValid ? t.valid : t.invalid}</dd></div></dl>
      </article>)}
    </section>
    <section className="qam-ai-routing">
      <div className="qam-ai-section-title"><span>01</span><h2>{t.providers}</h2></div>
      <div className="qam-ai-route-grid">
        <label><span>{t.primary}</span><select value={draft.primary} onChange={(event) => { setDraft((current) => ({ ...current, primary: event.target.value as AiControlDraft["primary"] })); setNotice(""); }}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></label>
        <label><span>{t.fallback}</span><select value={draft.fallback} onChange={(event) => { setDraft((current) => ({ ...current, fallback: event.target.value as AiControlDraft["fallback"] })); setNotice(""); }}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></label>
      </div>
      <div className="qam-ai-route-summary"><span>{names[draft.primary]}</span><b>→</b><span>{names[draft.fallback]}</span><small>{providers.find((provider) => provider.id === draft.primary)?.configured && providers.find((provider) => provider.id === draft.fallback)?.configured && routing.crossCompanyFallback ? t.crossCompany : t.notReady}</small></div>
    </section>
    <section className="qam-ai-tasks">
      <div className="qam-ai-section-title"><span>02</span><h2>{t.tasks}</h2></div>
      <div className="qam-ai-task-grid">
        {(Object.keys(draft.tasks) as (keyof AiControlDraft["tasks"])[]).map((id) => <article className="qam-ai-task" key={id}>
          <div className="qam-ai-task-heading"><h3>{t.taskNames[id]}</h3><label className="qam-ai-toggle"><input type="checkbox" checked={draft.tasks[id].enabled} onChange={(event) => updateTask(id, { enabled: event.target.checked })}/><span>{draft.tasks[id].enabled ? t.enabled : t.disabled}</span></label></div>
          <label className="qam-ai-limit"><span>{t.limit}</span><input type="number" min={64} max={8192} step={64} value={draft.tasks[id].maxOutputTokens} onChange={(event) => updateTask(id, { maxOutputTokens: Number(event.target.value) })}/></label>
        </article>)}
      </div>
    </section>
    <section className="qam-ai-generation" aria-labelledby="qam-ai-generation-title" aria-busy={generationStatus === "loading"}>
      <div className="qam-ai-section-title"><span>03</span><h2 id="qam-ai-generation-title">{t.generateTitle}</h2></div>
      <p>{t.generateHelp}</p><p className="qam-ai-generation-policy">{t.generationServerPolicy}</p>
      <div className="qam-ai-generation-controls">
        <label><span>{t.chooseTask}</span><select value={generationTask} onChange={(event) => { invalidateGeneration(); setGenerationTask(event.target.value as AiGenerationTask); }}><option value="draft-content">{t.taskNames["draft-content"]}</option><option value="translate">{t.taskNames.translate}</option><option value="summarize">{t.taskNames.summarize}</option><option value="seo-metadata">{t.taskNames["seo-metadata"]}</option></select></label>
        <label className="qam-ai-generation-source"><span>{t.source}</span><textarea value={generationInput} maxLength={30000} rows={5} onChange={(event) => { invalidateGeneration(); setGenerationInput(event.target.value); }} /><small className="qam-ai-input-count">{generationInput.length.toLocaleString(locale)} / 30,000 · {t.inputLimit}</small></label>
      </div>
      <div className="qam-ai-generation-actions">
        <button className="qam-ai-generate-button" type="button" onClick={generate} disabled={generationStatus === "loading" || !generationInput.trim()}>{generationStatus === "loading" ? t.generating : t.generate}</button>
        {generationStatus === "loading" && <button className="qam-ai-cancel-button" type="button" onClick={cancelGeneration}>{t.cancelGeneration}</button>}
      </div>
      {generationNotice && <p className="qam-ai-generation-feedback" role="status">{generationNotice}</p>}
      {generationError && <p className="qam-ai-generation-error" role="alert">{generationError}</p>}
      {generationOutput && <article className="qam-ai-generation-result"><header><div><strong>{t.output}</strong><span>{t.providerInfo}: {generationOutput.provider} / {generationOutput.model}</span>{generationOutput.usedFallback && <span className="qam-ai-fallback-used">{t.fallbackUsed}</span>}</div><button className="qam-ai-copy-button" type="button" onClick={() => void copyOutput()}>{t.copyOutput}</button></header>{copyStatus !== "idle" && <p className={"qam-ai-copy-status is-" + copyStatus} role={copyStatus === "error" ? "alert" : "status"}>{copyStatus === "copied" ? t.copiedOutput : t.copyFailed}</p>}<pre>{generationOutput.text}</pre></article>}
    </section>
    <footer className="qam-ai-footer"><p>{t.safety}</p><button type="button" onClick={validate}>{t.save}</button></footer>
    {notice && <p className="qam-ai-notice" role="status">{notice}</p>}
  </main>;
}
