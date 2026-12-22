const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yfqqp.github.io/esmail.web";

export const siteUrl = configuredSiteUrl.replace(/\/$/, "");
