import type { CmsContentDocument } from "./content-schema";

const translation = (title: string, summary: string, body: string) => ({ title, summary, body });

export const cmsPreviewDocuments: CmsContentDocument[] = [
  {
    id: "page-home", type: "page", slug: "home", status: "published", version: 7,
    translations: {
      ar: translation("الرئيسية", "منصة قمرية الشخصية", "المساحة الرئيسية لمنصة قمرية، تجمع المشاريع والرحلة الهندسية والأفكار."),
      en: translation("Home", "The QAMARIYA personal platform", "The main space for QAMARIYA, bringing together projects, an engineering journey and ideas."),
      ru: translation("Главная", "Личная платформа QAMARIYA", "Главная страница QAMARIYA объединяет проекты, инженерный путь и идеи.")
    },
    tags: ["platform", "home"], publishedAt: "2026-12-18T10:00:00.000Z", publishedBy: "owner",
    updatedAt: "2026-12-18T10:00:00.000Z", updatedBy: "owner"
  },
  {
    id: "project-robotics", type: "project", slug: "robotics-lab", status: "review", version: 4,
    translations: {
      ar: translation("مختبر الروبوتات", "تجارب في الأنظمة الذكية والتحكم", "مجموعة من التجارب والنماذج الأولية في الروبوتات والاستشعار والتحكم."),
      en: translation("Robotics Lab", "Experiments in intelligent systems and control", "A collection of robotics, sensing and control experiments and prototypes."),
      ru: translation("Лаборатория робототехники", "Эксперименты с интеллектуальными системами", "Коллекция экспериментов и прототипов в области робототехники, датчиков и управления.")
    },
    tags: ["robotics", "engineering"], updatedAt: "2026-12-20T12:00:00.000Z", updatedBy: "editor"
  },
  {
    id: "article-design", type: "article", slug: "design-notes", status: "draft", version: 2,
    translations: {
      ar: translation("ملاحظات تصميمية", "كيف يتحول التفكير إلى تجربة واضحة", "أفكار حول وضوح الواجهات، بنية المعلومات، وإمكانية الوصول."),
      en: translation("Design Notes", "Turning thought into a clear experience", "Notes on interface clarity, information architecture and accessibility.")
    },
    tags: ["design", "accessibility"], updatedAt: "2026-12-21T09:30:00.000Z", updatedBy: "editor"
  },
  {
    id: "experience-study", type: "experience", slug: "engineering-studies", status: "published", version: 3,
    translations: {
      ar: translation("الدراسة الهندسية", "التعلم والتطبيق في الهندسة", "رحلة دراسية تجمع الأساس النظري والتطبيق العملي."),
      en: translation("Engineering Studies", "Learning and applying engineering", "A study journey combining theoretical foundations and practical work."),
      ru: translation("Инженерное образование", "Изучение и применение инженерии", "Учебный путь, объединяющий теоретические основы и практику.")
    },
    tags: ["education", "engineering"], publishedAt: "2026-11-12T08:00:00.000Z", publishedBy: "owner",
    updatedAt: "2026-11-12T08:00:00.000Z", updatedBy: "owner"
  },
  {
    id: "achievement-robotics", type: "achievement", slug: "robotics-award", status: "archived", version: 5,
    translations: {
      ar: translation("جائزة الروبوتات", "إنجاز في مسابقة الروبوتات", "توثيق مشاركة وإنجاز في مجال الروبوتات."),
      en: translation("Robotics Award", "An achievement in a robotics competition", "A record of participation and achievement in robotics.")
    },
    tags: ["achievement", "robotics"], updatedAt: "2026-10-10T08:00:00.000Z", updatedBy: "owner"
  }
];
