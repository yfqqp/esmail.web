import { siteUrl } from "./site";

const profileLinks = ["https://github.com/yfqqp"];

export function getStructuredData(locale: "ar" | "en" | "ru") {
  const languageNames = { ar: "Arabic", en: "English", ru: "Russian" } as const;
  const person = {
    "@type": "Person",
    "@id": siteUrl + "/#person",
    name: "Esmail Almekhlafi",
    alternateName: ["Ismail Almekhlafi", "إسماعيل المخلافي", "Исмаил Аль-Мехляфи"],
    url: siteUrl + "/en/about",
    image: siteUrl + "/assets/profile.webp",
    jobTitle: "Founder and developer",
    description: "Engineering-minded creator interested in robotics, mechatronics, artificial intelligence and digital products.",
    sameAs: profileLinks,
    knowsAbout: ["Mechatronics", "Robotics", "Embedded systems", "Artificial intelligence", "Web development", "User experience design"]
  };

  const website = {
    "@type": "WebSite",
    "@id": siteUrl + "/#website",
    url: siteUrl,
    name: "QAMARIYA",
    description: "The personal platform of Esmail Almekhlafi.",
    inLanguage: languageNames[locale],
    publisher: { "@id": siteUrl + "/#person" }
  };

  return { "@context": "https://schema.org", "@graph": [person, website] };
}

export function serializeStructuredData(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
