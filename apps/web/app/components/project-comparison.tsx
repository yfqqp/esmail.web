"use client";

import { useMemo, useState } from "react";
import type { SearchableProject } from "../../lib/project-search.mjs";
import type { PortfolioLocale } from "../../lib/portfolio";
import styles from "./project-comparison.module.css";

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
    empty: "اختر مشروعين على الأقل لبدء المقارنة."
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
    empty: "Select at least two projects to start comparing."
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
    empty: "Выберите как минимум два проекта для сравнения."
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
  const selected = useMemo(
    () => selectedNumbers.map((number) => items.find((item) => item.number === number)).filter((item): item is SearchableProject => Boolean(item)),
    [items, selectedNumbers]
  );

  function toggle(number: string) {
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
    <section className={styles.section} aria-labelledby="project-comparison-title">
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
                {selected.map((item) => <th scope="col" key={item.number}>{item.name}</th>)}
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
        <button className={styles.reset} type="button" onClick={() => setSelectedNumbers([])}>{t.reset}</button>
      ) : null}
    </section>
  );
}
