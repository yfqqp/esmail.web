"use client";

import { useCallback, useEffect, useState } from "react";

type Provider = { id: string; company: string; label: string; model: string | null; configured: boolean; keyPresent: boolean; modelValid: boolean };
type Status = { open: boolean; state: "open" | "closed"; providers: Provider[]; routing: { primary: string | null; fallback: string | null; ready: boolean; fallbackReady: boolean; crossCompanyFallback: boolean } };

const copy = {
  ar: { title: "مركز الذكاء الاصطناعي", intro: "حالة المساعد ومزودي النماذج ومسار التشغيل.", stateOpen: "المساعد جاهز", stateClosed: "المساعد مغلق", refresh: "تحديث الحالة", providers: "المزودون", configured: "مهيأ", missing: "غير مهيأ", model: "النموذج", key: "المفتاح", hidden: "موجود — مخفي", absent: "غير مضبوط", route: "مسار التشغيل", primary: "أساسي", fallback: "احتياطي", routeReady: "المساران جاهزان", routeClosed: "المسار غير مكتمل", security: "مفاتيح API لا تظهر في لوحة الإدارة ولا تُرسل للمتصفح. الإعداد الحالي يأتي من إعدادات الخادم.", limitation: "التحكم الدائم في المفاتيح والنماذج وسياسات المهام يحتاج مخزن إعدادات آمن وصلاحية خادم. هذه الشاشة تعرض الحالة الحقيقية ولا تحفظ تغييرات شكلية.", openPage: "فتح صفحة الذكاء الاصطناعي", error: "تعذر قراءة حالة الخدمة." },
  en: { title: "AI control room", intro: "Assistant availability, model providers and runtime routing.", stateOpen: "Assistant ready", stateClosed: "Assistant is closed", refresh: "Refresh status", providers: "Providers", configured: "Configured", missing: "Not configured", model: "Model", key: "Key", hidden: "Present — hidden", absent: "Not configured", route: "Runtime route", primary: "Primary", fallback: "Fallback", routeReady: "Both routes ready", routeClosed: "Route incomplete", security: "API keys are never displayed or sent to the browser. Current credentials come from server configuration.", limitation: "Persistent editing of credentials, models and task policies requires a secure settings store and server-side authorization. This screen reports real status rather than pretending local edits were saved.", openPage: "Open AI page", error: "Could not read service status." },
  ru: { title: "Центр управления ИИ", intro: "Доступность помощника, провайдеры моделей и маршрутизация.", stateOpen: "Помощник готов", stateClosed: "Помощник выключен", refresh: "Обновить статус", providers: "Провайдеры", configured: "Настроен", missing: "Не настроен", model: "Модель", key: "Ключ", hidden: "Есть — скрыт", absent: "Не настроен", route: "Маршрут", primary: "Основной", fallback: "Резервный", routeReady: "Оба маршрута готовы", routeClosed: "Маршрут не настроен", security: "API-ключи не отображаются и не передаются в браузер. Учётные данные задаются на сервере.", limitation: "Для постоянного изменения ключей, моделей и политик задач требуется защищённое хранилище и серверная авторизация. Экран показывает фактическое состояние и не имитирует сохранение.", openPage: "Открыть страницу ИИ", error: "Не удалось получить состояние сервиса." }
} as const;

