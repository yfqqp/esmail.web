"use client";

import { useEffect, useState } from "react";

type Provider = { id: string; company: string; label: string; model: string | null; configured: boolean; keyPresent: boolean; modelValid: boolean };
type Status = { open: boolean; state: "open" | "closed"; providers: Provider[]; routing: { primary: string | null; fallback: string | null; ready: boolean; fallbackReady: boolean; crossCompanyFallback: boolean } };

const labels = {
  ar: { title: "الذكاء الاصطناعي", subtitle: "مركز قمرية للمساعدة الذكية", open: "الخدمة مفعّلة", closed: "الخدمة مغلقة", checking: "جارٍ التحقق من حالة الخدمة…", unavailable: "تعذّر التحقق من الحالة", providers: "مزودو الخدمة", configured: "مهيأ", missing: "غير مهيأ", model: "النموذج", key: "مفتاح API", present: "موجود — مخفي", absent: "غير مضبوط", note: "لن نعرض المساعد على أنه يعمل ما لم يكن المسار الأساسي والاحتياطي مهيأين فعلياً. مفاتيح API لا تظهر في هذه الصفحة.", admin: "العودة إلى لوحة الإدارة", explanation: "مركز التحكم الحالي يعرض حالة إعدادات الخادم. تعديل مفاتيح المزودين يحتاج إعداداً آمناً على الخادم ولا يتم من المتصفح." },
  en: { title: "Artificial intelligence", subtitle: "QAMARIYA intelligent assistance", open: "Service is enabled", closed: "Service is closed", checking: "Checking service status…", unavailable: "Status could not be checked", providers: "Providers", configured: "Configured", missing: "Not configured", model: "Model", key: "API key", present: "Present — hidden", absent: "Not configured", note: "The assistant will not be presented as active unless both primary and fallback routes are configured. API keys are never shown here.", admin: "Back to admin", explanation: "This control view reports server configuration. Provider credentials require secure server-side configuration and are never edited in the browser." },
  ru: { title: "Искусственный интеллект", subtitle: "Интеллектуальные функции QAMARIYA", open: "Сервис включён", closed: "Сервис закрыт", checking: "Проверка состояния…", unavailable: "Не удалось проверить состояние", providers: "Провайдеры", configured: "Настроен", missing: "Не настроен", model: "Модель", key: "API-ключ", present: "Есть — скрыт", absent: "Не настроен", note: "Ассистент не будет отображаться как активный, пока не настроены основной и резервный маршруты. API-ключи здесь не показываются.", admin: "Назад в панель", explanation: "Этот экран показывает конфигурацию сервера. Данные провайдеров настраиваются безопасно на сервере, а не в браузере." }
} as const;

