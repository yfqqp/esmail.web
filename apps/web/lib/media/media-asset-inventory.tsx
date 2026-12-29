"use client";

import {useEffect,useState} from "react";

type Locale="ar"|"en"|"ru";
type Asset={publicId:string;secureUrl:string;mimeType:string;sizeBytes:number;width:number;height:number;version:number;folder:string;uploadedAt:string};
type Page={items:Asset[];nextCursor:string|null};
const copy={
 ar:{title:"الأصول الموثقة على Cloudinary",intro:"أصول رُفعت عبر QAMARIYA وتم التحقق منها وحفظ معرّفاتها في قاعدة البيانات. هذه القائمة لا تمثل كامل حساب Cloudinary.",scope:"جرد الأصول المسجلة فقط",refresh:"تحديث الجرد",more:"تحميل المزيد",loading:"جارٍ تحميل الأصول…",empty:"لا توجد أصول موثقة مسجلة بعد.",locked:"عرض الجرد يتطلب جلسة إدارة مع تحقق إضافي (AAL2).",error:"تعذّر تحميل جرد الوسائط. تحقق من اتصال الخادم وإعداد قاعدة البيانات.",retry:"إعادة المحاولة",dimensions:"الأبعاد",format:"الصيغة",uploaded:"تاريخ الرفع"},
 en:{title:"Verified Cloudinary assets",intro:"Assets uploaded through QAMARIYA, verified, and registered in the database. This list is not a complete inventory of the Cloudinary account.",scope:"Registered assets only",refresh:"Refresh inventory",more:"Load more",loading:"Loading assets…",empty:"No verified assets are registered yet.",locked:"Viewing the inventory requires an administrator session with additional verification (AAL2).",error:"Could not load the media inventory. Check the server connection and database configuration.",retry:"Try again",dimensions:"Dimensions",format:"Format",uploaded:"Uploaded"},
 ru:{title:"Проверенные ресурсы Cloudinary",intro:"Файлы, загруженные через QAMARIYA, проверенные и зарегистрированные в базе данных. Список не является полным каталогом аккаунта Cloudinary.",scope:"Только зарегистрированные ресурсы",refresh:"Обновить список",more:"Загрузить ещё",loading:"Загрузка ресурсов…",empty:"Проверенных ресурсов пока нет.",locked:"Для просмотра требуется сеанс администратора с дополнительной проверкой (AAL2).",error:"Не удалось загрузить медиатеку. Проверьте сервер и настройки базы данных.",retry:"Повторить",dimensions:"Размеры",format:"Формат",uploaded:"Загружено"}
} as const;
function safeAsset(value:unknown):Asset|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Record<string,unknown>;
 if(typeof v.publicId!=="string"||!/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v.publicId)||typeof v.secureUrl!=="string"||typeof v.mimeType!=="string"||!Number.isSafeInteger(v.sizeBytes)||!Number.isSafeInteger(v.width)||!Number.isSafeInteger(v.height)||!Number.isSafeInteger(v.version)||typeof v.folder!=="string"||typeof v.uploadedAt!=="string")return null;
 try{const u=new URL(v.secureUrl);if(u.protocol!=="https:"||u.hostname!=="res.cloudinary.com"||u.username||u.password||u.search||u.hash)return null;}catch{return null;}
 return v as Asset;
}
function bytes(value:number,locale:Locale){return new Intl.NumberFormat(locale==="ru"?"ru-RU":locale==="ar"?"ar":"en",{maximumFractionDigits:1}).format(value/1024)+" KB";}
export function MediaAssetInventory({locale}:{locale:Locale}){
 const t=copy[locale];
 const [items,setItems]=useState<Asset[]>([]);
 const [cursor,setCursor]=useState<string|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState<"locked"|"error"|"">("");
 const [ready,setReady]=useState(false);
 async function load(next:string|null,reset:boolean,signal?:AbortSignal){
  if(loading)return;
  setLoading(true);setError("");
  try{
   const query=new URLSearchParams({limit:"24"});if(next)query.set("cursor",next);
   const response=await fetch("/api/media/library?"+query.toString(),{method:"GET",credentials:"same-origin",cache:"no-store",signal,headers:{accept:"application/json"}});
   const payload=await response.json().catch(()=>null);
   if(response.status===403){setError("locked");return;}
   if(!response.ok||payload?.data?.scope!=="registered-verified-assets"||!Array.isArray(payload.data.items))throw new Error("inventory unavailable");
   const page:Page={items:payload.data.items.map(safeAsset).filter(Boolean) as Asset[],nextCursor:typeof payload.data.nextCursor==="string"?payload.data.nextCursor:null};
   setItems(current=>reset?page.items:[...current,...page.items.filter(item=>!current.some(old=>old.publicId===item.publicId))]);
   setCursor(page.nextCursor);setReady(true);
  }catch{if(!signal?.aborted)setError("error");}
  finally{if(!signal?.aborted)setLoading(false);}
 }
 useEffect(()=>{const controller=new AbortController();void load(null,true,controller.signal);return()=>controller.abort();},[]);
 return <section className="qam-media-remote-inventory" aria-labelledby="qam-media-remote-title">
  <header><div><span>04 / CLOUDINARY</span><h2 id="qam-media-remote-title">{t.title}</h2><p>{t.intro}</p></div><div className="qam-media-remote-actions"><span>{t.scope}</span><button type="button" onClick={()=>void load(null,true)} disabled={loading}>{t.refresh}</button></div></header>
  {loading&&!ready?<p className="qam-media-remote-state" role="status">{t.loading}</p>:null}
  {error==="locked"?<p className="qam-media-remote-state is-locked" role="status">{t.locked}</p>:null}
  {error==="error"?<div className="qam-media-remote-state" role="alert"><p>{t.error}</p><button type="button" onClick={()=>void load(null,true)} disabled={loading}>{t.retry}</button></div>:null}
  {ready&&!items.length&&!error?<p className="qam-media-remote-state">{t.empty}</p>:null}
  {items.length>0?<><div className="qam-media-remote-grid">{items.map(asset=><article key={asset.publicId}><img src={asset.secureUrl} alt="" loading="lazy"/><div><strong>{asset.publicId}</strong><small>{asset.folder} · {bytes(asset.sizeBytes,locale)}</small><small>{t.dimensions}: {asset.width} × {asset.height} · {t.format}: {asset.mimeType}</small><small>{t.uploaded}: {new Date(asset.uploadedAt).toLocaleDateString(locale)}</small></div></article>)}</div>{cursor?<button type="button" className="qam-media-remote-more" onClick={()=>void load(cursor,false)} disabled={loading}>{loading?t.loading:t.more}</button>:null}</>:null}
 </section>;
}
