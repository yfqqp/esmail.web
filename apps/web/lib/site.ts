const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yfqqp.github.io/esmail.web";

function normalizeSiteUrl(value: string): string {
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS outside localhost.");
  }
  return parsed.toString().replace(/\\/$/, "");
}

export const siteUrl = normalizeSiteUrl(configuredSiteUrl);
