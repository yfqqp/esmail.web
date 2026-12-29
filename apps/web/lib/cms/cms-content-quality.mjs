const LOCALES=Object.freeze(["ar","en","ru"]);
const REQUIRED=Object.freeze(["title","summary","body"]);
const OPTIONAL=Object.freeze(["seoTitle","seoDescription"]);
const asText=value=>typeof value==="string"?value.trim():"";
const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const normalizeEditorialText=value=>asText(value).normalize("NFKC").normalize("NFC").replace(/\s+/gu," ").trim();
const issue=(code,field,severity,locale)=>Object.freeze({code,field,severity,locale});
function isSafeMarkdownDestination(value) {
 if (typeof value !== "string" || !value || value.length > 2048 || /[\u0000-\u0020\u007f]/u.test(value)) return false;
 if (value.startsWith("//")) return false;
 if (/^(?:javascript|data|vbscript):/iu.test(value)) return false;
 if (/^(?:mailto|tel):/iu.test(value)) return true;
 try {
  const url = new URL(value, "https://qamariya.invalid/");
  if (url.protocol !== "https:" || url.username || url.password) return false;
  return url.origin === "https://qamariya.invalid" || /^https:\/\//iu.test(value);
 } catch { return false; }
}
function assertCmsDocument(document){
 if(!isRecord(document)||typeof document.id!=="string"||!document.id.trim()||document.id.length>128||!isRecord(document.translations))throw new TypeError("A CMS document with a valid ID and localized translations is required.");
 for(const key of Object.keys(document.translations))if(!LOCALES.includes(key))throw new TypeError("CMS translations only support ar, en and ru.");
 for(const locale of LOCALES){
  const translation=document.translations[locale];
  if(translation!==undefined&&translation!==null&&!isRecord(translation))throw new TypeError("CMS locale translations must be plain objects.");
 }
}
function assertCmsDocuments(documents){
 if(!Array.isArray(documents))throw new TypeError("CMS documents must be an array.");
 if(documents.length>10000)throw new RangeError("CMS quality analysis is limited to 10,000 documents per run.");
 const ids=new Set();
 for(const document of documents){
  assertCmsDocument(document);
  if(ids.has(document.id))throw new TypeError("CMS quality analysis requires unique document IDs.");
  ids.add(document.id);
 }
}
export function evaluateCmsContentQuality(document){
 assertCmsDocument(document);
 const locales=LOCALES.map(locale=>{
  const translation=document.translations[locale]??{};
  const issues=[];
  for(const field of REQUIRED)if(!asText(translation[field]))issues.push(issue("missing_"+field,field,"blocker",locale));
  for(const field of OPTIONAL)if(!asText(translation[field]))issues.push(issue("missing_"+(field==="seoTitle"?"seo_title":"seo_description"),field,"warning",locale));
  if(asText(translation.title).length>60)issues.push(issue("title_too_long","title","warning",locale));
  if(asText(translation.seoTitle).length>60)issues.push(issue("seo_title_too_long","seoTitle","warning",locale));
  if(asText(translation.seoDescription).length>160)issues.push(issue("seo_description_too_long","seoDescription","warning",locale));
  if(asText(translation.summary).length>0&&asText(translation.summary).length<35)issues.push(issue("summary_too_short","summary","warning",locale));
  if(asText(translation.body).length>0&&asText(translation.body).length<80)issues.push(issue("body_too_short","body","warning",locale));
  const inlineImageTokens=[...asText(translation.body).matchAll(/!\\[([^\\]\\n]*)\\]\\(([^)\\s]+)(?:\\s+"[^"]*")?\\)/g)];
  if(inlineImageTokens.some(match=>!asText(match[1])||asText(match[1]).length>300))issues.push(issue("inline_image_alt_missing","body","blocker",locale));
  const hasUnsafeInlineImage=inlineImageTokens.some(match=>{
   try{
    const url=new URL(match[2]);
    return url.protocol!=="https:"||!url.hostname||Boolean(url.username||url.password)||url.href.length>2048;
   }catch{return true;}
  });
  if(hasUnsafeInlineImage)issues.push(issue("inline_image_url_invalid","body","blocker",locale));
  const markdownBody=asText(translation.body);
  const markdownDestinations=[...markdownBody.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/gu)].filter(match=>match.index===0||markdownBody[match.index-1]!=="!");
  if(markdownDestinations.some(match=>!isSafeMarkdownDestination(match[1])))issues.push(issue("inline_link_url_invalid","body","blocker",locale));
  const completed=[...REQUIRED,...OPTIONAL].filter(field=>asText(translation[field])).length;
  const blockerPenalty=issues.filter(item=>item.severity==="blocker").length*15;
  const warningPenalty=issues.filter(item=>item.severity==="warning").length*3;
  const score=Math.max(0,Math.round(completed/5*100)-blockerPenalty-warningPenalty);
  return Object.freeze({locale,score:Math.max(0,score),ready:!issues.some(item=>item.severity==="blocker"),issues:Object.freeze(issues)});
 });
 const globalIssues=[];
 if(document.coverImage!==undefined&&document.coverImage!==null&&(!isRecord(document.coverImage)||!asText(document.coverImage.alt)||asText(document.coverImage.alt).length>300))globalIssues.push(issue("cover_alt_missing","coverImage.alt","blocker",null));
 if(document.tags===undefined||document.tags===null||Array.isArray(document.tags)&&document.tags.length===0)globalIssues.push(issue("tags_missing","tags","warning",null));
 else if(!Array.isArray(document.tags)||document.tags.length>30||document.tags.some(tag=>typeof tag!=="string"||!asText(tag)||asText(tag).length>40))globalIssues.push(issue("invalid_tags","tags","blocker",null));
 else if(new Set(document.tags.map(normalizeEditorialText).map(value=>value.toLocaleLowerCase("en"))).size!==document.tags.length)globalIssues.push(issue("duplicate_tags","tags","warning",null));
 const issues=Object.freeze([...locales.flatMap(item=>item.issues),...globalIssues]);
 return Object.freeze({ready:locales.every(item=>item.ready)&&!globalIssues.some(item=>item.severity==="blocker"),locales:Object.freeze(locales),issues,blockerCount:issues.filter(item=>item.severity==="blocker").length,warningCount:issues.filter(item=>item.severity==="warning").length});
}


