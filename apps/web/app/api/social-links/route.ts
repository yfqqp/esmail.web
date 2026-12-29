import { Pool } from "@neondatabase/serverless";

import { resolveAdminPrincipal, verifyAdminCsrf } from "../../../lib/admin/admin-auth.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEY = Symbol.for("qamariya.social-links.pool");
function pool() {
  const store = globalThis as typeof globalThis & { [KEY]?: Pool };
  if (!store[KEY]) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("SOCIAL_DATABASE_UNAVAILABLE");
    Object.defineProperty(store, KEY, { value: new Pool({ connectionString, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 7000, allowExitOnIdle: true }), configurable: false });
  }
  return store[KEY]!;
}
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store, max-age=0", pragma: "no-cache", "x-content-type-options": "nosniff" } });
}
function trustedMutationOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin === new URL(request.url).origin && request.headers.get("sec-fetch-site") !== "cross-site";
}
async function owner(request: Request) {
  const principal = await resolveAdminPrincipal(request);
  return principal?.authenticated === true && principal.roles?.includes("owner") ? principal : null;
}
const platformHosts: Record<string, string[]> = {
  github: ["github.com"],
  instagram: ["instagram.com"],
  linkedin: ["linkedin.com"],
  telegram: ["t.me", "telegram.me", "telegram.org"],
  youtube: ["youtube.com", "youtu.be"],
  x: ["x.com", "twitter.com"],
  tiktok: ["tiktok.com"],
  vk: ["vk.com"],
  tellonym: ["tellonym.me"]
};
function isPlatformHostAllowed(platform: string, hostname: string) {
  const allowed = platformHosts[platform];
  return !allowed || allowed.some(host => hostname === host || hostname.endsWith("." + host));
}
function validate(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const platforms = new Set(["github","instagram","linkedin","telegram","youtube","x","tiktok","vk","tellonym","website","other"]);
  if (typeof value.id !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(value.id) ||
      typeof value.platform !== "string" || !platforms.has(value.platform) ||
      typeof value.displayName !== "string" || !value.displayName.trim() || value.displayName.length > 80 ||
      typeof value.username !== "string" || !value.username.trim() || value.username.length > 120 ||
      typeof value.url !== "string" || value.url.length > 2048 ||
      typeof value.isVisible !== "boolean" ||
      !Number.isInteger(value.sortOrder) || Number(value.sortOrder) < 0 || Number(value.sortOrder) > 10000) return null;
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(value.url);
    if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password || !isPlatformHostAllowed(value.platform, parsedUrl.hostname)) return null;
  } catch { return null; }
  return { id: value.id, platform: value.platform, displayName: value.displayName.trim(), username: value.username.trim(), url: parsedUrl.toString(), isVisible: value.isVisible, sortOrder: Number(value.sortOrder) };
}
export async function GET(request: Request) {
  try {
    const adminView = new URL(request.url).searchParams.get("admin") === "1";
    if (adminView && !(await owner(request))) return json({ error: "UNAUTHORIZED" }, 401);
    const result = await pool().query(
      adminView
        ? "SELECT id, platform, display_name AS \"displayName\", username, url, is_visible AS \"isVisible\", sort_order AS \"sortOrder\", updated_at AS \"updatedAt\" FROM qamariya_social_links ORDER BY sort_order ASC, updated_at DESC"
        : "SELECT id, platform, display_name AS \"displayName\", username, url, sort_order AS \"sortOrder\" FROM qamariya_social_links WHERE is_visible = true ORDER BY sort_order ASC, updated_at DESC"
    );
    return json({ data: result.rows });
  } catch {
    return json({ error: "SOCIAL_LINKS_UNAVAILABLE" }, 503);
  }
}
export async function POST(request: Request) {
  try {
    if (!trustedMutationOrigin(request)) return json({ error: "ORIGIN_FORBIDDEN" }, 403);
    const principal = await owner(request);
    if (!principal) return json({ error: "UNAUTHORIZED" }, 401);
    if (!(await verifyAdminCsrf(request))) return json({ error: "CSRF_FORBIDDEN" }, 403);
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType !== "application/json") return json({ error: "UNSUPPORTED_MEDIA_TYPE" }, 415);
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(declaredLength) && declaredLength > 12000) return json({ error: "PAYLOAD_TOO_LARGE" }, 413);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 12000) return json({ error: "PAYLOAD_TOO_LARGE" }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ error: "INVALID_JSON" }, 400); }
    if (body && typeof body === "object" && !Array.isArray(body) && (body as Record<string, unknown>).action === "reorder") {
      const entries = (body as Record<string, unknown>).items;
      if (!Array.isArray(entries) || entries.length < 1 || entries.length > 100) return json({ error: "INVALID_REORDER" }, 422);
      const ids = new Set<string>();
      const normalized = entries.map((entry, index) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
        const value = entry as Record<string, unknown>;
        if (typeof value.id !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(value.id) || ids.has(value.id)) return null;
        ids.add(value.id);
        return { id: value.id, sortOrder: (index + 1) * 10 };
      });
      if (normalized.some(value => value === null)) return json({ error: "INVALID_REORDER" }, 422);
      const result = await pool().query(
        `WITH requested AS MATERIALIZED (
           SELECT id, sort_order FROM jsonb_to_recordset($1::jsonb) AS entry(id text, sort_order integer)
         ),
         valid AS MATERIALIZED (
           SELECT count(*) = jsonb_array_length($1::jsonb)
             AND count(*) = (SELECT count(*) FROM qamariya_social_links AS existing JOIN requested ON existing.id = requested.id)
             AS all_ids_exist
           FROM requested
         ),
         updated AS (
           UPDATE qamariya_social_links AS social
           SET sort_order = requested.sort_order, updated_at = now(), updated_by = $2
           FROM requested, valid
           WHERE valid.all_ids_exist AND social.id = requested.id
           RETURNING social.id
         )
         SELECT count(*)::int AS updated_count FROM updated`,
        [JSON.stringify(normalized), principal.id]
      );
      if (Number(result.rows[0]?.updated_count ?? 0) !== normalized.length) return json({ error: "REORDER_CONFLICT" }, 409);
      return json({ data: { reordered: result.rowCount } });
    }
    if (body && typeof body === "object" && !Array.isArray(body) && (body as Record<string, unknown>).action === "bulk-visibility") {
      const value = body as Record<string, unknown>;
      if (typeof value.isVisible !== "boolean" || !Array.isArray(value.ids) || value.ids.length < 1 || value.ids.length > 100) {
        return json({ error: "INVALID_BULK_VISIBILITY" }, 422);
      }
      const ids = value.ids;
      if (ids.some(id => typeof id !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(id)) || new Set(ids).size !== ids.length) {
        return json({ error: "INVALID_BULK_VISIBILITY" }, 422);
      }
      const result = await pool().query(
        `WITH requested AS MATERIALIZED (
           SELECT unnest($2::text[]) AS id
         ),
         valid AS MATERIALIZED (
           SELECT count(*) = cardinality($2::text[])
             AND count(*) = (SELECT count(*) FROM qamariya_social_links AS existing JOIN requested ON existing.id = requested.id)
             AS all_ids_exist
           FROM requested
         ),
         updated AS (
           UPDATE qamariya_social_links AS social
           SET is_visible = $1, updated_at = now(), updated_by = $3
           FROM requested, valid
           WHERE valid.all_ids_exist AND social.id = requested.id
           RETURNING social.id
         )
         SELECT count(*)::int AS updated_count FROM updated`,
        [value.isVisible, ids, principal.id]
      );
      const updated = Number(result.rows[0]?.updated_count ?? 0);
      if (updated !== ids.length) return json({ error: "BULK_VISIBILITY_CONFLICT" }, 409);
      return json({ data: { updated } });
    }
    const item = validate(body);
    if (!item) return json({ error: "INVALID_SOCIAL_LINK" }, 422);
    await pool().query(
      `INSERT INTO qamariya_social_links (id, platform, display_name, username, url, is_visible, sort_order, updated_at, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,now(),$8)
       ON CONFLICT (id) DO UPDATE SET platform=EXCLUDED.platform, display_name=EXCLUDED.display_name,
       username=EXCLUDED.username, url=EXCLUDED.url, is_visible=EXCLUDED.is_visible,
       sort_order=EXCLUDED.sort_order, updated_at=now(), updated_by=EXCLUDED.updated_by`,
      [item.id,item.platform,item.displayName,item.username,item.url,item.isVisible,item.sortOrder,principal.id]
    );
    return json({ data: item });
  } catch {
    return json({ error: "SOCIAL_LINK_SAVE_FAILED" }, 503);
  }
}
export async function DELETE(request: Request) {
  try {
    if (!trustedMutationOrigin(request)) return json({ error: "ORIGIN_FORBIDDEN" }, 403);
    const principal = await owner(request);
    if (!principal) return json({ error: "UNAUTHORIZED" }, 401);
    if (!(await verifyAdminCsrf(request))) return json({ error: "CSRF_FORBIDDEN" }, 403);
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(id)) return json({ error: "INVALID_ID" }, 400);
    await pool().query("DELETE FROM qamariya_social_links WHERE id=$1", [id]);
    return json({ data: { id, deleted: true } });
  } catch {
    return json({ error: "SOCIAL_LINK_DELETE_FAILED" }, 503);
  }
}
