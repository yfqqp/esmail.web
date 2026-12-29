"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { SearchableProject } from "../../lib/project-search.mjs";
import type { PortfolioLocale } from "../../lib/portfolio";
import styles from "./project-comparison.module.css";

const projectSlugs: Record<string, string> = { "01": "smart-tank", "02": "smart-farm", "03": "doctor-assistant-robot", "04": "safe-home", "05": "autonomous-navigation-robot" };

const copy = {
  ar: {
    eyebrow: "Q / COMPARE",
    title: "قارن بين المشاريع",
    intro: "اختر مشروعين أو ثلاثة لمقارنة الفكرة والتحدي والنهج والنتيجة جنباً إلى جنب.",
    add: "أضف للمقارنة",
    remove: "إزالة من المقارنة",
    selected: (count: number) => `تم اختيار ${count} من 3`,
    limit: "يمكنك مقارنة ثلاثة مشاريع كحد أقصى.",
    reset: "مسح المقارنة",
    dimension: "عنصر المقارنة",
    table: "جدول مقارنة المشاريع",
    category: "المجال",
    summary: "الفكرة",
    challenge: "التحدي",
    approach: "النهج",
    outcome: "ما توضحه التجربة",
    tags: "التقنيات والموضوعات",
    empty: "اختر مشروعين على الأقل لبدء المقارنة.",
    open: "فتح دراسة المشروع", share: "نسخ رابط المقارنة", print: "طباعة المقارنة", copied: "تم نسخ رابط المقارنة.", copyFailed: "تعذر نسخ الرابط. يمكنك نسخ عنوان الصفحة من المتصفح."
  },
  en: {
    eyebrow: "Q / COMPARE",
    title: "Compare projects",
    intro: "Choose two or three projects to compare their concepts, challenges, approaches and outcomes side by side.",
    add: "Add to comparison",
    remove: "Remove from comparison",
    selected: (count: number) => `${count} of 3 selected`,
    limit: "You can compare up to three projects.",
    reset: "Clear comparison",
    dimension: "Comparison",
    table: "Project comparison table",
    category: "Field",
    summary: "Concept",
    challenge: "Challenge",
    approach: "Approach",
    outcome: "What the experiment demonstrates",
    tags: "Technologies and topics",
    empty: "Select at least two projects to start comparing.",
    open: "Open project case study", share: "Copy comparison link", print: "Print comparison", copied: "Comparison link copied.", copyFailed: "Could not copy the link. You can copy the page address from your browser."
  },
  ru: {
    eyebrow: "Q / СРАВНЕНИЕ",
    title: "Сравнение проектов",
    intro: "Выберите два или три проекта, чтобы сопоставить идеи, задачи, подходы и результаты.",
    add: "Добавить для сравнения",
    remove: "Убрать из сравнения",
    selected: (count: number) => `Выбрано: ${count} из 3`,
    limit: "Можно сравнить не более трёх проектов.",
    reset: "Очистить сравнение",
    dimension: "Критерий",
    table: "Таблица сравнения проектов",
    category: "Направление",
    summary: "Идея",
    challenge: "Задача",
    approach: "Подход",
    outcome: "Что показывает эксперимент",
    tags: "Технологии и темы",
    empty: "Выберите как минимум два проекта для сравнения.",
    open: "Открыть описание проекта", share: "Скопировать ссылку", print: "Распечатать сравнение", copied: "Ссылка на сравнение скопирована.", copyFailed: "Не удалось скопировать ссылку. Скопируйте адрес страницы из браузера."
  }
} as const;