/** Find duplicate localized titles within the supplied, currently loaded dataset. */
function findDuplicateTitleGroups(documents) {
 const groups = new Map();
 for (const document of documents) {
  const type = typeof document.type === "string" ? document.type : "unknown";
  for (const language of LOCALES) {
   const title = asText(document.translations?.[language]?.title);
   if (!title) continue;
   const normalized = normalizeEditorialText(title).toLocaleLowerCase(language);
   const key = JSON.stringify([type, language, normalized]);
   const group = groups.get(key) ?? { type, locale: language, title, documentIds: [] };
   group.documentIds.push(document.id);
   groups.set(key, group);
  }
 }
 return [...groups.values()]
  .filter(group => group.documentIds.length > 1)
  .map(group => Object.freeze({ ...group, documentIds: Object.freeze([...new Set(group.documentIds)].sort()) }))
  .sort((a,b) => a.locale.localeCompare(b.locale) || a.type.localeCompare(b.type) || a.title.localeCompare(b.title));
}


/** Find route collisions for same-type content using normalized slugs. */
function findDuplicateSlugGroups(documents) {
 const groups = new Map();
 for (const document of documents) {
  const slug = asText(document.slug);
  if (!slug) continue;
  const type = typeof document.type === "string" ? document.type : "unknown";
  const normalized = normalizeEditorialText(slug).replace(/\s+/gu, "-").toLocaleLowerCase("en");
  const key = JSON.stringify([type, normalized]);
  const group = groups.get(key) ?? { type, slug, documentIds: [] };
  group.documentIds.push(document.id);
  groups.set(key, group);
 }
 return [...groups.values()].filter(group => group.documentIds.length > 1)
  .map(group => Object.freeze({ ...group, documentIds: Object.freeze([...new Set(group.documentIds)].sort()) }))
  .sort((a,b) => a.type.localeCompare(b.type) || a.slug.localeCompare(b.slug));
}

