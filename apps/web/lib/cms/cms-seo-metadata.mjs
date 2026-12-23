import { validateContentDocument } from "./content-schema.mjs";
const LOCALES = ["ar", "en", "ru"];
const isRecord = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function baseUrl(value) {
 if(typeof value!=="string"||value.trim()!==value||value.length>2048) throw new TypeError("A valid canonical site URL is required.");
 let url; try{url=new URL(value)}catch{throw new TypeError("The canonical site URL must be absolute.")}
 const local=url.protocol==="http:"&&["localhost","127.0.0.1"].includes(url.hostname);
 if((!local&&url.protocol!=="https:")||url.username||url.password||url.search||url.hash) throw new TypeError("The canonical site URL must use HTTPS and cannot contain credentials, query or fragment.");
 url.pathname=url.pathname.replace(/\/+$/,""); return url;
}
function canonicalPath(value,locale) {
 if(typeof value!=="string"||value.length>512||!value.startsWith("/")||value.startsWith("//")||/[\\\u0000-\u0020\u007f?#]/.test(value)||/%(?:2f|5c)/i.test(value)) throw new TypeError("A safe locale-prefixed canonical path is required.");
 let decoded; try{decoded=decodeURIComponent(value)}catch{throw new TypeError("Canonical path encoding is invalid.")}
 if(decoded.split("/").some(p=>p==="."||p==="..")||!(decoded==="/"+locale||decoded.startsWith("/"+locale+"/"))) throw new TypeError("Canonical path must remain inside the selected locale.");
 return value.replace(/\/$/,"")||"/"+locale;
}
export function createCmsSeoMetadata(document,locale,pathValue,siteUrl) {
 if(!isRecord(document)||document.status!=="published") throw new TypeError("Only published CMS documents can produce indexable metadata.");
 if(!LOCALES.includes(locale)) throw new TypeError("Unsupported metadata locale.");
 const issues=validateContentDocument(document);
 if(issues.length){const e=new TypeError("CMS document failed validation; SEO metadata was not generated.");e.code="CMS_SEO_DOCUMENT_INVALID";e.issues=issues;throw e;}
 const t=document.translations[locale]; if(!isRecord(t)) throw new TypeError("The requested locale has no published translation.");
 const base=baseUrl(siteUrl), path=canonicalPath(pathValue,locale), canonical=new URL(path,base).toString();
 const title=(t.seoTitle||t.title).trim(), description=(t.seoDescription||t.summary).trim(), suffix=path.slice(("/"+locale).length), languages={};
 for(const l of LOCALES) if(isRecord(document.translations[l])) languages[l]=new URL("/"+l+suffix,base).toString();
 if(languages.en) languages["x-default"]=languages.en;
 const image=document.coverImage?.url?new URL(document.coverImage.url,base).toString():undefined;
 const result={title,description,alternates:{canonical,languages},robots:{index:true,follow:true,googleBot:{index:true,follow:true,"max-image-preview":"large"}},openGraph:{type:document.type==="article"?"article":"website",url:canonical,title,description,siteName:"QAMARIYA",locale:locale==="ar"?"ar_SA":locale==="ru"?"ru_RU":"en_US"},twitter:{card:image?"summary_large_image":"summary",title,description}};
 if(image){result.openGraph.images=[{url:image,alt:document.coverImage.alt}];result.twitter.images=[image];}
 if(document.type==="article"&&document.publishedAt) result.openGraph.publishedTime=document.publishedAt;
 return result;
}


const PUBLIC_ROUTE_SEGMENTS = Object.freeze({
  page: "pages",
  project: "projects",
  experience: "experience",
  achievement: "achievements",
  article: "articles"
});

/**
 * Build indexable metadata from the already-sanitized public API DTO.
 * This boundary intentionally accepts no editor-only fields or unpublished records.
 */
export function createCmsPublicSeoMetadata(item, locale, siteUrl) {
  if (!isRecord(item) || item.status !== undefined && item.status !== "published") {
    throw new TypeError("Only a published public CMS item can produce SEO metadata.");
  }
  if (!LOCALES.includes(locale)) throw new TypeError("Unsupported metadata locale.");
  const segment = PUBLIC_ROUTE_SEGMENTS[item.type];
  if (!segment || typeof item.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug) || item.slug.length > 120) {
    throw new TypeError("A valid published CMS type and slug are required.");
  }
  for (const field of ["title", "summary", "seoTitle", "seoDescription"]) {
    if (typeof item[field] !== "string" || item[field].length > (field === "title" ? 90 : field === "summary" ? 180 : field === "seoTitle" ? 60 : 160)) {
      throw new TypeError("Public CMS metadata fields are invalid.");
    }
  }
  if (!(item.coverImage === null || typeof item.coverImage === "string")) {
    throw new TypeError("Public CMS cover image must be a safe URL or null.");
  }
  if (item.coverImage !== null && !isSafePublicImageUrl(item.coverImage)) {
    throw new TypeError("Public CMS cover image URL is unsafe.");
  }
  const base = baseUrl(siteUrl);
  const path = "/" + locale + "/" + segment + "/" + item.slug;
  const canonical = new URL(canonicalPath(path, locale), base).toString();
  const languages = Object.fromEntries(LOCALES.map((code) => [code, new URL("/" + code + "/" + segment + "/" + item.slug, base).toString()]));
  languages["x-default"] = languages.en;
  const title = (item.seoTitle || item.title).trim();
  const description = (item.seoDescription || item.summary).trim();
  const image = item.coverImage ? new URL(item.coverImage, base).toString() : undefined;
  const metadata = {
    title,
    description,
    alternates: { canonical, languages },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    openGraph: {
      type: item.type === "article" ? "article" : "website",
      url: canonical,
      title,
      description,
      siteName: "QAMARIYA",
      locale: locale === "ar" ? "ar_SA" : locale === "ru" ? "ru_RU" : "en_US"
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description }
  };
  if (image) {
    metadata.openGraph.images = [{ url: image }];
    metadata.twitter.images = [image];
  }
  if (item.type === "article" && typeof item.publishedAt === "string" && !Number.isNaN(Date.parse(item.publishedAt))) {
    metadata.openGraph.publishedTime = item.publishedAt;
  }
  return metadata;
}

function isSafePublicImageUrl(value) {
  if (typeof value !== "string" || value.length > 2048 || value.trim() !== value || value.includes("\\\\") || /[\u0000-\u0020\u007f]/.test(value) || value.startsWith("//")) return false;
  if (value.startsWith("/")) {
    if (/%(?:2f|5c)/i.test(value)) return false;
    try { return !decodeURIComponent(value).split("/").some(part => part === "." || part === ".."); } catch { return false; }
  }
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}
