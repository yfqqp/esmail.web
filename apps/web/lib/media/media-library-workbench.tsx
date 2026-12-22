"use client";

import { useEffect, useRef, useState } from "react";
import { MEDIA_UPLOAD_MAX_BYTES, MEDIA_UPLOAD_MIME_TYPES, validateMediaUploadMetadata } from "./media-upload-policy.mjs";

type Locale = "ar" | "en" | "ru";
type Validation = ReturnType<typeof validateMediaUploadMetadata>;
type SelectedFile = { name: string; mimeType: string; sizeBytes: number; lastModified: number };
const messages = {
  ar: {
    title: "مكتبة الوسائط", subtitle: "جهّز صورك وراجع بياناتها قبل إضافتها إلى صفحات الموقع",
    preview: "معاينة محلية فقط — لا يتم رفع الملفات أو إرسالها إلى Cloudinary",
    choose: "اختر صورة", drop: "أفلت الصورة هنا أو اخترها من جهازك", selected: "تفاصيل الملف",
    noFile: "لم يتم اختيار صورة بعد", accepted: "الصيغ المدعومة", limit: "الحد الأقصى",
    upload: "رفع الصورة", blocked: "الرفع متوقف حالياً حتى ربط صلاحيات الخادم وحدود الاستخدام وسجل التدقيق.",
    valid: "الملف يطابق سياسة الصيغ والحجم", invalid: "تعذّر قبول الملف:",
    reasons: { invalid_request: "بيانات الملف غير صحيحة", unsupported_type: "صيغة الصورة غير مدعومة", invalid_size: "الحجم يجب أن يكون بين 1 بايت و12 ميجابايت" },
    reset: "إزالة الصورة", name: "اسم الملف", type: "نوع الملف", size: "الحجم", dimensions: "الأبعاد",
    alt: "النص البديل للصورة", altHint: "وصف قصير يقرأه قارئ الشاشة ويظهر عند تعذّر تحميل الصورة",
    titleField: "عنوان داخلي", titleHint: "اسم واضح يساعدك على تمييز الصورة داخل المكتبة",
    dragActive: "أفلت الصورة لإضافتها", imagePreview: "معاينة الصورة", notImage: "تعذّرت معاينة هذا الملف كصورة",
    emptyAlt: "أضف نصاً بديلاً قبل استخدام الصورة في محتوى منشور", localOnly: "هذه البيانات مؤقتة في هذه الصفحة ولا تُحفظ بعد مغادرتها.",
    bytes: "بايت", ready: "جاهز للمعاينة", fileInput: "اختيار ملف صورة"
  },
  en: {
    title: "Media library", subtitle: "Prepare images and review their details before adding them to site pages",
    preview: "Local preview only — files are not uploaded or sent to Cloudinary",
    choose: "Choose an image", drop: "Drop an image here or browse your device", selected: "File details",
    noFile: "No image selected yet", accepted: "Accepted formats", limit: "Maximum size",
    upload: "Upload image", blocked: "Uploads are paused until server permissions, rate limiting and audit storage are connected.",
    valid: "File matches the format and size policy", invalid: "This file cannot be accepted:",
    reasons: { invalid_request: "Invalid file metadata", unsupported_type: "Unsupported image format", invalid_size: "Size must be between 1 byte and 12 MB" },
    reset: "Remove image", name: "File name", type: "File type", size: "Size", dimensions: "Dimensions",
    alt: "Image alternative text", altHint: "A concise description for screen readers and when the image cannot load",
    titleField: "Internal title", titleHint: "A clear name to help identify this image in the library",
    dragActive: "Drop the image to add it", imagePreview: "Image preview", notImage: "This file could not be previewed as an image",
    emptyAlt: "Add alternative text before using this image in published content", localOnly: "These details are temporary and will not be saved after leaving this page.",
    bytes: "bytes", ready: "Ready for preview", fileInput: "Choose image file"
  },
  ru: {
    title: "Медиатека", subtitle: "Подготовьте изображения и проверьте их перед добавлением на страницы сайта",
    preview: "Только локальный просмотр — файлы не отправляются в Cloudinary",
    choose: "Выбрать изображение", drop: "Перетащите изображение сюда или выберите на устройстве", selected: "Сведения о файле",
    noFile: "Изображение ещё не выбрано", accepted: "Поддерживаемые форматы", limit: "Максимальный размер",
    upload: "Загрузить изображение", blocked: "Загрузка отключена до подключения серверных прав, ограничения частоты и аудита.",
    valid: "Файл соответствует требованиям формата и размера", invalid: "Файл не принят:",
    reasons: { invalid_request: "Некорректные данные файла", unsupported_type: "Формат изображения не поддерживается", invalid_size: "Размер должен быть от 1 байта до 12 МБ" },
    reset: "Удалить изображение", name: "Имя файла", type: "Тип файла", size: "Размер", dimensions: "Размеры",
    alt: "Альтернативный текст", altHint: "Краткое описание для программ чтения с экрана и при ошибке загрузки",
    titleField: "Внутреннее название", titleHint: "Понятное имя для поиска изображения в медиатеке",
    dragActive: "Отпустите файл, чтобы добавить его", imagePreview: "Предпросмотр изображения", notImage: "Не удалось показать этот файл как изображение",
    emptyAlt: "Добавьте альтернативный текст перед публикацией изображения", localOnly: "Данные временные и не сохранятся после выхода со страницы.",
    bytes: "байт", ready: "Готово к просмотру", fileInput: "Выбрать файл изображения"
  }
} as const;