/** Deterministic, read-only editorial triage for the local CMS workspace. */
export function buildCmsContentQualityQueue(documents, locale = "en") {
 assertCmsDocuments(documents);
 if (!LOCALES.includes(locale)) throw new TypeError("A supported locale is required.");
 const active = documents.filter(document => document && document.status !== "archived");
 const duplicateGroups = findDuplicateTitleGroups(active);
 const duplicateSlugGroups = findDuplicateSlugGroups(active);
 const duplicateByDocument = new Map();
 for (const group of duplicateGroups) for (const id of group.documentIds) {
  const entries = duplicateByDocument.get(id) ?? [];
  entries.push(group);
  duplicateByDocument.set(id, entries);
 }
 for (const group of duplicateSlugGroups) for (const id of group.documentIds) { const entries=duplicateByDocument.get(id)??[]; entries.push({kind:"slug"}); duplicateByDocument.set(id,entries); }
 return active.map(document => {
  const report=evaluateCmsContentQuality(document);
  const duplicateIssues=(duplicateByDocument.get(document.id)??[]).map(group=>group.kind==="slug"?issue("duplicate_slug","slug","warning",null):issue("duplicate_title","title","warning",group.locale));
  const allIssues=[...report.issues,...duplicateIssues];
  const averageScore=Math.round(report.locales.reduce((sum,item)=>sum+item.score,0)/Math.max(1,report.locales.length));
  return Object.freeze({documentId:document.id,type:typeof document.type==="string"?document.type:"unknown",slug:document.slug??document.id,title:document.translations?.[locale]?.title||document.translations?.en?.title||document.translations?.ar?.title||document.translations?.ru?.title||document.slug||document.id,status:document.status??"draft",blockerCount:report.blockerCount,warningCount:allIssues.filter(item=>item.severity==="warning").length,averageScore,missingLocales:Object.freeze(report.locales.filter(item=>!item.ready).map(item=>item.locale)),issueCodes:Object.freeze([...new Set(allIssues.map(item=>item.code))]),issues:Object.freeze(allIssues),updatedAt:document.updatedAt??""});
 }).filter(item => item.blockerCount>0||item.warningCount>0)
 .sort((a,b)=>b.blockerCount-a.blockerCount||b.warningCount-a.warningCount||a.averageScore-b.averageScore||b.updatedAt.localeCompare(a.updatedAt)||a.documentId.localeCompare(b.documentId));
}


/** Filter editorial triage results without mutating the source queue. */
export function filterCmsContentQualityQueue(queue, { filter = "all", query = "" } = {}) {
 if (!Array.isArray(queue)) throw new TypeError("CMS quality queue must be an array.");
 if (!["all","blocked","warnings","duplicates"].includes(filter)) throw new TypeError("Unsupported CMS quality queue filter.");
 if (typeof query !== "string") throw new TypeError("CMS quality queue search must be text.");
 const needle=normalizeEditorialText(query).toLocaleLowerCase();
 return queue.filter(item => {
  if (filter==="blocked" && item.blockerCount===0) return false;
  if (filter==="warnings" && (item.blockerCount>0 || item.warningCount===0)) return false;
  if (filter==="duplicates" && !(item.issueCodes??[]).some(code=>code==="duplicate_title"||code==="duplicate_slug")) return false;
  if (!needle) return true;
  return [item.title,item.slug,item.documentId,...(item.issueCodes??[]),...(item.issues??[]).flatMap(finding=>[finding.field,finding.locale,finding.severity])].some(value=>normalizeEditorialText(value).toLocaleLowerCase().includes(needle));
 });
}

