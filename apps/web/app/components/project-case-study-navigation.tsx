import Link from "next/link";
import type { PortfolioLocale } from "../../lib/portfolio";

const slugs = ["smart-tank", "smart-farm", "doctor-assistant-robot", "safe-home", "autonomous-navigation-robot"] as const;

const copy = {
  ar: { nav: "التنقّل بين دراسات المشاريع", previous: "المشروع السابق", next: "المشروع التالي", step: "المشروع", of: "من", open: "افتح دراسة المشروع" },
  en: { nav: "Project case studies", previous: "Previous project", next: "Next project", step: "Project", of: "of", open: "Open project case study" },
  ru: { nav: "Навигация по проектам", previous: "Предыдущий проект", next: "Следующий проект", step: "Проект", of: "из", open: "Открыть описание проекта" }
} as const;

export default function ProjectCaseStudyNavigation({ locale, currentIndex, projects }: {
  locale: PortfolioLocale;
  currentIndex: number;
  projects: readonly { name: string }[];
}) {
  const labels = copy[locale];
  const previous = currentIndex > 0 ? currentIndex - 1 : null;
  const next = currentIndex < projects.length - 1 ? currentIndex + 1 : null;

  return <section className="qam-case-study-navigation" aria-label={labels.nav}>
    <div className="qam-case-study-navigation-heading">
      <span>Q / {String(currentIndex + 1).padStart(2, "0")} — {String(projects.length).padStart(2, "0")}</span>
      <p>{labels.step} {currentIndex + 1} {labels.of} {projects.length}</p>
    </div>
    <ol className="qam-case-study-index">
      {projects.map((project, index) => <li key={slugs[index]}>
        {index === currentIndex
          ? <span aria-current="step"><small>{String(index + 1).padStart(2, "0")}</small>{project.name}</span>
          : <Link href={"/" + locale + "/projects/" + slugs[index]} aria-label={labels.open + ": " + project.name}><small>{String(index + 1).padStart(2, "0")}</small>{project.name}</Link>}
      </li>)}
    </ol>
    <div className="qam-case-study-pager">
      {previous !== null
        ? <Link className="qam-case-study-previous" href={"/" + locale + "/projects/" + slugs[previous]} rel="prev"><span>{labels.previous}</span><strong>← {projects[previous].name}</strong></Link>
        : <span className="qam-case-study-pager-placeholder" aria-hidden="true" />}
      {next !== null
        ? <Link className="qam-case-study-next" href={"/" + locale + "/projects/" + slugs[next]} rel="next"><span>{labels.next}</span><strong>{projects[next].name} →</strong></Link>
        : <span className="qam-case-study-pager-placeholder" aria-hidden="true" />}
    </div>
  </section>;
}