export function AiStatusEntry({ locale }: { locale: "ar" | "en" | "ru" }) {
  const t = labels[locale];
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/ai/public-status", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error("AI_STATUS_UNAVAILABLE");
      const data = await response.json() as Status;
      if (active) setStatus(data);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  const stateLabel = failed ? t.unavailable : !status ? t.checking : status.open ? t.open : t.closed;
  return <main className="qam-ai-entry" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-ai-entry-head"><a href={"/" + locale} className="qam-ai-entry-brand">◐ <span>QAMARIYA</span></a><span className={"qam-ai-entry-state " + (status?.open ? "is-open" : "is-closed")}><i />{stateLabel}</span></header>
    <section className="qam-ai-entry-hero"><p className="qam-ai-entry-kicker">Q / INTELLIGENCE</p><div className="qam-ai-entry-orbit" aria-hidden="true"><span>✳</span><i /><b /></div><h1>{t.title}</h1><p>{t.subtitle}</p><div className={"qam-ai-entry-banner " + (status?.open ? "is-open" : "is-closed")}><span className="qam-ai-entry-dot" /><strong>{stateLabel}</strong></div><p className="qam-ai-entry-note">{t.note}</p></section>
    <section className="qam-ai-entry-providers"><div className="qam-ai-entry-section-title"><span>01</span><h2>{t.providers}</h2></div>
      {status ? <div className="qam-ai-entry-grid">{status.providers.map(provider => <article key={provider.id}><header><div><small>{provider.company}</small><h3>{provider.label}</h3></div><span className={provider.configured ? "is-ready" : "is-blocked"}>{provider.configured ? t.configured : t.missing}</span></header><dl><div><dt>{t.model}</dt><dd>{provider.model ?? "—"}</dd></div><div><dt>{t.key}</dt><dd>{provider.keyPresent ? t.present : t.absent}</dd></div></dl></article>)}</div> : <p>{stateLabel}</p>}
    </section>
    <footer className="qam-ai-entry-foot"><p>{t.explanation}</p><a href={"/" + locale + "/admin"}>{t.admin} ↗</a></footer>
    <style jsx>{`
      .qam-ai-entry{--ink:#0e1117;--blue:#002d62;--ground:#f7f4ec;min-height:100svh;padding:0 clamp(20px,6vw,88px) 42px;background:radial-gradient(ellipse at 50% 18%,#00a36c13,transparent 34rem),var(--ground);color:var(--ink);font-family:var(--font-body,system-ui,sans-serif)}
      .qam-ai-entry-head{min-height:82px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #0e11171b}.qam-ai-entry-brand{display:flex;align-items:center;gap:12px;color:var(--blue);font-weight:800;letter-spacing:.14em}.qam-ai-entry-brand:first-letter{font-size:28px}.qam-ai-entry-state{display:flex;align-items:center;gap:9px;font-size:12px}.qam-ai-entry-state i,.qam-ai-entry-dot{width:8px;height:8px;border-radius:50%;background:#a33}.qam-ai-entry-state.is-open i,.is-open .qam-ai-entry-dot{background:#087d62}
      .qam-ai-entry-hero{max-width:780px;margin:76px auto 62px;text-align:center}.qam-ai-entry-kicker{color:#097969;font-size:11px;letter-spacing:.2em}.qam-ai-entry-orbit{position:relative;width:142px;height:142px;margin:26px auto 22px;display:grid;place-items:center;border:1px solid #002d6245;border-radius:50%}.qam-ai-entry-orbit:before,.qam-ai-entry-orbit:after{content:"";position:absolute;inset:12px;border:1px solid #b0002035;border-radius:50%}.qam-ai-entry-orbit:after{inset:27px;border-color:#09796955}.qam-ai-entry-orbit span{font-size:50px;color:#002d62}.qam-ai-entry-orbit i{position:absolute;width:9px;height:9px;top:14px;right:24px;border-radius:50%;background:#ffbf00}.qam-ai-entry-orbit b{position:absolute;width:6px;height:6px;bottom:25px;left:17px;border-radius:50%;background:#b00020}
      .qam-ai-entry-hero h1{margin:0;font:600 clamp(38px,6vw,66px)/1.2 var(--font-display,Georgia,serif)}.qam-ai-entry-hero>p:not(.qam-ai-entry-kicker){color:#0e1117a6;line-height:1.9}.qam-ai-entry-banner{width:max-content;max-width:100%;margin:24px auto 14px;padding:12px 20px;display:flex;align-items:center;gap:11px;border:1px solid #b0002035;border-radius:999px;background:#b000200b;color:#8c2636;font-size:13px}.qam-ai-entry-banner.is-open{border-color:#09796940;background:#0979690c;color:#08634f}.qam-ai-entry-banner.is-open .qam-ai-entry-dot{background:#087d62}.qam-ai-entry-note{max-width:600px;margin:0 auto;font-size:12px}
      .qam-ai-entry-providers{max-width:1100px;margin:auto}.qam-ai-entry-section-title{display:flex;align-items:center;gap:14px;margin-bottom:18px}.qam-ai-entry-section-title>span{color:#b00020;font-size:11px}.qam-ai-entry-section-title h2{margin:0;font:600 24px var(--font-display)}.qam-ai-entry-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.qam-ai-entry-grid article{padding:22px;border:1px solid #0e11171b;border-radius:18px;background:#ffffffa8}.qam-ai-entry-grid article header{display:flex;justify-content:space-between;gap:12px}.qam-ai-entry-grid small{color:#097969;font-size:10px}.qam-ai-entry-grid h3{margin:5px 0;font-size:18px}.qam-ai-entry-grid article header>span{font-size:11px;color:#8c2636}.qam-ai-entry-grid article header>span.is-ready{color:#08634f}.qam-ai-entry-grid dl{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0 0}.qam-ai-entry-grid dl div{display:grid;gap:6px}.qam-ai-entry-grid dt{color:#0e11177a;font-size:10px}.qam-ai-entry-grid dd{margin:0;font-size:12px}.qam-ai-entry-foot{max-width:1100px;margin:35px auto 0;padding-top:20px;border-top:1px solid #0e11171b;display:flex;align-items:center;justify-content:space-between;gap:20px}.qam-ai-entry-foot p{max-width:650px;color:#0e111780;font-size:12px;line-height:1.8}.qam-ai-entry-foot a{color:var(--blue);font-size:12px;white-space:nowrap}
      @media(max-width:680px){.qam-ai-entry-grid{grid-template-columns:1fr}.qam-ai-entry-hero{margin:48px auto}.qam-ai-entry-foot{align-items:flex-start;flex-direction:column}}
    `}</style>
  </main>;
}