/** Aggregate the triage queue into stable dashboard counters. */
export function summarizeCmsContentQualityQueue(queue) {
 if (!Array.isArray(queue)) throw new TypeError("CMS quality queue must be an array.");
 const summary={total:queue.length,blocked:0,warningsOnly:0,averageScore:0,missingByLocale:{ar:0,en:0,ru:0}};
 for (const item of queue) {
  if (item.blockerCount>0) summary.blocked+=1;
  else if (item.warningCount>0) summary.warningsOnly+=1;
  for (const locale of item.missingLocales??[]) if (Object.hasOwn(summary.missingByLocale,locale)) summary.missingByLocale[locale]+=1;
 }
 summary.averageScore=queue.length?Math.round(queue.reduce((sum,item)=>sum+item.averageScore,0)/queue.length):0;
 return Object.freeze({...summary,missingByLocale:Object.freeze(summary.missingByLocale)});
}




/** Build a complete, deterministic audit snapshot across the supplied CMS documents. */
export function buildCmsContentQualityReport(documents, locale = "en") {
 assertCmsDocuments(documents);
 if (!LOCALES.includes(locale)) throw new TypeError("A supported locale is required.");
 const active = documents.filter(document => document && document.status !== "archived");
 const duplicateTitleGroups = findDuplicateTitleGroups(active);
 const duplicateSlugGroups = findDuplicateSlugGroups(active);
 const duplicateByDocument = new Map();
 for (const group of duplicateTitleGroups) for (const id of group.documentIds) {
  const entries = duplicateByDocument.get(id) ?? [];
  entries.push(group);
  duplicateByDocument.set(id, entries);
 }
 for (const group of duplicateSlugGroups) for (const id of group.documentIds) { const entries=duplicateByDocument.get(id)??[]; entries.push({kind:"slug"}); duplicateByDocument.set(id,entries); }
 const items = active.map(document => {
  const base = evaluateCmsContentQuality(document);
  const duplicateIssues = (duplicateByDocument.get(document.id) ?? []).map(group =>
   group.kind === "slug" ? issue("duplicate_slug", "slug", "warning", null) : issue("duplicate_title", "title", "warning", group.locale));
  const issues = [...base.issues, ...duplicateIssues];
  const blockerCount = issues.filter(item => item.severity === "blocker").length;
  const warningCount = issues.filter(item => item.severity === "warning").length;
  const averageScore = Math.round(base.locales.reduce((sum,item) => sum + item.score, 0) / Math.max(1,base.locales.length));
  return Object.freeze({
   documentId: document.id,
   type: typeof document.type === "string" ? document.type : "unknown",
   slug: document.slug ?? document.id,
   title: document.translations?.[locale]?.title || document.translations?.en?.title || document.translations?.ar?.title || document.translations?.ru?.title || document.slug || document.id,
   status: document.status ?? "draft",
   ready: blockerCount === 0,
   blockerCount,
   warningCount,
   averageScore,
   missingLocales: Object.freeze(base.locales.filter(item => !item.ready).map(item => item.locale)),
   issues: Object.freeze(issues),
   updatedAt: document.updatedAt ?? ""
  });
 }).sort((a,b) => b.blockerCount-a.blockerCount || b.warningCount-a.warningCount || a.averageScore-b.averageScore || b.updatedAt.localeCompare(a.updatedAt) || String(a.documentId).localeCompare(String(b.documentId)));
 const summary = {
  total: items.length,
  ready: items.filter(item => item.ready).length,
  blocked: items.filter(item => item.blockerCount > 0).length,
  warningsOnly: items.filter(item => item.blockerCount === 0 && item.warningCount > 0).length,
  averageScore: items.length ? Math.round(items.reduce((sum,item) => sum + item.averageScore,0) / items.length) : 0,
  readinessRate: items.length ? Math.round(items.filter(item => item.ready).length / items.length * 100) : 0,
  missingByLocale: { ar: 0, en: 0, ru: 0 },
  byStatus: {},
  byType: {},
  duplicateTitleGroups: duplicateTitleGroups.length,
  duplicateSlugGroups: duplicateSlugGroups.length
 };
 const issueCounts = new Map();
 const statusCounts = new Map();
 const typeCounts = new Map();
 for (const item of items) {
  statusCounts.set(item.status, (statusCounts.get(item.status) ?? 0) + 1);
  typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
  for (const language of item.missingLocales) summary.missingByLocale[language] += 1;
  for (const finding of item.issues) issueCounts.set(finding.code, (issueCounts.get(finding.code) ?? 0) + 1);
 }
 summary.byStatus = Object.fromEntries([...statusCounts].sort(([a],[b]) => a.localeCompare(b)));
 summary.byType = Object.fromEntries([...typeCounts].sort(([a],[b]) => a.localeCompare(b)));
 const topIssues = [...issueCounts].map(([code,count]) => Object.freeze({code,count}))
  .sort((a,b) => b.count-a.count || a.code.localeCompare(b.code));
 return Object.freeze({
  schemaVersion: 1,
  locale,
  summary: Object.freeze({
   ...summary,
   missingByLocale: Object.freeze(summary.missingByLocale),
   byStatus: Object.freeze(summary.byStatus),
   byType: Object.freeze(summary.byType)
  }),
  topIssues: Object.freeze(topIssues),
  duplicateTitleGroups: Object.freeze(duplicateTitleGroups),
  duplicateSlugGroups: Object.freeze(duplicateSlugGroups),
  items: Object.freeze(items)
 });
}

