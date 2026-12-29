"use client";

import { useState, type FormEvent } from "react";

const copy = {
  ar: {
    title: "أرسل رسالتك مباشرة",
    intro: "اكتب تفاصيل رسالتك، وسأستلمها على بريدي. سيصلك أيضًا تأكيد باستلامها.",
    name: "اسمك", email: "بريدك الإلكتروني", topic: "موضوع التواصل",
    topics: ["تعاون تقني", "مناقشة مشروع", "سؤال هندسي أو تعليمي", "موضوع آخر"],
    message: "تفاصيل الرسالة", messageHint: "اكتب نبذة مختصرة تساعدني على فهم ما تريد مناقشته.", counter: (count: number) => `${count} / 4000 حرف · 10 أحرف على الأقل`,
    submit: "إرسال الرسالة", sending: "جارٍ الإرسال…",
    success: "وصلت رسالتك بنجاح. أرسلنا إليك تأكيدًا على بريدك الإلكتروني.",
    partial: "وصلت رسالتك إليّ، لكن تعذّر إرسال رسالة التأكيد. يمكنك التأكد من بريدك لاحقًا.",
    error: "لم نتمكن من إرسال الرسالة الآن. تحقق من اتصالك وحاول مرة أخرى.",
    privacy: "ستُرسل رسالتك إلى بريد قمرية، وسنرسل إلى بريدك تأكيدًا باستلامها.",
    ownerName: "Esmail", senderName: "الاسم", senderEmail: "البريد الإلكتروني"
  },
  en: {
    title: "Send a message directly",
    intro: "Share a little context and your message will be sent to my inbox. You will also receive a confirmation.",
    name: "Your name", email: "Your email", topic: "What would you like to discuss?",
    topics: ["Technical collaboration", "Discuss a project", "Engineering or learning question", "Something else"],
    message: "Message", messageHint: "Share a little context so I can understand what you have in mind.", counter: (count: number) => `${count} / 4000 characters · 10 minimum`,
    submit: "Send message", sending: "Sending…",
    success: "Your message was delivered. A confirmation email has been sent to you.",
    partial: "Your message reached me, but the confirmation email could not be sent.",
    error: "Your message could not be sent right now. Check your connection and try again.",
    privacy: "Your message will be sent to QAMARIYA, and a receipt confirmation will be sent to your email.",
    ownerName: "Esmail", senderName: "Name", senderEmail: "Email"
  },
  ru: {
    title: "Отправить сообщение",
    intro: "Опишите свой вопрос — сообщение поступит мне на почту, а вам придёт подтверждение.",
    name: "Ваше имя", email: "Ваш адрес электронной почты", topic: "Тема обращения",
    topics: ["Техническое сотрудничество", "Обсуждение проекта", "Вопрос об инженерии или обучении", "Другое"],
    message: "Сообщение", messageHint: "Кратко опишите, что вы хотели бы обсудить.", counter: (count: number) => `${count} / 4000 знаков · минимум 10`,
    submit: "Отправить сообщение", sending: "Отправка…",
    success: "Сообщение доставлено. Подтверждение отправлено на вашу почту.",
    partial: "Сообщение дошло до меня, но отправить подтверждение не удалось.",
    error: "Не удалось отправить сообщение. Проверьте подключение и попробуйте ещё раз.",
    privacy: "Сообщение будет отправлено в QAMARIYA, а на вашу почту придёт подтверждение.",
    ownerName: "Esmail", senderName: "Имя", senderEmail: "Электронная почта"
  }
} as const;

// These are the same public EmailJS identifiers used by the previous QAMARIYA website.
const EMAILJS = {
  serviceId: "service_7u2ntpf",
  ownerTemplateId: "template_6p3rtkj",
  senderTemplateId: "template_smej1ih",
  publicKey: "t_Q0ZFCO4oKsLGLJu"
};

type Locale = keyof typeof copy;

async function sendEmail(templateId: string, templateParams: Record<string, string>) {
  const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: EMAILJS.serviceId,
      template_id: templateId,
      user_id: EMAILJS.publicKey,
      template_params: templateParams
    })
  });
  if (!response.ok) throw new Error("EmailJS request failed (" + response.status + ").");
}

export default function ContactComposer({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "partial" | "error">("idle");
  const [messageLength, setMessageLength] = useState(0);

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const topic = String(data.get("topic") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!name || !email || !topic || message.length < 10) return;

    const now = new Date();
    const shared = {
      from_name: name,
      from_email: email,
      message: "[" + topic + "]\n" + message,
      name,
      email,
      date: now.toLocaleDateString(),
      time: now.toLocaleTimeString(),
      reply_to: email
    };

    setSending(true);
    setStatus("idle");
    try {
      await sendEmail(EMAILJS.ownerTemplateId, {
        ...shared,
        to_name: t.ownerName
      });
    } catch {
      setStatus("error");
      setSending(false);
      return;
    }

    try {
      await sendEmail(EMAILJS.senderTemplateId, {
        ...shared,
        to_name: name
      });
      setStatus("success");
      form.reset();
      setMessageLength(0);
    } catch {
      setStatus("partial");
      form.reset();
      setMessageLength(0);
    } finally {
      setSending(false);
    }
  }

  return <section className="qam-contact-composer" aria-labelledby="contact-composer-title">
    <div className="qam-contact-composer-heading">
      <p className="qam-eyebrow"><span />Q / CONTACT</p>
      <h2 id="contact-composer-title">{t.title}</h2>
      <p>{t.intro}</p>
    </div>
    <form className="qam-contact-form" aria-labelledby="contact-composer-title" onSubmit={submitMessage} aria-describedby="contact-composer-privacy">
      <label>{t.name}<input name="name" autoComplete="name" required maxLength={100} disabled={sending} onChange={() => setStatus("idle")} /></label>
      <label>{t.email}<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={sending} onChange={() => setStatus("idle")} /></label>
      <label className="qam-contact-form-wide">{t.topic}
        <select name="topic" defaultValue="" required disabled={sending} onChange={() => setStatus("idle")}>
          <option value="" disabled>—</option>
          {t.topics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
        </select>
      </label>
      <label className="qam-contact-form-wide">{t.message}
        <textarea name="message" required minLength={10} maxLength={4000} rows={5} placeholder={t.messageHint} disabled={sending} aria-describedby="contact-message-counter" onChange={(event) => { setMessageLength(event.currentTarget.value.length); setStatus("idle"); }} />
        <p className="qam-contact-message-counter" id="contact-message-counter" aria-live="polite">{t.counter(messageLength)}</p>
      </label>
      <div className="qam-contact-form-actions">
        <button type="submit" disabled={sending}>{sending ? t.sending : t.submit} <span aria-hidden="true">↗</span></button>
      </div>
      <p className="qam-contact-form-privacy" id="contact-composer-privacy">{t.privacy}</p>
      {status !== "idle" ? <p className="qam-contact-draft-status" role={status === "error" ? "alert" : "status"} aria-live={status === "error" ? "assertive" : "polite"} data-status={status}>{status === "success" ? t.success : status === "partial" ? t.partial : t.error}</p> : null}
    </form>
  </section>;
}
