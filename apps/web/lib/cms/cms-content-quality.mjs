const LOCALES=Object.freeze(["ar","en","ru"]);
const REQUIRED=Object.freeze(["title","summary","body"]);
const OPTIONAL=Object.freeze(["seoTitle","seoDescription"]);
const asText=value=>typeof value==="string"?value.trim():"";
const issue=(code,field,severity,locale)=>Object.freeze({code,field,severity,locale});
export function evaluateCmsContentQuality(document){
 if(!document||typeof document!=="object"||typeof document.id!=="string"||!document.translations||typeof document.translations!=="object")throw new TypeError("A CMS document with localized translations is required.");
 const locales=LOCALES.map(locale=>{
  const translation=document.translations[locale]??{};
  const issues=[];
  for(const field of REQUIRED)if(!asText(translation[field]))issues.push(issue("missing_"+field,field,"blocker",locale));
  for(const field of OPTIONAL)if(!asText(translation[field]))issues.push(issue("missing_"+(field==="seoTitle"?"seo_title":"seo_description"),field,"warning",locale));
  if(asText(translation.title).length>60)issues.push(issue("title_too_long","title","warning",locale));
  if(asText(translation.summary).length>0&&asText(translation.summary).length<35)issues.push(issue("summary_too_short","summary","warning",locale));
  if(asText(translation.body).length>0&&asText(translation.body).length<80)issues.push(issue("body_too_short","body","warning",locale));
  const completed=[...REQUIRED,...OPTIONAL].filter(field=>asText(translation[field])).length;
  const score=Math.round(completed/5*100);
  return Object.freeze({locale,score:Math.max(0,score),ready:!issues.some(item=>item.severity==="blocker"),issues:Object.freeze(issues)});
 });
 const globalIssues=[];
 if(document.coverImage&&(!asText(document.coverImage.alt)||asText(document.coverImage.alt).length>300))globalIssues.push(issue("cover_alt_missing","coverImage.alt","blocker",null));
 if(!Array.isArray(document.tags)||document.tags.length===0)globalIssues.push(issue("tags_missing","tags","warning",null));
 const issues=Object.freeze([...locales.flatMap(item=>item.issues),...globalIssues]);
 return Object.freeze({ready:locales.every(item=>item.ready)&&!globalIssues.some(item=>item.severity==="blocker"),locales:Object.freeze(locales),issues,blockerCount:issues.filter(item=>item.severity==="blocker").length,warningCount:issues.filter(item=>item.severity==="warning").length});
}


/** Deterministic, read-only editorial triage for the local CMS workspace. */
export function buildCmsContentQualityQueue(documents, locale = "en") {
 if (!Array.isArray(documents)) throw new TypeError("CMS documents must be an array.");
 if (!["ar","en","ru"].includes(locale)) throw new TypeError("A supported locale is required.");
 return documents.filter(document => document && document.status !== "archived").map(document => {
  const report=evaluateCmsContentQuality(document);
  const averageScore=Math.round(report.locales.reduce((sum,item)=>sum+item.score,0)/Math.max(1,report.locales.length));
  return Object.freeze({documentId:document.id,slug:document.slug??document.id,title:document.translations?.[locale]?.title||document.translations?.en?.title||document.translations?.ar?.title||document.translations?.ru?.title||document.slug||document.id,status:document.status??"draft",blockerCount:report.blockerCount,warningCount:report.warningCount,averageScore,missingLocales:Object.freeze(report.locales.filter(item=>!item.ready).map(item=>item.locale)),issueCodes:Object.freeze(report.issues.map(item=>item.code)),updatedAt:document.updatedAt??""});
 }).filter(item=>item.blockerCount>0||item.warningCount>0)
 .sort((a,b)=>b.blockerCount-a.blockerCount||b.warningCount-a.warningCount||a.averageScore-b.averageScore||b.updatedAt.localeCompare(a.updatedAt)||a.documentId.localeCompare(b.documentId));
}