/** Serialize a quality audit snapshot as portable, stable JSON. */
export function serializeCmsContentQualityReport(report) {
 if (!report || report.schemaVersion !== 1 || !report.summary || !Array.isArray(report.items) || !Array.isArray(report.topIssues) || !Array.isArray(report.duplicateTitleGroups) || !Array.isArray(report.duplicateSlugGroups)) {
  throw new TypeError("A valid CMS content quality report is required.");
 }
 return JSON.stringify(report, null, 2);
}

const csvCell=value=>{
 const raw=Array.isArray(value)?value.join("; "):String(value??"");
 const safe=/^\s*[=+\-@]/.test(raw)?"'"+raw:raw;
 return '"'+safe.replace(/"/g,'""')+'"';
};
/** Serialize the editorial queue as spreadsheet-safe UTF-8 CSV. */
export function serializeCmsContentQualityQueueCsv(queue) {
 if (!Array.isArray(queue)) throw new TypeError("CMS quality queue must be an array.");
 const columns=["documentId","type","slug","title","status","blockerCount","warningCount","averageScore","missingLocales","issueCodes","issueDetails","updatedAt"];
 return "\uFEFF"+[columns.map(csvCell).join(","),...queue.map(item=>columns.map(key=>csvCell(key==="issueDetails"?(item.issues??[]).map(finding=>`${finding.locale??"global"}:${finding.field}:${finding.severity}:${finding.code}`).join(" | "):item[key])).join(","))].join("\r\n")+"\r\n";
}
/** Export the full audit, including readiness and issue codes, as spreadsheet-safe CSV. */
export function serializeCmsContentQualityReportCsv(report) {
 if(!report||report.schemaVersion!==1||!Array.isArray(report.items))throw new TypeError("A valid CMS content quality report is required.");
 const columns=["documentId","type","slug","title","status","ready","blockerCount","warningCount","averageScore","missingLocales","issueCodes","issueDetails","updatedAt"];
 const rows=report.items.map(item=>[
  item.documentId,item.type,item.slug,item.title,item.status,item.ready,item.blockerCount,item.warningCount,item.averageScore,
  item.missingLocales,[...new Set((item.issues??[]).map(finding=>finding.code))],(item.issues??[]).map(finding=>`${finding.locale??"global"}:${finding.field}:${finding.severity}:${finding.code}`).join(" | "),item.updatedAt
 ]);
 return "\uFEFF"+[columns.map(csvCell).join(","),...rows.map(row=>row.map(csvCell).join(","))].join("\r\n")+"\r\n";
}
