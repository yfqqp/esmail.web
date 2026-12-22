"use client";

import { useMemo, useState } from "react";
import type { AiProviderStatus } from "./provider-registry.mjs";
import { createAiControlDraft, validateAiControlDraft } from "./control-center-model.mjs";
import type { AiControlDraft, AiControlSnapshot } from "./control-center-model.mjs";

type Locale = "ar" | "en" | "ru";
const messages = {
  ar: {
    title: "مركز تحكم الذكاء الاصطناعي", subtitle: "إدارة مزودي النماذج وسياسات المهام", preview: "معاينة محلية — لا يتم حفظ الإعدادات أو إرسال طلبات إلى مزودي AI",
    providers: "المزودون", primary: "المزود الأساسي", fallback: "المزود الاحتياطي", tasks: "سياسات المهام",
    enabled: "مفعّل", disabled: "متوقف", configured: "مهيأ على الخادم", missing: "يحتاج إعداد مفتاح ونموذج على الخادم",
    key: "المفتاح", model: "النموذج", present: "موجود — مخفي", absent: "غير مضبوط", valid: "صالح", invalid: "غير صالح",
    limit: "حد الإخراج", save: "التحقق من الإعدادات", ready: "المسار جاهز حسب إعدادات الخادم", notReady: "لا يوجد مسار AI مكتمل على الخادم",
    saved: "الإعدادات صحيحة، لكن لم تُحفظ. يلزم ربط مخزن الإعدادات والمصادقة أولاً.",
    safety: "المفاتيح لا تُعرض في المتصفح. لا توجد مفاتيح أو نماذج افتراضية مخترعة.",
    taskNames: { "draft-content": "كتابة المحتوى", translate: "الترجمة", summarize: "التلخيص", "seo-metadata": "بيانات SEO" },
    error: "الإعدادات غير صالحة:"
  },
  en: {
    title: "AI Control Center", subtitle: "Provider routing and task policies", preview: "Local preview — settings are not persisted and no provider requests are sent",
    providers: "Providers", primary: "Primary provider", fallback: "Fallback provider", tasks: "Task policies",
    enabled: "Enabled", disabled: "Disabled", configured: "Configured on server", missing: "Server key and model required",
    key: "API key", model: "Model", present: "Present — hidden", absent: "Not configured", valid: "Valid", invalid: "Invalid",
    limit: "Output limit", save: "Validate settings", ready: "Server routing is configured", notReady: "No complete AI route is configured on the server",
    saved: "Settings are valid, but not saved. A persistent settings store and authentication are still required.",
    safety: "API keys never enter the browser. No provider keys or model IDs are invented.",
    taskNames: { "draft-content": "Content drafting", translate: "Translation", summarize: "Summarization", "seo-metadata": "SEO metadata" },
    error: "Invalid settings:"
  },
  ru: {
    title: "Центр управления ИИ", subtitle: "Маршрутизация провайдеров и политики задач", preview: "Локальный просмотр — настройки не сохраняются, запросы к провайдерам не отправляются",
    providers: "Провайдеры", primary: "Основной провайдер", fallback: "Резервный провайдер", tasks: "Политики задач",
    enabled: "Включено", disabled: "Выключено", configured: "Настроено на сервере", missing: "Требуется ключ и модель на сервере",
    key: "API-ключ", model: "Модель", present: "Есть — скрыт", absent: "Не настроен", valid: "Корректна", invalid: "Некорректна",
    limit: "Лимит вывода", save: "Проверить настройки", ready: "Маршрут настроен на сервере", notReady: "Полный маршрут ИИ не настроен",
    saved: "Настройки корректны, но не сохранены. Сначала нужны хранилище настроек и авторизация.",
    safety: "API-ключи не передаются в браузер. Ключи и модели не выдумываются.",
    taskNames: { "draft-content": "Создание контента", translate: "Перевод", summarize: "Сводка", "seo-metadata": "SEO-метаданные" },
    error: "Некорректные настройки:"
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
  const names = { openai: "OpenAI", anthropic: "Anthropic" } as const;

  function updateTask(id: keyof AiControlDraft["tasks"], patch: Partial<AiControlDraft["tasks"][typeof id]>) {
    setDraft((current) => ({ ...current, tasks: { ...current.tasks, [id]: { ...current.tasks[id], ...patch } } }));
    setNotice("");
  }

  function validate() {
    try {
      validateAiControlDraft(draft, snapshot);
      setNotice(t.saved);
    } catch (error) {
      setNotice(t.error + " " + (error instanceof Error ? error.message : "unknown"));
    }
  }

  return <main className="qam-ai-control" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-ai-header">
      <div><p>QAMARIYA / AI</p><h1>{t.title}</h1><span>{t.subtitle}</span></div>
      <span className={"qam-ai-readiness " + (routing.ready ? "is-ready" : "is-blocked")}>{routing.ready ? t.ready : t.notReady}</span>
    </header>
    <p className="qam-ai-preview" role="note"><strong>PREVIEW</strong>{t.preview}</p>
    <section className="qam-ai-provider-grid" aria-label={t.providers}>
      {providers.map((provider) => <article className="qam-ai-provider" key={provider.id}>
        <div className="qam-ai-provider-heading"><div><span>{provider.company}</span><h2>{provider.label}</h2></div><span className={"qam-ai-state " + (provider.configured ? "is-ready" : "is-blocked")}>{provider.configured ? t.configured : t.missing}</span></div>
        <dl><div><dt>{t.key}</dt><dd>{provider.keyPresent ? t.present : t.absent}</dd></div><div><dt>{t.model}</dt><dd>{provider.model ?? "—"}</dd></div><div><dt>{t.model}</dt><dd>{provider.modelValid ? t.valid : t.invalid}</dd></div></dl>
      </article>)}
    </section>
    <section className="qam-ai-routing">
      <div className="qam-ai-section-title"><span>01</span><h2>{t.providers}</h2></div>
      <div className="qam-ai-route-grid">
        <label><span>{t.primary}</span><select value={draft.primary} onChange={(event) => { setDraft((current) => ({ ...current, primary: event.target.value as AiControlDraft["primary"] })); setNotice(""); }}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></label>
        <label><span>{t.fallback}</span><select value={draft.fallback} onChange={(event) => { setDraft((current) => ({ ...current, fallback: event.target.value as AiControlDraft["fallback"] })); setNotice(""); }}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></label>
      </div>
      <div className="qam-ai-route-summary"><span>{names[draft.primary]}</span><b>→</b><span>{names[draft.fallback]}</span><small>{providers.find((provider) => provider.id === draft.primary)?.configured && providers.find((provider) => provider.id === draft.fallback)?.configured ? "Cross-company fallback" : t.notReady}</small></div>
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
    <footer className="qam-ai-footer"><p>{t.safety}</p><button type="button" onClick={validate}>{t.save}</button></footer>
    {notice && <p className="qam-ai-notice" role="status">{notice}</p>}
  </main>;
}
