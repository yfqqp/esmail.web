import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "../../components/site-header";
import LegalFooterLinks from "../../components/legal-footer-links";
import ContactComposer from "../../components/contact-composer";
import { portfolio, type PortfolioLocale } from "../../../lib/portfolio";
import { siteUrl } from "../../../lib/site";
import { isIndexingAllowed } from "../../../lib/indexing-policy.mjs";
import { createStaticPageMetadata } from "../../../lib/static-page-metadata.mjs";

const email = "esmailll.safwan@gmail.com";
const github = "https://github.com/yfqqp";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!Object.hasOwn(portfolio, locale)) return {};
  const titles = { ar: "تواصل", en: "Contact", ru: "Контакты" };
  const descriptions = {
    ar: "تواصل مع إسماعيل المخلافي لمناقشة المشاريع والتعاون التقني.",
    en: "Contact Esmail Almekhlafi about projects and technical collaboration.",
    ru: "Свяжитесь с Исмаилом Аль-Мехляфи для обсуждения проектов и сотрудничества."
  };
  return createStaticPageMetadata({ locale: locale as PortfolioLocale, path: "/" + locale + "/contact", title: titles[locale as PortfolioLocale], description: descriptions[locale as PortfolioLocale], siteUrl, indexingAllowed: isIndexingAllowed() });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!Object.hasOwn(portfolio, raw)) notFound();
  const locale = raw as PortfolioLocale;
  const t = portfolio[locale];
  const nav = [[t.nav.home, "/" + locale], [t.nav.about, "/" + locale + "/about"], [t.nav.projects, "/" + locale + "/projects"], [t.nav.experience, "/" + locale + "/experience"]] as const;

  return <main id="main-content" tabIndex={-1} className="qam-page qam-contact-page">
    <SiteHeader locale={locale} nav={nav} />
    <section className="qam-contact-layout">
      <div className="qam-contact-copy">
        <p className="qam-eyebrow"><span />{t.contact.eyebrow}</p>
        <h1>{t.contact.title}</h1>
        <p className="qam-contact-intro">{t.contact.intro}</p>
        <p className="qam-contact-availability"><span aria-hidden="true" />{t.contact.availability}</p>
      </div>
      <div className="qam-contact-options">
        <a className="qam-contact-card" href={"mailto:" + email + "?subject=" + encodeURIComponent("QAMARIYA — project enquiry")}>
          <span className="qam-contact-number">01 / EMAIL</span><h2>{t.contact.emailLabel}</h2><p>{email}</p><strong>{t.contact.emailAction} ↗</strong>
        </a>
        <a className="qam-contact-card" href={github} target="_blank" rel="noreferrer">
          <span className="qam-contact-number">02 / GITHUB</span><h2>{t.contact.githubLabel}</h2><p>github.com/yfqqp</p><strong>{t.contact.githubAction} ↗</strong>
        </a>
      </div>
    </section>
    <ContactComposer locale={locale} />
    <aside className="qam-contact-note"><span>✳</span><p>{t.contact.response}</p></aside>
    <footer className="qam-footer"><span>© {new Date().getFullYear()} QAMARIYA</span><LegalFooterLinks locale={locale} /><nav aria-label={locale === "ar" ? "اكتشف المزيد" : locale === "ru" ? "Узнать больше" : "Explore more"} className="qam-related-links"><Link href={"/" + locale + "/projects"}>{t.nav.projects} ↗</Link><Link href={"/" + locale + "/experience"}>{t.nav.experience} ↗</Link><Link href={"/" + locale + "/about"}>{t.nav.about} ↗</Link><Link href={"/" + locale + "/articles"}>{locale === "ar" ? "المقالات" : locale === "ru" ? "Статьи" : "Articles"} ↗</Link><Link href={"/" + locale + "/social"}>{locale === "ar" ? "حساباتي" : locale === "ru" ? "Мои аккаунты" : "My links"} ↗</Link><Link href={"/" + locale + "/brand"}>{locale === "ar" ? "هوية قمرية" : locale === "ru" ? "Фирменный стиль" : "Brand identity"} ↗</Link></nav></footer>
  </main>;
}
