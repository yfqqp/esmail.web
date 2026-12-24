"use client";

import { useState, type FormEvent } from "react";

const copy = {
  ar: {
    title: "اكتب تفاصيل رسالتك",
    intro: "جهّز رسالة بريد إلكتروني بمعلوماتك وموضوع التواصل. لن تُرسل أي بيانات إلى الموقع.",
    name: "اسمك", email: "بريدك الإلكتروني", topic: "موضوع التواصل",
    topics: ["تعاون تقني", "مناقشة مشروع", "سؤال هندسي أو تعليمي", "موضوع آخر"],
    message: "تفاصيل الرسالة", messageHint: "اكتب نبذة مختصرة تساعدني على فهم ما تريد مناقشته.",
    submit: "تجهيز الرسالة", open: "فتح مسودة البريد", privacy: "بعد التجهيز، سيفتح تطبيق البريد لديك برسالة جاهزة للمراجعة والإرسال. لا يوجد إرسال تلقائي أو تخزين على الموقع.",
    subjectPrefix: "قمرية", bodyName: "الاسم", bodyEmail: "البريد الإلكتروني", bodyTopic: "الموضوع"
  },
  en: {
    title: "Prepare a project enquiry",
    intro: "Draft an email with the context I need. Nothing is submitted to or stored by this website.",
    name: "Your name", email: "Your email", topic: "What would you like to discuss?",
    topics: ["Technical collaboration", "Discuss a project", "Engineering or learning question", "Something else"],
    message: "Message", messageHint: "Share a little context so I can understand what you have in mind.",
    submit: "Prepare email", open: "Open email draft", privacy: "Your email app will open with a draft for you to review and send. Nothing is sent automatically or stored on this website.",
    subjectPrefix: "QAMARIYA", bodyName: "Name", bodyEmail: "Email", bodyTopic: "Topic"
  },
  ru: {
    title: "Подготовить сообщение",
    intro: "Составьте письмо с необходимой информацией. Сайт не отправляет и не сохраняет ваши данные.",
    name: "Ваше имя", email: "Ваш адрес электронной почты", topic: "Тема обращения",
    topics: ["Техническое сотрудничество", "Обсуждение проекта", "Вопрос об инженерии или обучении", "Другое"],
    message: "Сообщение", messageHint: "Кратко опишите, что вы хотели бы обсудить.",
    submit: "Подготовить письмо", open: "Открыть черновик письма", privacy: "Почтовое приложение откроется с черновиком для проверки и отправки. Сайт ничего не отправляет автоматически и не хранит.",
    subjectPrefix: "QAMARIYA", bodyName: "Имя", bodyEmail: "Электронная почта", bodyTopic: "Тема"
  }
} as const;

const recipient = "esmailll.safwan@gmail.com";

export default function ContactComposer({ locale }: { locale: "ar" | "en" | "ru" }) {
  const t = copy[locale];
  const [draftUrl, setDraftUrl] = useState("");

  function prepareEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const sender = String(data.get("email") ?? "").trim();
    const topic = String(data.get("topic") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    const subject = t.subjectPrefix + " — " + topic;
    const body = [
      t.bodyName + ": " + name,
      t.bodyEmail + ": " + sender,
      t.bodyTopic + ": " + topic,
      "",
      message
    ].join("\n");
    setDraftUrl("mailto:" + recipient + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body));
  }

  return <section className="qam-contact-composer" aria-labelledby="contact-composer-title">
    <div className="qam-contact-composer-heading">
      <p className="qam-eyebrow"><span />Q / CONTACT</p>
      <h2 id="contact-composer-title">{t.title}</h2>
      <p>{t.intro}</p>
    </div>
    <form className="qam-contact-form" aria-labelledby="contact-composer-title" onSubmit={prepareEmail} onChange={() => setDraftUrl("")} aria-describedby="contact-composer-privacy">
      <label>{t.name}<input name="name" autoComplete="name" required maxLength={100} /></label>
      <label>{t.email}<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label className="qam-contact-form-wide">{t.topic}
        <select name="topic" defaultValue="" required>
          <option value="" disabled>—</option>
          {t.topics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
        </select>
      </label>
      <label className="qam-contact-form-wide">{t.message}
        <textarea name="message" required minLength={10} maxLength={4000} rows={5} placeholder={t.messageHint} />
      </label>
      <div className="qam-contact-form-actions">
        <button type="submit">{t.submit} ↗</button>

      </div>
      <p className="qam-contact-form-privacy" id="contact-composer-privacy">{t.privacy}</p>
      {draftUrl ? <p className="qam-contact-draft-status" role="status" aria-live="polite"><a href={draftUrl} className="qam-contact-draft-link">{t.open} ↗</a></p> : null}
    </form>
  </section>;
}