export function AdminAiWorkspace({ locale }: { locale: "ar" | "en" | "ru" }) {
  const t = copy[locale];
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/ai/status", { cache: "no-store" });
      if (!response.ok) throw new Error(t.error);
      setStatus(await response.json() as Status);
    } catch { setError(t.error); }
    finally { setLoading(false); }
  }, [t.error]);
  useEffect(() => { void load(); }, [load]);
  return <section className="qam-admin-ai" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-admin-ai-heading"><div><p>QAMARIYA / AI</p><h2>{t.title}</h2><span>{t.intro}</span></div><button type="button" onClick={() => void load()} disabled={loading}>{loading ? "…" : t.refresh}</button></header>
    {error && <p role="alert" className="qam-admin-ai-error">{error}</p>}
    <div className={"qam-admin-ai-state " + (status?.open ? "is-open" : "is-closed")}><span className="qam-admin-ai-indicator" /><div><strong>{status ? status.open ? t.stateOpen : t.stateClosed : "…"}</strong><small>{status?.open ? t.routeReady : t.routeClosed}</small></div></div>
    <div className="qam-admin-ai-section-title"><span>01</span><h3>{t.providers}</h3></div>
    <div className="qam-admin-ai-grid">{status?.providers.map(provider => <article key={provider.id}><header><div><small>{provider.company}</small><h3>{provider.label}</h3></div><span className={provider.configured ? "is-ready" : "is-missing"}>{provider.configured ? t.configured : t.missing}</span></header><dl><div><dt>{t.model}</dt><dd>{provider.model ?? "—"}</dd></div><div><dt>{t.key}</dt><dd>{provider.keyPresent ? t.hidden : t.absent}</dd></div></dl></article>)}</div>
    <div className="qam-admin-ai-section-title"><span>02</span><h3>{t.route}</h3></div>
    <div className="qam-admin-ai-route"><div><small>{t.primary}</small><strong>{status?.routing.primary ?? "—"}</strong></div><b>→</b><div><small>{t.fallback}</small><strong>{status?.routing.fallback ?? "—"}</strong></div></div>
    <aside className="qam-admin-ai-security"><strong>{t.security}</strong><p>{t.limitation}</p></aside>
    <a className="qam-admin-ai-link" href={"/" + locale + "/ai"}>{t.openPage} ↗</a>
    <style jsx>{`
      .qam-admin-ai{--ink:#0e1117;--blue:#002d62;--green:#08735b;display:grid;gap:22px;color:var(--ink)}
      .qam-admin-ai-heading{display:flex;align-items:center;justify-content:space-between;gap:20px}.qam-admin-ai-heading p{margin:0 0 7px;color:#097969;font-size:10px;letter-spacing:.18em}.qam-admin-ai-heading h2{margin:0;font:600 clamp(28px,3vw,42px)/1.2 var(--font-display,Georgia,serif)}.qam-admin-ai-heading span{display:block;margin-top:8px;color:#0e111780;font-size:13px}.qam-admin-ai-heading button{min-height:42px;padding:0 16px;border:1px solid #002d6230;border-radius:999px;background:white;color:var(--blue);cursor:pointer}
      .qam-admin-ai-state{display:flex;align-items:center;gap:14px;padding:20px;border:1px solid #b0002035;border-radius:16px;background:#b0002008;color:#8d3040}.qam-admin-ai-state.is-open{border-color:#08735b40;background:#08735b09;color:var(--green)}.qam-admin-ai-indicator{width:12px;height:12px;border-radius:50%;background:#a33;box-shadow:0 0 0 5px #b0002010}.is-open .qam-admin-ai-indicator{background:#08735b;box-shadow:0 0 0 5px #08735b12}.qam-admin-ai-state div{display:grid;gap:5px}.qam-admin-ai-state strong{font-size:15px}.qam-admin-ai-state small{font-size:11px;opacity:.75}
      .qam-admin-ai-section-title{display:flex;align-items:center;gap:12px;margin-top:8px}.qam-admin-ai-section-title span{color:#b00020;font-size:11px}.qam-admin-ai-section-title h3{margin:0;font:600 22px var(--font-display,Georgia,serif)}
      .qam-admin-ai-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.qam-admin-ai-grid article{padding:20px;border:1px solid #0e11171b;border-radius:16px;background:#ffffffa8}.qam-admin-ai-grid article header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.qam-admin-ai-grid small{color:#097969;font-size:10px}.qam-admin-ai-grid h3{margin:4px 0;font-size:18px}.qam-admin-ai-grid article header>span{font-size:10px;color:#a33}.qam-admin-ai-grid article header>span.is-ready{color:#08735b}.qam-admin-ai-grid dl{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:18px 0 0}.qam-admin-ai-grid dl div{display:grid;gap:5px}.qam-admin-ai-grid dt,.qam-admin-ai-route small{color:#0e11177a;font-size:10px}.qam-admin-ai-grid dd{margin:0;font-size:12px}
      .qam-admin-ai-route{display:flex;align-items:center;gap:20px;padding:18px 20px;border:1px solid #0e11171b;border-radius:15px;background:#ffffffa8}.qam-admin-ai-route div{display:grid;gap:7px}.qam-admin-ai-route strong{text-transform:capitalize;font-size:14px}.qam-admin-ai-route>b{color:#b00020}
      .qam-admin-ai-security{padding:17px 19px;border-inline-start:3px solid #ffbf00;border-radius:0 12px 12px 0;background:#ffbf0010}.qam-admin-ai-security strong{font-size:13px}.qam-admin-ai-security p{margin:8px 0 0;color:#0e1117a6;font-size:12px;line-height:1.9}.qam-admin-ai-link{justify-self:start;color:var(--blue);font-size:12px;text-decoration:underline;text-underline-offset:4px}.qam-admin-ai-error{padding:12px;background:#b0002010;color:#8d3040}
      @media(max-width:650px){.qam-admin-ai-grid{grid-template-columns:1fr}.qam-admin-ai-heading{align-items:flex-start;flex-direction:column}}
    `}</style>
  </section>;
}
