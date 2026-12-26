import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeSiteUrl } from "../lib/site-url.mjs";
import { achievementSlugs } from "../lib/achievements.mjs";
import { serializeStaticSitemapXml } from "../lib/static-sitemap.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, "../../..");
const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "https://yfqqp.github.io/esmail.web");
const siteUrl = normalizeSiteUrl(configuredUrl);
const xml = serializeStaticSitemapXml(siteUrl, achievementSlugs);
await writeFile(path.join(repositoryRoot, "sitemap.xml"), xml, "utf8");
process.stdout.write("Generated sitemap.xml with " + (xml.match(/<url>/g) ?? []).length + " localized static routes.\n");
