"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AdminCmsWorkspace } from "../../../lib/cms/admin-cms-workspace";

type Locale = "ar" | "en" | "ru";
const messages = {
  ar: {
    title: "دخول الإدارة", intro: "أرسل رمز تحقق لمرة واحدة إلى بريد المالك المسجل.",
    send: "إرسال رمز التحقق", code: "رمز التحقق المكوّن من 6 أرقام", verify: "تأكيد الدخول",
    resend: "إرسال رمز جديد", logout: "تسجيل الخروج", loading: "جارٍ التحقق…",
    sent: "إذا كان البريد مضبوطًا، سيصلك رمز التحقق خلال لحظات.",
    success: "تم التحقق من هويتك بنجاح.", panel: "تم تأمين جلسة المالك.",
    pending: "خدمات إدارة المحتوى لم تُفعّل بعد؛ لن نعرض لوحة وهمية أو نسمح بتعديل غير متصل بالخادم.",
    expired: "انتهت صلاحية الرمز. اطلب رمزًا جديدًا.", invalid: "الرمز غير صحيح أو انتهت صلاحيته.",
    limit: "تجاوزت عدد المحاولات أو طلبات الإرسال. انتظر ثم حاول مجددًا.",
    error: "تعذّر إكمال العملية. تحقق من إعدادات البريد والاتصال وحاول لاحقًا."
  },
  en: {
    title: "Admin sign in", intro: "Send a one-time verification code to the owner's registered email.",
    send: "Send verification code", code: "Six-digit verification code", verify: "Verify and sign in",
    resend: "Send a new code", logout: "Sign out", loading: "Verifying…",
    sent: "If email delivery is configured, a verification code will arrive shortly.",
    success: "Your identity has been verified.", panel: "Your owner session is secured.",
    pending: "Content management services are not enabled yet. No fake dashboard or disconnected editing is exposed.",
    expired: "The code expired. Request a new one.", invalid: "The code is incorrect or expired.",
    limit: "Too many attempts or requests. Wait before trying again.",
    error: "The operation failed. Check email and connection settings, then try again."
  },
  ru: {
    title: "Вход администратора", intro: "Отправить одноразовый код на зарегистрированную почту владельца.",
    send: "Отправить код", code: "Шестизначный код подтверждения", verify: "Подтвердить вход",
    resend: "Отправить новый код", logout: "Выйти", loading: "Проверка…",
    sent: "Если почта настроена, код скоро поступит.", success: "Личность подтверждена.",
    panel: "Сессия владельца защищена.",
    pending: "Службы управления контентом ещё не включены. Мы не показываем фиктивную панель.",
    expired: "Срок действия кода истёк. Запросите новый.", invalid: "Неверный или просроченный код.",
    limit: "Слишком много попыток или запросов. Подождите и повторите.",
    error: "Не удалось выполнить операцию. Проверьте почту и подключение."
  }
} as const;

