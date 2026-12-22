const SEARCH_DIACRITICS = /[\\u0300-\\u036f]/g;
const ARABIC_MARKS = /[\\u064B-\\u065F\\u0670\\u0640]/g;
export function normalizeProjectSearch(value) {
 return String(value ?? "").normalize("NFKD").replace(SEARCH_DIACRITICS,"").replace(ARABIC_MARKS,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ё/g,"е").toLocaleLowerCase().trim().replace(/\\s+/g," ");
}
export function filterProjects(items,options={}) {
 if(!Array.isArray(items)) throw new TypeError("Project items must be an array.");
 if(!options||typeof options!=="object"||Array.isArray(options)) throw new TypeError("Project search options must be an object.");
 const query=normalizeProjectSearch(options.query??""); const tokens=query?query.split(" "):[]; const category=typeof options.category==="string"?options.category:"all";
 return items.filter(project=>{
  if(!project||typeof project!=="object") return false;
  if(category!=="all"&&project.category!==category) return false;
  const searchable=normalizeProjectSearch([project.number,project.name,project.category,project.summary,project.challenge,project.approach,project.outcome,...(Array.isArray(project.tags)?project.tags:[])].filter(value=>typeof value==="string").join(" "));
  return tokens.every(token=>searchable.includes(token));
 });
}
