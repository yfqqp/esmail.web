const LOCALES = Object.freeze(["ar", "en", "ru"]);
const DEFAULT_IMAGE = "assets/brand/og-image.png";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const CONTROL_CHARS = /[\u0000-\u0020\u007f]/;

function siteBase(value) {
  if (typeof value !== "string" || value.trim() !== value || !value) throw new TypeError("A valid site URL is required.");
  let parsed;
  try { parsed = new URL(value); } catch { throw new TypeError("Site URL must be absolute."); }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) throw new TypeError("Site URL cannot contain credentials, query or fragment.");
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && LOCAL_HOSTS.has(parsed.hostname))) throw new TypeError("Site URL must use HTTPS outside localhost.");
  const path = parsed.pathname.replace(/\/+$/, "");
  if (path.split("/").some(part => part === "." || part === "..") || path.includes("\\")) throw new TypeError("Site URL base path is invalid.");
  return parsed.origin + path;
}

function pagePath(value, locale) {
  if (typeof value !== "string" || value.includes("\\") || value.includes("?") || value.includes("#") || CONTROL_CHARS.test(value)) throw new TypeError("Static page path is invalid.");
  const pattern = new RegExp("^/" + locale + "(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*$");
  if (!pattern.test(value) || value.split("/").some(part => part === "." || part === "..")) throw new TypeError("Static page path must belong to its locale.");
  return value;
}

function imageUrl(value, base) {
  if (typeof value !== "string" || !value || value.trim() !== value || value.includes("\\") || CONTROL_CHARS.test(value) || value.startsWith("//") || /%(?:2e|2f|5c)/i.test(value)) {
    throw new TypeError("Social image URL is invalid.");
  }
  const absolute = /^[a-z][a-z0-9+.-]*:/i.test(value);
  if (!absolute) {
    const rawPath = value.split(/[?#]/, 1)[0].replace(/^\/+/, "");
    for (const rawSegment of rawPath.split("/")) {
      let segment;
      try { segment = decodeURIComponent(rawSegment); } catch { throw new TypeError("Social image path is invalid."); }
      if (segment === "." || segment === ".." || segment.includes("/") || segment.includes("\\")) throw new TypeError("Social image path is invalid.");
    }
  }
  let parsed;
  try {
    parsed = absolute ? new URL(value) : new URL(value.replace(/^\/+/, ""), base + "/");
  } catch {
    throw new TypeError("Social image URL is invalid.");
  }
  if ((parsed.protocol !== "https:" && !(parsed.protocol === "http:" && LOCAL_HOSTS.has(parsed.hostname))) || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new TypeError("Social image URL must be a safe HTTP(S) URL.");
  }
  return parsed.toString();
}

/** Build consistent localized metadata while preserving GitHub Pages base paths. */
export function createStaticPageMetadata({
  locale,
  path,
  title,
  description,
  siteUrl,
  type = "website",
  image = DEFAULT_IMAGE,
  indexingAllowed = true
} = {}) {
  if (!LOCALES.includes(locale)) throw new TypeError("Unsupported static metadata locale.");
  if (typeof title !== "string" || !title.trim() || title.length > 180) throw new TypeError("Static metadata title is invalid.");
  if (typeof description !== "string" || !description.trim() || description.length > 320) throw new TypeError("Static metadata description is invalid.");
  if (!["website", "article", "profile"].includes(type)) throw new TypeError("Static metadata Open Graph type is invalid.");
  if (typeof indexingAllowed !== "boolean") throw new TypeError("Indexing policy must be explicit.");
  const base = siteBase(siteUrl);
  const localPath = pagePath(path, locale);
  const suffix = localPath.slice(locale.length + 1);
  const canonical = base + localPath;
  const languages = Object.fromEntries(LOCALES.map(code => [code, base + "/" + code + suffix]));
  languages["x-default"] = languages.en;
  const socialImage = image === null ? undefined : imageUrl(image, base);
  const robots = {
    index: indexingAllowed,
    follow: indexingAllowed,
    googleBot: { index: indexingAllowed, follow: indexingAllowed, "max-image-preview": "large" }
  };
  const metadata = {
    title: title.trim(),
    description: description.trim(),
    alternates: { canonical, languages },
    robots,
    openGraph: {
      type,
      url: canonical,
      title: title.trim(),
      description: description.trim(),
      siteName: "QAMARIYA",
      locale: locale === "ar" ? "ar_SA" : locale === "ru" ? "ru_RU" : "en_US"
    },
    twitter: { card: socialImage ? "summary_large_image" : "summary", title: title.trim(), description: description.trim() }
  };
  if (socialImage) {
    metadata.openGraph.images = [{ url: socialImage, width: 1200, height: 630, alt: "QAMARIYA — Esmail Almekhlafi" }];
    metadata.twitter.images = [socialImage];
  }
  return metadata;
}
