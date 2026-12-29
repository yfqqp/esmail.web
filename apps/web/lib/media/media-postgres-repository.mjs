import{randomUUID}from"node:crypto";
const parse=v=>typeof v==="string"?JSON.parse(v):v;
const validPublicId=v=>typeof v==="string"&&/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const intentOK=v=>v&&typeof v.id==="string"&&validPublicId(v.publicId)&&typeof v.actorId==="string"&&v.actorId.length>0&&v.status==="authorized"&&["image/jpeg","image/png","image/webp","image/avif"].includes(v.mimeType)&&Number.isSafeInteger(v.sizeBytes)&&v.sizeBytes>0&&v.sizeBytes<=10485760&&typeof v.folder==="string"&&Number.isSafeInteger(v.createdAt)&&Number.isSafeInteger(v.expiresAt)&&v.expiresAt>v.createdAt;
const map=r=>r?{id:r.id,publicId:r.public_id,actorId:r.actor_id,status:r.status,mimeType:r.mime_type,sizeBytes:Number(r.size_bytes),folder:r.folder,createdAt:Number(r.created_at),expiresAt:Number(r.expires_at),asset:r.asset?parse(r.asset):null}:null;
const assetOK=a=>{if(!a||!validPublicId(a.publicId)||typeof a.secureUrl!=="string"||a.resourceType!=="image"||!["jpg","jpeg","png","webp","avif"].includes(a.format)||!["image/jpeg","image/png","image/webp","image/avif"].includes(a.mimeType)||!Number.isSafeInteger(a.sizeBytes)||a.sizeBytes<1||a.sizeBytes>12*1024*1024||!Number.isSafeInteger(a.width)||a.width<1||a.width>12000||!Number.isSafeInteger(a.height)||a.height<1||a.height>12000||a.width*a.height>25000000||!Number.isSafeInteger(a.version)||a.version<1||typeof a.uploadedBy!=="string"||!a.uploadedBy||typeof a.verifiedAt!=="string"||!Number.isFinite(Date.parse(a.verifiedAt))||typeof a.folder!=="string"||!/^[-a-zA-Z0-9_]+(?:\/[-a-zA-Z0-9_]+)*$/.test(a.folder))return false;const mime={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",avif:"image/avif"}[a.format];if(mime!==a.mimeType)return false;try{const u=new URL(a.secureUrl);return u.protocol==="https:"&&u.hostname==="res.cloudinary.com"&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.pathname.includes("/image/upload/v"+a.version+"/")&&(u.pathname.endsWith("/v"+a.version+"/"+a.publicId+"."+a.format)||u.pathname.endsWith("/v"+a.version+"/"+a.folder+"/"+a.publicId+"."+a.format));}catch{return false;}};

function decodeAssetCursor(value){
 if(value===undefined||value===null||value==="")return null;
 if(typeof value!=="string"||value.length>512||!/^[A-Za-z0-9_-]+$/.test(value))throw new TypeError("Invalid media inventory cursor.");
 let decoded;
 try{decoded=JSON.parse(Buffer.from(value,"base64url").toString("utf8"));}catch{throw new TypeError("Invalid media inventory cursor.");}
 if(!decoded||typeof decoded!=="object"||Array.isArray(decoded)||typeof decoded.uploadedAt!=="string"||!Number.isFinite(Date.parse(decoded.uploadedAt))||!validPublicId(decoded.publicId))throw new TypeError("Invalid media inventory cursor.");
 return decoded;
}
function encodeAssetCursor(row){
 const uploadedAt=row.uploaded_at instanceof Date?row.uploaded_at.toISOString():new Date(row.uploaded_at).toISOString();
 return Buffer.from(JSON.stringify({uploadedAt,publicId:row.public_id}),"utf8").toString("base64url");
}
function mapVerifiedAsset(row){
 return Object.freeze({publicId:row.public_id,secureUrl:row.secure_url,resourceType:row.resource_type,format:row.format,mimeType:row.mime_type,sizeBytes:Number(row.size_bytes),width:Number(row.width),height:Number(row.height),version:Number(row.version),folder:row.folder,uploadedAt:row.uploaded_at instanceof Date?row.uploaded_at.toISOString():new Date(row.uploaded_at).toISOString()});
}
export class MediaPostgresRepository{
 #pool;#id;constructor(pool,{idFactory=randomUUID}={}){if(!pool||typeof pool.connect!=="function"||typeof pool.query!=="function")throw new TypeError("PostgreSQL pool required.");this.#pool=pool;this.#id=idFactory;}
 async #tx(fn){const c=await this.#pool.connect();try{await c.query("BEGIN");const v=await fn(c);await c.query("COMMIT");return v;}catch(e){try{await c.query("ROLLBACK");}catch{}if(e?.code==="23505")throw Object.assign(new Error("Media intent or asset already exists."),{code:"MEDIA_DUPLICATE"});throw e;}finally{c.release();}}
 async createAuthorizedIntent({intent,auditEvent,idempotencyKey}){if(!intentOK(intent)||!auditEvent||auditEvent.actorId!==intent.actorId||auditEvent.action!=="media.upload.authorized"||auditEvent.publicId!==intent.publicId||idempotencyKey!=="cloudinary:"+intent.publicId)throw new TypeError("Valid matching upload intent and audit event required.");return this.#tx(async c=>{const old=await c.query("SELECT id,public_id,actor_id,status,mime_type,size_bytes,folder,extract(epoch from created_at)::bigint AS created_at,extract(epoch from expires_at)::bigint AS expires_at,asset FROM qamariya_media_upload_intents WHERE public_id=$1 FOR UPDATE",[intent.publicId]);if(old.rows[0]){const saved=map(old.rows[0]);if(saved.actorId!==intent.actorId||saved.mimeType!==intent.mimeType||saved.sizeBytes!==intent.sizeBytes||saved.folder!==intent.folder||saved.status!=="authorized")throw Object.assign(new Error("Upload intent replay conflict."),{code:"MEDIA_IDEMPOTENCY_CONFLICT"});return saved;}await c.query("INSERT INTO qamariya_media_upload_intents(id,public_id,actor_id,status,mime_type,size_bytes,folder,created_at,expires_at) VALUES($1,$2,$3,'authorized',$4,$5,$6,to_timestamp($7),to_timestamp($8))",[intent.id,intent.publicId,intent.actorId,intent.mimeType,intent.sizeBytes,intent.folder,intent.createdAt,intent.expiresAt]);await c.query("INSERT INTO qamariya_media_audit(id,actor_id,action,provider,public_id,occurred_at,metadata) VALUES($1,$2,$3,$4,$5,now(),$6::jsonb)",[this.#id(),auditEvent.actorId,auditEvent.action,auditEvent.provider,auditEvent.publicId,JSON.stringify({resourceType:auditEvent.resourceType,mimeType:auditEvent.mimeType,sizeBytes:auditEvent.sizeBytes})]);return Object.freeze({...intent});});}

 async listVerifiedAssets({limit=50,cursor}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw new RangeError("Media inventory page size must be between 1 and 100.");
  const after=decodeAssetCursor(cursor);
  const values=after?[after.uploadedAt,after.publicId,limit+1]:[limit+1];
  const sql=after
   ?"SELECT public_id,secure_url,resource_type,format,mime_type,size_bytes,width,height,version,folder,uploaded_at FROM qamariya_media_assets WHERE (uploaded_at,public_id)<($1::timestamptz,$2::text) ORDER BY uploaded_at DESC,public_id DESC LIMIT $3"
   :"SELECT public_id,secure_url,resource_type,format,mime_type,size_bytes,width,height,version,folder,uploaded_at FROM qamariya_media_assets ORDER BY uploaded_at DESC,public_id DESC LIMIT $1";
  const result=await this.#pool.query(sql,values);
  const hasMore=result.rows.length>limit;
  const rows=hasMore?result.rows.slice(0,limit):result.rows;
  return Object.freeze({items:Object.freeze(rows.map(mapVerifiedAsset)),nextCursor:hasMore?encodeAssetCursor(rows.at(-1)):null});
 }
 async findByPublicId(publicId){if(!validPublicId(publicId))return null;const r=await this.#pool.query("SELECT id,public_id,actor_id,status,mime_type,size_bytes,folder,extract(epoch from created_at)::bigint AS created_at,extract(epoch from expires_at)::bigint AS expires_at,asset FROM qamariya_media_upload_intents WHERE public_id=$1",[publicId]);return map(r.rows[0]);}
 async record(e){if(!e||typeof e.actorId!=="string"||!e.actorId||typeof e.action!=="string"||typeof e.publicId!=="string"||!validPublicId(e.publicId))throw new TypeError("Valid media audit event required.");await this.#pool.query("INSERT INTO qamariya_media_audit(id,actor_id,action,provider,public_id,occurred_at,metadata) VALUES($1,$2,$3,$4,$5,now(),$6::jsonb)",[this.#id(),e.actorId,e.action,e.provider||"cloudinary",e.publicId,JSON.stringify({mimeType:e.mimeType,sizeBytes:e.sizeBytes,width:e.width,height:e.height})]);}
 async completeVerifiedUpload({intentId,actorId,publicId,asset,idempotencyKey,auditEvent}){
  if(typeof intentId!=="string"||typeof actorId!=="string"||!actorId||idempotencyKey!=="cloudinary:"+publicId||!assetOK(asset)||asset.publicId!==publicId||asset.uploadedBy!==actorId||!auditEvent||auditEvent.actorId!==actorId||auditEvent.action!=="media.upload.verification_passed"||auditEvent.publicId!==publicId||auditEvent.provider!=="cloudinary")throw new TypeError("Valid verified asset and matching audit context required.");
  return this.#tx(async c=>{
   const r=await c.query("SELECT id,public_id,actor_id,status,mime_type,size_bytes,folder,extract(epoch from created_at)::bigint AS created_at,extract(epoch from expires_at)::bigint AS expires_at,asset FROM qamariya_media_upload_intents WHERE id=$1 AND public_id=$2 FOR UPDATE",[intentId,publicId]);
   const i=map(r.rows[0]);
   if(!i||i.actorId!==actorId)throw Object.assign(new Error("Upload intent not found for actor."),{code:"MEDIA_INTENT_NOT_FOUND"});
   if(i.status==="verified"){if(!i.asset)throw new Error("Verified intent is incomplete.");return i.asset;}
   if(i.status!=="authorized")throw Object.assign(new Error("Upload intent state conflict."),{code:"MEDIA_INTENT_STATE_CONFLICT"});
   if(i.mimeType!==asset.mimeType||i.sizeBytes!==asset.sizeBytes||i.folder!==asset.folder)throw new Error("Verified asset metadata differs from authorized upload.");
   await c.query("INSERT INTO qamariya_media_assets(public_id,owner_id,secure_url,resource_type,format,mime_type,size_bytes,width,height,version,folder,uploaded_at,metadata) VALUES($1,$2,$3,'image',$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)",[publicId,actorId,asset.secureUrl,asset.format,asset.mimeType,asset.sizeBytes,asset.width,asset.height,asset.version,asset.folder,asset.verifiedAt,JSON.stringify({uploadedBy:actorId,providerPublicId:asset.providerPublicId??publicId})]);
   await c.query("UPDATE qamariya_media_upload_intents SET status='verified',asset=$2::jsonb,verified_at=$3 WHERE id=$1 AND status='authorized'",[intentId,JSON.stringify(asset),asset.verifiedAt]);
   await c.query("INSERT INTO qamariya_media_audit(id,actor_id,action,provider,public_id,occurred_at,metadata) VALUES($1,$2,$3,$4,$5,now(),$6::jsonb)",[this.#id(),actorId,auditEvent.action,auditEvent.provider,publicId,JSON.stringify({mimeType:auditEvent.mimeType,sizeBytes:auditEvent.sizeBytes,width:auditEvent.width,height:auditEvent.height})]);
   return Object.freeze({...asset});
  });
 }
}
