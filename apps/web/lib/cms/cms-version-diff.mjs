const LOCALES=Object.freeze(["ar","en","ru"]);
const FIELDS=Object.freeze(["title","summary","body","seoTitle","seoDescription"]);
const LABELS=Object.freeze({title:"Title",summary:"Summary",body:"Body",seoTitle:"SEO title",seoDescription:"SEO description",slug:"Slug",type:"Content type",status:"Status",tags:"Tags",coverImage:"Cover image"});
const stable=value=>{if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+stable(value[key])).join(",")+"}";return JSON.stringify(value);};
function makeChange(path,label,before,after,locale){const kind=before===undefined?"added":after===undefined?"removed":"changed";return Object.freeze({path,label,before:before===undefined?"":typeof before==="string"?before:stable(before),after:after===undefined?"":typeof after==="string"?after:stable(after),locale,kind});}
export function compareCmsVersions(current,previous){
 if(!current||!previous||typeof current!=="object"||typeof previous!=="object"||current.id!==previous.id)throw new TypeError("Two versions of the same CMS document are required.");
 const changes=[];
 for(const field of ["slug","type","status","tags","coverImage"])if(stable(current[field])!==stable(previous[field]))changes.push(makeChange(field,LABELS[field],previous[field],current[field]));
 for(const locale of LOCALES){const before=previous.translations?.[locale]??{};const after=current.translations?.[locale]??{};for(const field of FIELDS)if(before[field]!==after[field])changes.push(makeChange("translations."+locale+"."+field,LABELS[field],before[field],after[field],locale));}
 return Object.freeze(changes);
}
