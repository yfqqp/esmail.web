const LOCALES=Object.freeze(["ar","en","ru"]);
const FIELDS=Object.freeze(["title","summary","body","seoTitle","seoDescription"]);
const LABELS=Object.freeze({
 en:{title:"Title",summary:"Summary",body:"Body",seoTitle:"SEO title",seoDescription:"SEO description",slug:"Slug",type:"Content type",status:"Status",tags:"Tags",coverImage:"Cover image",publishedAt:"Published at",publishedBy:"Published by"},
 ar:{title:"العنوان",summary:"الملخص",body:"المحتوى",seoTitle:"عنوان SEO",seoDescription:"وصف SEO",slug:"الرابط المختصر",type:"نوع المحتوى",status:"الحالة",tags:"الوسوم",coverImage:"صورة الغلاف",publishedAt:"تاريخ النشر",publishedBy:"ناشر المحتوى"},
 ru:{title:"Заголовок",summary:"Описание",body:"Содержание",seoTitle:"SEO-заголовок",seoDescription:"SEO-описание",slug:"Адрес",type:"Тип контента",status:"Статус",tags:"Теги",coverImage:"Обложка",publishedAt:"Дата публикации",publishedBy:"Автор публикации"}
});
const stable=value=>{if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+stable(value[key])).join(",")+"}";return JSON.stringify(value);};
function makeChange(path,label,before,after,locale){const kind=before===undefined?"added":after===undefined?"removed":"changed";return Object.freeze({path,label,before:before===undefined?"":typeof before==="string"?before:stable(before),after:after===undefined?"":typeof after==="string"?after:stable(after),locale,kind});}
export function compareCmsVersions(current,previous,locale="en"){
 if(!current||!previous||typeof current!=="object"||typeof previous!=="object"||current.id!==previous.id)throw new TypeError("Two versions of the same CMS document are required.");
 if(!LABELS[locale])throw new TypeError("A supported CMS locale is required for version comparison.");
 const labels=LABELS[locale],changes=[];
 for(const field of ["slug","type","status","tags","coverImage","publishedAt","publishedBy"])if(stable(current[field])!==stable(previous[field]))changes.push(makeChange(field,labels[field],previous[field],current[field]));
 for(const language of LOCALES){const before=previous.translations?.[language]??{};const after=current.translations?.[language]??{};for(const field of FIELDS)if(before[field]!==after[field])changes.push(makeChange("translations."+language+"."+field,labels[field],before[field],after[field],language));}
 return Object.freeze(changes);
}
