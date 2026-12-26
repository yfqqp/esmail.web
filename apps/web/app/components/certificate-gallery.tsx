"use client";

import { useEffect, useId, useRef, useState } from "react";

type Locale = "ar" | "en" | "ru";
type Kind = "achievement" | "course";

const copy = {
  ar: {
    achievement: { item: "وثيقة إنجاز", viewer: "عارض وثائق الإنجاز", close: "إغلاق العارض", previous: "الوثيقة السابقة", next: "الوثيقة التالية" },
    course: { item: "شهادة دورة", viewer: "عارض شهادات الدورات", close: "إغلاق العارض", previous: "الشهادة السابقة", next: "الشهادة التالية" }
  },
  en: {
    achievement: { item: "Achievement document", viewer: "Achievement document viewer", close: "Close viewer", previous: "Previous document", next: "Next document" },
    course: { item: "Course certificate", viewer: "Course certificate viewer", close: "Close viewer", previous: "Previous certificate", next: "Next certificate" }
  },
  ru: {
    achievement: { item: "Документ о достижении", viewer: "Просмотр документов о достижениях", close: "Закрыть просмотр", previous: "Предыдущий документ", next: "Следующий документ" },
    course: { item: "Сертификат курса", viewer: "Просмотр сертификатов курсов", close: "Закрыть просмотр", previous: "Предыдущий сертификат", next: "Следующий сертификат" }
  }
} as const;

export default function CertificateGallery({ locale, kind, count }: { locale: Locale; kind: Kind; count: number }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const t = copy[locale][kind];
  const prefix = kind === "achievement" ? "/assets/achievements/cert" : "/assets/courses/course";
  const srcFor = (index: number) => prefix + (index + 1) + ".webp";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (activeIndex !== null && dialog && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    }
  }, [activeIndex]);

  function closeViewer() {
    if (dialogRef.current?.open) dialogRef.current.close();
    setActiveIndex(null);
  }

  function handleClose() {
    setActiveIndex(null);
    triggerRef.current?.focus();
  }

  function move(direction: -1 | 1) {
    setActiveIndex((current) => current === null ? current : (current + direction + count) % count);
  }

  return <>
    <div className={"qam-certificate-grid" + (kind === "course" ? " qam-course-grid" : "")}>
      {Array.from({ length: count }, (_, index) => {
        const number = String(index + 1).padStart(2, "0");
        return <button
          className="qam-certificate-card"
          type="button"
          key={number}
          data-image-src={srcFor(index)}
          aria-label={locale === "ar" ? "عرض " + t.item + " " + number : locale === "ru" ? "Открыть " + t.item + " " + number : "View " + t.item + " " + number}
          aria-haspopup="dialog"
          onClick={(event) => {
            triggerRef.current = event.currentTarget;
            setActiveIndex(index);
          }}
        >
          <span className="qam-certificate-image">
            <img src={srcFor(index)} alt={t.item + " " + number} loading="lazy" decoding="async" />
            <span aria-hidden="true">⌕</span>
          </span>
          <span className="qam-certificate-caption"><span>{number}</span><strong>{t.item}</strong></span>
        </button>;
      })}
    </div>
    <dialog
      ref={dialogRef}
      className="qam-certificate-viewer"
      aria-labelledby={headingId}
      onClose={handleClose}
      onClick={(event) => { if (event.target === event.currentTarget) closeViewer(); }}
    >
      <div className="qam-certificate-viewer-shell" dir={locale === "ar" ? "rtl" : "ltr"}>
        <header className="qam-certificate-viewer-header">
          <div>
            <h2 id={headingId}>{t.viewer}</h2>
            <p aria-live="polite">{activeIndex === null ? "" : String(activeIndex + 1).padStart(2, "0") + " / " + String(count).padStart(2, "0")}</p>
          </div>
          <button ref={closeRef} type="button" className="qam-certificate-viewer-close" aria-label={t.close} onClick={closeViewer}>×</button>
        </header>
        <div className="qam-certificate-viewer-stage">
          {activeIndex !== null && <img src={srcFor(activeIndex)} alt={t.item + " " + String(activeIndex + 1).padStart(2, "0")} />}
        </div>
        <footer className="qam-certificate-viewer-controls">
          <button type="button" onClick={() => move(-1)} aria-label={t.previous}>←</button>
          <span>{activeIndex === null ? "" : String(activeIndex + 1) + " / " + count}</span>
          <button type="button" onClick={() => move(1)} aria-label={t.next}>→</button>
        </footer>
      </div>
    </dialog>
  </>;
}