export default function ProjectComparison({
  locale,
  items
}: {
  locale: PortfolioLocale;
  items: readonly SearchableProject[];
}) {
  const t = copy[locale];
  const [selectedNumbers, setSelectedNumbers] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    function restoreSelectionFromUrl() {
      const requested = new URLSearchParams(window.location.search).get("compare")?.split(",") ?? [];
      const valid = requested.filter(
        (number, index) =>
          items.some((item) => item.number === number) &&
          requested.indexOf(number) === index
      ).slice(0, 3);
      setSelectedNumbers(valid);
    }

    restoreSelectionFromUrl();
    setHydrated(true);
    window.addEventListener("popstate", restoreSelectionFromUrl);
    return () => window.removeEventListener("popstate", restoreSelectionFromUrl);
  }, [items]);

  useEffect(() => {
    if (!hydrated) return;
    const url = new URL(window.location.href);
    if (selectedNumbers.length > 0) url.searchParams.set("compare", selectedNumbers.join(","));
    else url.searchParams.delete("compare");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [hydrated, selectedNumbers]);
  const selected = useMemo(
    () => selectedNumbers.map((number) => items.find((item) => item.number === number)).filter((item): item is SearchableProject => Boolean(item)),
    [items, selectedNumbers]
  );

  async function copyComparisonLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus(t.copied);
    } catch {
      setCopyStatus(t.copyFailed);
    }
  }

  function toggle(number: string) {
    setCopyStatus("");
    setSelectedNumbers((current) =>
      current.includes(number)
        ? current.filter((value) => value !== number)
        : current.length < 3
          ? [...current, number]
          : current
    );
  }

  const rows = [
    { key: "category", label: t.category, value: (item: SearchableProject) => item.category },
    { key: "summary", label: t.summary, value: (item: SearchableProject) => item.summary },
    { key: "challenge", label: t.challenge, value: (item: SearchableProject) => item.challenge },
    { key: "approach", label: t.approach, value: (item: SearchableProject) => item.approach },
    { key: "outcome", label: t.outcome, value: (item: SearchableProject) => item.outcome },
    { key: "tags", label: t.tags, value: (item: SearchableProject) => item.tags.join(" · ") }
  ];

  return (
    <section id="project-comparison" className={styles.section} aria-labelledby="project-comparison-title">
      <div className={styles.heading}>
        <p className={styles.eyebrow}>{t.eyebrow}</p>
        <div className={styles.headingRow}>
          <div>
            <h2 id="project-comparison-title">{t.title}</h2>
            <p>{t.intro}</p>
          </div>
          <span className={styles.counter} aria-live="polite">{t.selected(selected.length)}</span>
        </div>
      </div>

      <div className={styles.controls} role="group" aria-label={t.title}>
        {items.map((item) => {
          const active = selectedNumbers.includes(item.number);
          return (
            <button
              className={active ? styles.pickActive : styles.pick}
              type="button"
              key={item.number}
              aria-pressed={active}
              aria-label={(active ? t.remove : t.add) + " " + item.name}
              disabled={!active && selectedNumbers.length === 3}
              onClick={() => toggle(item.number)}
            >
              <span>{item.number}</span>
              {item.name}
              <span aria-hidden="true">{active ? "✓" : "+"}</span>
            </button>
          );
        })}
      </div>

      <p className={styles.limit}>{t.limit}</p>

      {selected.length >= 2 ? (
        <div className={styles.tableWrap} role="region" aria-label={t.table} tabIndex={0}>
          <table className={styles.table} aria-label={t.table}>
            <thead>
              <tr>
                <th scope="col">{t.dimension}</th>
                {selected.map((item) => <th scope="col" key={item.number}><Link className={styles.projectLink} href={"/" + locale + "/projects/" + projectSlugs[item.number]} aria-label={t.open + ": " + item.name}>{item.name}<span aria-hidden="true"> ↗</span></Link></th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  {selected.map((item) => <td key={item.number}>{row.value(item)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.empty} role="status">{t.empty}</p>
      )}

      {selected.length > 0 ? (
        <div className={styles.actions}>
          <button className={styles.reset} type="button" onClick={() => setSelectedNumbers([])}>{t.reset}</button>
          {selected.length >= 2 ? (
            <>
              <button className={styles.reset} type="button" onClick={copyComparisonLink}>{t.share}</button>
              <button className={styles.reset} type="button" onClick={() => window.print()}>{t.print}</button>
            </>
          ) : null}
        </div>
      ) : null}
      {copyStatus ? <p className={styles.copyStatus} role="status">{copyStatus}</p> : null}
    </section>
  );
}
