"use client";

import { useState } from "react";

type Locale = "ar" | "en" | "ru";

const copy = {
  ar: { title: "حماية حساب المالك", intro: "فعّل تطبيق مصادقة لفتح النشر والأرشفة. احتفظ برموز الاسترداد في مكان آمن.", start: "إعداد تطبيق المصادقة", secret: "المفتاح اليدوي لتطبيق المصادقة", code: "رمز التطبيق المكوّن من 6 أرقام", confirm: "تأكيد التفعيل", verify: "تحقق وافتح الإجراءات الحساسة", ready: "التحقق الثنائي مفعّل لهذه الجلسة.", recovery: "رموز الاسترداد — احفظها الآن، لن نعرضها مرة أخرى:", recoveryNote: "كل رمز يُستخدم مرة واحدة فقط.", error: "تعذر إكمال إعداد التحقق. تحقق من الرمز وحاول مجددًا.", link: "فتح رابط تطبيق المصادقة" },
  en: { title: "Owner account security", intro: "Enable an authenticator app to unlock publishing and archiving. Keep recovery codes somewhere safe.", start: "Set up authenticator app", secret: "Manual setup key", code: "Six-digit authenticator code", confirm: "Confirm setup", verify: "Verify and unlock sensitive actions", ready: "Two-factor verification is active for this session.", recovery: "Recovery codes — save them now; they will not be shown again:", recoveryNote: "Each code can only be used once.", error: "Could not complete authenticator verification. Check the code and try again.", link: "Open authenticator link" },
  ru: { title: "Защита аккаунта владельца", intro: "Подключите приложение-аутентификатор, чтобы открыть публикацию и архивацию. Сохраните резервные коды.", start: "Настроить приложение-аутентификатор", secret: "Ключ для ручной настройки", code: "Шестизначный код приложения", confirm: "Подтвердить настройку", verify: "Проверить и открыть важные действия", ready: "Двухфакторная проверка активна для этой сессии.", recovery: "Резервные коды — сохраните их сейчас; повторно они не будут показаны:", recoveryNote: "Каждый код можно использовать только один раз.", error: "Не удалось завершить настройку проверки. Проверьте код и повторите.", link: "Открыть ссылку приложения" }
} as const;

export function AdminTotpPanel({ locale, enabled, assuranceLevel, onVerified }: {
  locale: Locale;
  enabled: boolean;
  assuranceLevel: "aal1" | "aal2";
  onVerified: (recoveryCodes?: string[]) => void;
}) {
  const t = copy[locale];
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function begin() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "totp-begin" }) });
      const data = await response.json();
      if (!response.ok || typeof data.secret !== "string" || typeof data.provisioningUri !== "string") throw new Error("setup");
      setSecret(data.secret); setUri(data.provisioningUri);
    } catch { setError(t.error); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (busy || (enabled ? code.length !== 6 && code.length !== 10 : code.length !== 6)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: enabled ? "totp-verify" : "totp-confirm", code }) });
      const data = await response.json();
      if (!response.ok) throw new Error("verify");
      const recovery = Array.isArray(data.recoveryCodes) ? data.recoveryCodes.filter((item: unknown): item is string => typeof item === "string") : [];
      setRecoveryCodes(recovery);
      setCode(""); setSecret(""); setUri("");
      onVerified(recovery);
    } catch { setError(t.error); }
    finally { setBusy(false); }
  }

  return <section className="totp-panel" aria-labelledby="totp-panel-title">
    <div><h2 id="totp-panel-title">{t.title}</h2><p>{enabled && assuranceLevel === "aal2" ? t.ready : t.intro}</p></div>
    {!enabled && !secret ? <button type="button" onClick={() => void begin()} disabled={busy}>{t.start}</button> : null}
    {!enabled && secret ? <div className="totp-fields">
      <label>{t.secret}<input readOnly value={secret} onFocus={event => event.currentTarget.select()} /></label>
      <a href={uri}>{t.link}</a>
      <label>{t.code}<input value={code} onChange={event => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} inputMode="numeric" autoComplete="one-time-code" maxLength={10} /></label>
      <button type="button" onClick={() => void submit()} disabled={busy || code.length !== 6}>{t.confirm}</button>
    </div> : null}
    {enabled && assuranceLevel !== "aal2" ? <div className="totp-fields">
      <label>{t.code}<input value={code} onChange={event => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} inputMode="numeric" autoComplete="one-time-code" maxLength={10} /></label>
      <button type="button" onClick={() => void submit()} disabled={busy || (code.length !== 6 && code.length !== 10)}>{t.verify}</button>
    </div> : null}
    {recoveryCodes.length ? <div className="totp-recovery"><strong>{t.recovery}</strong><code>{recoveryCodes.join("   ")}</code><small>{t.recoveryNote}</small></div> : null}
    {error ? <p role="alert">{error}</p> : null}
    <style jsx>{`
      .totp-panel{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,420px);gap:18px;align-items:start;margin:0 auto 24px;max-width:1440px;padding:22px 28px;border:1px solid #0e11171c;border-radius:18px;background:#fff}
      h2{margin:0 0 8px;font-size:17px}p{margin:0;color:#0e1117a6;font-size:13px;line-height:1.7}
      .totp-fields{display:grid;gap:10px}.totp-fields label{display:grid;gap:6px;font-size:12px}
      input{min-height:44px;padding:8px 12px;border:1px solid #0e11172b;border-radius:10px;direction:ltr;text-align:left}
      button{min-height:44px;padding:0 16px;border:0;border-radius:999px;background:#123d62;color:#fff;cursor:pointer}
      button:disabled{opacity:.55;cursor:not-allowed}a{font-size:12px;text-decoration:underline}
      .totp-recovery{grid-column:1/-1;display:grid;gap:8px;padding:14px;border:1px dashed #09796980;border-radius:12px}
      .totp-recovery code{overflow-wrap:anywhere;line-height:2}.totp-recovery small{color:#0e1117a6}
      @media(max-width:900px){.totp-panel{grid-template-columns:1fr;margin:0 20px 20px;padding:18px}}
    `}</style>
  </section>;
}
