import { normalizeSiteUrl } from "./site-url.mjs";

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yfqqp.github.io/esmail.web";

export const siteUrl = normalizeSiteUrl(configuredSiteUrl);
