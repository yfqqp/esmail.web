# QAMARIYA public legal pages — review notes

The public site now provides localized privacy and terms pages at:

- `/[locale]/legal/privacy`
- `/[locale]/legal/terms`

Supported locales are Arabic (`ar`), English (`en`) and Russian (`ru`). The page content is maintained in `apps/web/app/[locale]/legal/[document]/page.tsx`; the reusable footer navigation is in `apps/web/app/components/legal-footer-links.tsx`.

## Current implementation facts reflected in the privacy page

- The public contact composer creates a `mailto:` draft in the visitor's email application. It does not POST the form to the QAMARIYA application or persist the form fields.
- The public site does not currently implement visitor accounts or a database-backed contact submission workflow.
- The site imports display fonts from Google Fonts.
- The public frontend does not currently include an analytics SDK or advertising tracker.
- Hosting and content-delivery infrastructure may process request metadata and security logs. Exact fields and retention periods depend on the active provider and its configuration.

These statements describe the current public frontend. They must be revisited whenever analytics, authentication, cookies, embedded media, server-side forms, mailing lists, or additional third-party services are introduced.

## Owner review required before production publication

- Confirm the actual production hosting, CDN, DNS, email and security providers, and link their applicable privacy notices where appropriate.
- Confirm whether Google Fonts should remain externally hosted or be self-hosted.
- Confirm the contact email address and the operational mailbox retention/deletion process.
- Confirm the jurisdictions and privacy laws that apply to the site operator and visitors. The current text deliberately avoids promising a particular statutory rights process or naming a governing jurisdiction.
- Have the privacy policy and terms reviewed for the operator's actual legal circumstances. These pages are a product-content baseline, not a substitute for jurisdiction-specific legal advice.
- Recheck the stated absence of analytics/tracking and the no-server-submission behaviour against the deployed build.
- Review intellectual-property ownership and third-party asset licences before publishing project media and certificates.

## Automated coverage

- The public route matrix checks both legal documents in all three locales.
- Browser tests check localized headings, document language and direction, canonical URLs, language alternates, section rendering and cross-links.
- Production smoke tests check HTTP 200, localized content, contact address, legal navigation and sitemap inclusion.
- The sitemap contains 30 localized routes after adding the six legal URLs.

Do not treat the pages as production-approved solely because automated checks pass. Owner review of the facts and applicable law remains a separate release requirement.