function formatBytes(bytes: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar" : locale === "ru" ? "ru-RU" : "en", {
    style: "unit", unit: "megabyte", maximumFractionDigits: 2
  }).format(bytes / (1024 * 1024));
}

export function MediaLibraryWorkbench({ locale }: { locale: Locale }) {
  const t = messages[locale];
  const inputRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<SelectedFile | null>(null);
  const [validation, setValidation] = useState<Validation | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [altText, setAltText] = useState("");
  const [assetTitle, setAssetTitle] = useState("");

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  function clearSelection() {
    setSelected(null);
    setValidation(null);
    setPreviewUrl(null);
    setDimensions(null);
    setPreviewFailed(false);
    setAltText("");
    setAssetTitle("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function chooseFile(file?: File) {
    if (!file) return;
    const result = validateMediaUploadMetadata({ mimeType: file.type, sizeBytes: file.size });
    setSelected({ name: file.name, mimeType: file.type, sizeBytes: file.size, lastModified: file.lastModified });
    setValidation(result);
    setDimensions(null);
    setPreviewFailed(false);
    setAltText("");
    setAssetTitle(file.name.replace(/\.[^.]+$/, ""));
    setPreviewUrl(result.valid ? URL.createObjectURL(file) : null);
  }

  const valid = validation?.valid === true;
  return <main className="qam-media" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className="qam-media-header">
      <div><p>QAMARIYA / MEDIA</p><h1>{t.title}</h1><span>{t.subtitle}</span></div>
      <span className="qam-media-local-badge"><i aria-hidden="true" />LOCAL WORKSPACE</span>
    </header>
    <p className="qam-media-preview" role="note"><strong>PREVIEW</strong>{t.preview}</p>
    <section className="qam-media-workspace" aria-label={t.title}>
      <div className="qam-media-main">
        <div className={"qam-media-drop" + (dragging ? " is-dragging" : "")}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files?.[0]); }}>
          <span className="qam-media-symbol" aria-hidden="true">▧</span>
          <h2>{dragging ? t.dragActive : t.drop}</h2>
          <p>{t.accepted}: JPG · PNG · WebP · AVIF</p>
          <label className="qam-media-picker" htmlFor="qam-media-file">{t.choose}</label>
          <input ref={inputRef} id="qam-media-file" className="qam-media-file-input" type="file"
            accept={MEDIA_UPLOAD_MIME_TYPES.join(",")} aria-label={t.fileInput}
            onChange={(event) => chooseFile(event.target.files?.[0])} />
          <small>{t.limit}: 12 MB</small>
        </div>

        <section className="qam-media-preview-card" aria-labelledby="qam-media-preview-title">
          <div className="qam-media-section-heading"><div><span>01 / VISUAL</span><h2 id="qam-media-preview-title">{t.imagePreview}</h2></div>
            {valid && <span className="qam-media-status-good">{t.ready}</span>}
          </div>
          {previewUrl && !previewFailed ? <div className="qam-media-image-stage">
            {/* Local object URL only; this image is never sent to a remote service. */}
            <img src={previewUrl} alt={altText || selected?.name || ""} onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={() => setPreviewFailed(true)} />
          </div> : <div className="qam-media-empty-preview"><span aria-hidden="true">▧</span><p>{selected && previewFailed ? t.notImage : t.noFile}</p></div>}
          {dimensions && <p className="qam-media-dimensions">{t.dimensions}: {dimensions.width} × {dimensions.height} px</p>}
        </section>
      </div>

      <aside className="qam-media-inspector">
        <div className="qam-media-section-heading"><div><span>02 / DETAILS</span><h2>{t.selected}</h2></div></div>
        {selected ? <>
          <dl className="qam-media-file-facts">
            <div><dt>{t.name}</dt><dd title={selected.name}>{selected.name}</dd></div>
            <div><dt>{t.type}</dt><dd>{selected.mimeType || "—"}</dd></div>
            <div><dt>{t.size}</dt><dd>{formatBytes(selected.sizeBytes, locale)} <small>({selected.sizeBytes.toLocaleString(locale)} {t.bytes})</small></dd></div>
            <div><dt>Modified</dt><dd>{new Date(selected.lastModified).toLocaleDateString(locale)}</dd></div>
          </dl>
          {validation && <p className={validation.valid ? "qam-media-valid" : "qam-media-invalid"} role="status">
            <span aria-hidden="true">{validation.valid ? "✓" : "!"}</span>
            {validation.valid ? t.valid : t.invalid + " " + t.reasons[validation.reason]}
          </p>}
          <div className="qam-media-fields">
            <label>{t.titleField}<input value={assetTitle} maxLength={120} onChange={(event) => setAssetTitle(event.target.value)} placeholder={t.titleField} /></label>
            <small>{t.titleHint}</small>
            <label>{t.alt}<textarea value={altText} maxLength={300} rows={3} onChange={(event) => setAltText(event.target.value)} placeholder={t.alt} /></label>
            <small>{t.altHint}</small>
            {valid && !altText.trim() && <p className="qam-media-alt-warning" role="note">{t.emptyAlt}</p>}
          </div>
          <button type="button" className="qam-media-upload" disabled>{t.upload}</button>
          <p className="qam-media-blocked">{t.blocked}</p>
          <button type="button" className="qam-media-reset" onClick={clearSelection}>{t.reset}</button>
        </> : <div className="qam-media-no-selection"><span aria-hidden="true">＋</span><p>{t.noFile}</p><small>{t.localOnly}</small></div>}
      </aside>
    </section>
    <footer className="qam-media-footer"><span>QAMARIYA · MEDIA WORKSPACE</span><p>{t.localOnly}</p></footer>
  </main>;
}
