"use client";

import { useState } from "react";
import { MEDIA_UPLOAD_MAX_BYTES, MEDIA_UPLOAD_MIME_TYPES, validateMediaUploadMetadata } from "./media-upload-policy.mjs";

type Locale = "ar" | "en" | "ru";
const messages = {
  ar: {
    title: "مكتبة الوسائط", subtitle: "مراجعة الصور وتجهيزها قبل إضافتها للمحتوى",
    preview: "معاينة محلية — لا يتم رفع الملفات أو إرسالها إلى Cloudinary",
    choose: "اختر صورة", selected: "الصورة المحددة", noFile: "لم يتم اختيار صورة بعد",
    accepted: "الصيغ المدعومة", limit: "الحد الأقصى", upload: "رفع الصورة",
    blocked: "الرفع غير مفعّل حتى ربط المصادقة وحدود الاستخدام وسجل التدقيق على الخادم.",
    valid: "الملف مناسب لسياسة الرفع", invalid: "هذا الملف غير مقبول:",
    reasons: { invalid_request: "بيانات الملف غير صحيحة", unsupported_type: "الصيغة غير مدعومة", invalid_size: "حجم الملف يجب أن يكون بين 1 بايت و12 ميجابايت" },
    reset: "إزالة الاختيار", bytes: "الحجم"
  },
  en: {
    title: "Media library", subtitle: "Review images before attaching them to content",
    preview: "Local preview — files are not uploaded or sent to Cloudinary",
    choose: "Choose an image", selected: "Selected image", noFile: "No image selected yet",
    accepted: "Accepted formats", limit: "Maximum size", upload: "Upload image",
    blocked: "Uploads remain disabled until server authentication, rate limiting and audit storage are connected.",
    valid: "File matches the upload policy", invalid: "This file is not accepted:",
    reasons: { invalid_request: "Invalid file metadata", unsupported_type: "Unsupported image format", invalid_size: "File size must be between 1 byte and 12 MB" },
    reset: "Clear selection", bytes: "Size"
  },
  ru: {
    title: "Медиатека", subtitle: "Проверка изображений перед добавлением в материалы",
    preview: "Локальный просмотр — файлы не загружаются в Cloudinary",
    choose: "Выбрать изображение", selected: "Выбранный файл", noFile: "Изображение ещё не выбрано",
    accepted: "Поддерживаемые форматы", limit: "Максимальный размер", upload: "Загрузить изображение",
    blocked: "Загрузка отключена до подключения серверной авторизации, ограничения частоты и аудита.",
    valid: "Файл соответствует правилам загрузки", invalid: "Файл не подходит:",
    reasons: { invalid_request: "Некорректные данные файла", unsupported_type: "Формат не поддерживается", invalid_size: "Размер должен быть от 1 байта до 12 МБ" },
    reset: "Сбросить выбор", bytes: "Размер"
  }
} as const;

export function MediaLibraryWorkbench({ locale }: { locale: Locale }) {
  const t = messages[locale];
  const [selected, setSelected] = useState<{ name: string; mimeType: string; sizeBytes: number } | null>(null);
  const [validation, setValidation] = useState<ReturnType<typeof validateMediaUploadMetadata> | null>(null);

  function chooseFile(file?: File) {
    if (!file) {
      setSelected(null);
      setValidation(null);
      return;
    }
    const result = validateMediaUploadMetadata({ mimeType: file.type, sizeBytes: file.size });
    setSelected({ name: file.name, mimeType: file.type, sizeBytes: file.size });
    setValidation(result);
  }

  return <main className="qam-media" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-media-header"><div><p>QAMARIYA / MEDIA</p><h1>{t.title}</h1><span>{t.subtitle}</span></div></header>
    <p className="qam-media-preview" role="note"><strong>PREVIEW</strong>{t.preview}</p>
    <section className="qam-media-workspace">
      <div className="qam-media-drop">
        <span className="qam-media-symbol" aria-hidden="true">▧</span>
        <h2>{t.choose}</h2>
        <p>{t.accepted}: JPG · PNG · WebP · AVIF</p>
        <label className="qam-media-picker"><span>{t.choose}</span><input type="file" accept={MEDIA_UPLOAD_MIME_TYPES.join(",")} onChange={(event) => chooseFile(event.target.files?.[0])}/></label>
        <small>{t.limit}: {(MEDIA_UPLOAD_MAX_BYTES / (1024 * 1024)).toFixed(0)} MB</small>
      </div>
      <aside className="qam-media-inspector">
        <h2>{t.selected}</h2>
        {selected ? <dl><div><dt>File</dt><dd>{selected.name}</dd></div><div><dt>MIME</dt><dd>{selected.mimeType || "—"}</dd></div><div><dt>{t.bytes}</dt><dd>{(selected.sizeBytes / (1024 * 1024)).toFixed(2)} MB</dd></div></dl> : <p>{t.noFile}</p>}
        {validation && <p className={validation.valid ? "qam-media-valid" : "qam-media-invalid"} role="status">{validation.valid ? t.valid : t.invalid + " " + t.reasons[validation.reason]}</p>}
        <button type="button" className="qam-media-upload" disabled>{t.upload}</button>
        <p className="qam-media-blocked">{t.blocked}</p>
        <button type="button" className="qam-media-reset" onClick={() => chooseFile()} disabled={!selected}>{t.reset}</button>
      </aside>
    </section>
  </main>;
}
