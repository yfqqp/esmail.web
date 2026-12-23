const MAX_WINDOW_MS=86_400_000;
function validate(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("A media rate-limit decision is required.");
 if(typeof input.actorId!=="string"||!input.actorId.trim()||input.actorId.length>200)throw new TypeError("A valid media actor is required.");
 if(input.resource!=="cloudinary-image-upload")throw new TypeError("Unsupported media rate-limit resource.");
 if(!Number.isSafeInteger(input.sizeBytes)||input.sizeBytes<1||input.sizeBytes>12*1024*1024)throw new TypeError("Invalid media upload size.");
 if(!Number.isSafeInteger(input.maxUploads)||input.maxUploads<1||input.maxUploads>1000)throw new TypeError("Invalid media upload count ceiling.");
 if(!Number.isSafeInteger(input.maxBytes)||input.maxBytes<1||input.maxBytes>1024*1024*1024)throw new TypeError("Invalid media upload byte ceiling.");
 if(!Number.isSafeInteger(input.windowMs)||input.windowMs<1000||input.windowMs>MAX_WINDOW_MS)throw new TypeError("Invalid media rate-limit window.");
 if(!Number.isFinite(input.now)||input.now<0)throw new TypeError("Invalid media rate-limit timestamp.");
}
export class MediaUploadRateLimitError extends Error{
 code="MEDIA_UPLOAD_RATE_LIMITED";
 constructor(retryAfterSeconds=60){super("The media upload rate limit has been reached.");this.name="MediaUploadRateLimitError";this.retryAfterSeconds=retryAfterSeconds;}
}
export function createPostgresMediaRateLimitStore(pool){
 if(!pool||typeof pool.connect!=="function"||typeof pool.query!=="function")throw new TypeError("A PostgreSQL pool is required.");
 return Object.freeze({
  async consume(input){
   validate(input);let client,open=false;
   try{
    client=await pool.connect();const now=new Date(input.now),start=new Date(input.now-input.windowMs);
    await client.query("BEGIN");open=true;
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",[JSON.stringify([input.actorId,input.resource])]);
    await client.query("DELETE FROM qamariya_media_rate_limit_events WHERE actor_id=$1 AND resource=$2 AND consumed_at<=$3",[input.actorId,input.resource,start]);
    const q=await client.query("SELECT COUNT(*)::int AS event_count,COALESCE(SUM(size_bytes),0)::bigint AS total_bytes,MIN(consumed_at) AS oldest_event FROM qamariya_media_rate_limit_events WHERE actor_id=$1 AND resource=$2 AND consumed_at>$3 AND consumed_at<=$4",[input.actorId,input.resource,start,now]);
    const count=Number(q.rows?.[0]?.event_count),bytes=Number(q.rows?.[0]?.total_bytes);
    if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(bytes)||bytes<0)throw new Error("Invalid media rate-limit aggregate.");
    if(count>=input.maxUploads||bytes+input.sizeBytes>input.maxBytes){
     const oldest=q.rows[0].oldest_event instanceof Date?q.rows[0].oldest_event.getTime():Date.parse(q.rows[0].oldest_event);
     if(!Number.isFinite(oldest))throw new Error("Invalid media rate-limit timestamp.");
     const retry=Math.max(1,Math.min(Math.ceil(input.windowMs/1000),Math.ceil((oldest+input.windowMs-input.now)/1000)));
     await client.query("COMMIT");open=false;return Object.freeze({allowed:false,retryAfterSeconds:retry,remainingUploads:Math.max(0,input.maxUploads-count),remainingBytes:Math.max(0,input.maxBytes-bytes)});
    }
    await client.query("INSERT INTO qamariya_media_rate_limit_events(actor_id,resource,size_bytes,consumed_at) VALUES($1,$2,$3,$4)",[input.actorId,input.resource,input.sizeBytes,now]);
    await client.query("COMMIT");open=false;
    return Object.freeze({allowed:true,remainingUploads:Math.max(0,input.maxUploads-count-1),remainingBytes:Math.max(0,input.maxBytes-bytes-input.sizeBytes)});
   }catch{
    if(open&&client){try{await client.query("ROLLBACK");}catch{}}
    throw Object.assign(new Error("PostgreSQL media rate-limit storage is unavailable."),{code:"MEDIA_RATE_LIMIT_STORAGE_FAILED"});
   }finally{try{client?.release();}catch{}}
  },
  async pruneExpired({before,batchSize=500}={}){
   if(!Number.isFinite(before)||before<0)throw new TypeError("A valid expiration timestamp is required.");
   if(!Number.isInteger(batchSize)||batchSize<1||batchSize>5000)throw new RangeError("Prune batch size must be between 1 and 5000.");
   const r=await pool.query("WITH expired AS (SELECT id FROM qamariya_media_rate_limit_events WHERE consumed_at<=$1 ORDER BY consumed_at ASC LIMIT $2) DELETE FROM qamariya_media_rate_limit_events e USING expired WHERE e.id=expired.id",[new Date(before),batchSize]);
   return Object.freeze({deleted:Number(r.rowCount??0)});
  }
 });
}
export function createMediaUploadRateLimiter(store,{maxUploads=20,maxBytes=100*1024*1024,windowMs=3_600_000,now=()=>Date.now()}={}){
 if(!store||typeof store.consume!=="function")throw new TypeError("A persistent media rate-limit store is required.");
 return Object.freeze({async consume({actorId,resource,sizeBytes}){
  const result=await store.consume({actorId,resource,sizeBytes,maxUploads,maxBytes,windowMs,now:now()});
  if(!result?.allowed)throw new MediaUploadRateLimitError(result?.retryAfterSeconds??60);
  return result;
 }});
}
export const postgresMediaRateLimitDefaults=Object.freeze({maxUploads:20,maxBytes:100*1024*1024,windowMs:3_600_000});