export default function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const [locale, setLocale] = useState<Locale>("ar");
  const [authenticated, setAuthenticated] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"request" | "verify" | "ready">("request");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const t = messages[locale];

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
        setAuthenticated(true);
        const sessionResponse = await fetch("/api/admin/auth", { cache: "no-store" });
        const sessionData = await sessionResponse.json();
        setCsrfToken(typeof sessionData.csrfToken === "string" ? sessionData.csrfToken : "");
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

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/admin/auth", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", body: JSON.stringify({ action: "logout" })
      });
    } finally {
      setAuthenticated(false);
      setCsrfToken("");
      setStage("request");
      setBusy(false);
      setNotice("");
    }
  }

  if (authenticated && csrfToken) return <main className="qam-admin-shell" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}><section className="qam-admin-card" style={{ width: "min(100%, 1120px)", maxWidth: "1120px" }}><a className="qam-admin-back" href={`/${locale}`}>QAMARIYA <span>↗</span></a><p className="qam-admin-eyebrow">PRIVATE WORKSPACE · OWNER ACCESS</p><AdminCmsWorkspace locale={locale} csrfToken={csrfToken} /><button type="button" onClick={logout} disabled={busy}>{t.logout}</button></section></main>;

  return <main className="qam-admin-shell" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
    <section className="qam-admin-card" aria-labelledby="admin-title">
      <a className="qam-admin-back" href={`/${locale}`}>QAMARIYA <span>↗</span></a>
      <p className="qam-admin-eyebrow">PRIVATE WORKSPACE · OWNER ACCESS</p>
      <h1 id="admin-title">{t.title}</h1>
      <p className="qam-admin-intro">{t.intro}</p>
      {authenticated ? <div className="qam-admin-state" role="status">
        <span className="qam-admin-state-dot" />
        <strong>{t.panel}</strong>
        <p>{t.pending}</p>
        <button type="button" onClick={logout} disabled={busy}>{t.logout}</button>
      </div> : <form onSubmit={submit} className="qam-admin-form">
        {stage === "verify" ? <label>{t.code}
          <input value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus />
        </label> : null}
        <button type="submit" disabled={busy || (stage === "verify" && code.length !== 6)}>
          {busy ? t.loading : stage === "request" ? t.send : t.verify}
        </button>
        {stage === "verify" ? <button className="qam-admin-secondary" type="button" onClick={() => { setStage("request"); setCode(""); setNotice(""); }} disabled={busy}>{t.resend}</button> : null}
      </form>}
      {notice ? <p className="qam-admin-notice" role="status" aria-live="polite">{notice}</p> : null}
      <p className="qam-admin-footnote">OTP · 5 MINUTES · ONE-TIME USE · SECURE SESSION</p>
    </section>
    <style jsx>{`
      .qam-admin-shell{min-height:100svh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 18% 12%,rgba(91,141,134,.13),transparent 42%),#f5f5f7;color:#1d1d1f;font-family:var(--font-body,system-ui,sans-serif)}
      .qam-admin-card{width:min(100%,520px);padding:clamp(28px,6vw,52px);border:1px solid rgba(29,29,31,.1);border-radius:30px;background:rgba(255,255,255,.88);box-shadow:0 24px 80px rgba(20,30,45,.1);backdrop-filter:blur(20px)}
      .qam-admin-back{display:inline-flex;gap:8px;align-items:center;color:#243b5a;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:.13em}
      .qam-admin-eyebrow{margin:38px 0 12px;color:#6e6e73;font-size:10px;letter-spacing:.14em}
      h1{margin:0;font-size:clamp(32px,7vw,46px);letter-spacing:-.045em;line-height:1.12}
      .qam-admin-intro{margin:14px 0 30px;color:#6e6e73;line-height:1.8}
      .qam-admin-form{display:grid;gap:14px}
      .qam-admin-form label{display:grid;gap:9px;font-size:13px;font-weight:600}
      .qam-admin-form input{width:100%;height:54px;padding:0 16px;border:1px solid rgba(29,29,31,.16);border-radius:14px;background:#fff;color:#1d1d1f;font-size:22px;letter-spacing:.3em}
      .qam-admin-form input:focus{outline:3px solid rgba(36,59,90,.16);border-color:#243b5a}
      .qam-admin-form button,.qam-admin-state button{min-height:50px;border:1px solid #243b5a;border-radius:999px;background:#243b5a;color:#fff;font-weight:650;cursor:pointer}
      .qam-admin-form button:disabled,.qam-admin-state button:disabled{opacity:.55;cursor:wait}
      .qam-admin-form .qam-admin-secondary{background:transparent;color:#243b5a}
      .qam-admin-notice{margin:18px 0 0;padding:12px 14px;border-radius:13px;background:rgba(66,109,102,.09);color:#345b55;font-size:13px;line-height:1.7}
      .qam-admin-state{display:grid;gap:12px;padding:18px;border-radius:18px;background:rgba(66,109,102,.08)}
      .qam-admin-state-dot{width:9px;height:9px;border-radius:50%;background:#426d66}
      .qam-admin-state p{margin:0;color:#626269;font-size:13px;line-height:1.8}
      .qam-admin-footnote{margin:30px 0 0;color:#8a8a90;font-size:9px;letter-spacing:.12em;text-align:center}
      @media(max-width:480px){.qam-admin-card{border-radius:24px;padding:28px 22px}}
    `}</style>
  </main>;
}
