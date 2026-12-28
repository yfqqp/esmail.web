import { resolveAdminPrincipal, verifyAdminCsrf, isTrustedAdminOrigin } from "../../../../lib/admin/admin-auth.mjs";
import { readAiSettings, writeAiSettings, sanitizeAiSettings } from "../../../../lib/ai/ai-settings-store.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function response(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0", "Pragma": "no-cache", "X-Content-Type-Options": "nosniff" } });
}

async function owner(request: Request) {
  const principal = await resolveAdminPrincipal(request);
  return Boolean(principal?.authenticated && principal.roles.includes("owner"));
}

export async function GET(request: Request) {
  if (!await owner(request)) return response({ error: "ADMIN_AUTH_REQUIRED" }, 401);
  try { return response({ data: sanitizeAiSettings(await readAiSettings()) }); }
  catch { return response({ error: "AI_SETTINGS_UNAVAILABLE" }, 503); }
}

export async function PUT(request: Request) {
  if (!isTrustedAdminOrigin(request)) return response({ error: "REQUEST_ORIGIN_FORBIDDEN" }, 403);
  if (!await owner(request)) return response({ error: "ADMIN_AUTH_REQUIRED" }, 401);
  if (!await verifyAdminCsrf(request)) return response({ error: "CSRF_VERIFICATION_FAILED" }, 403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return response({ error: "UNSUPPORTED_MEDIA_TYPE" }, 415);
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > 32_768) return response({ error: "REQUEST_TOO_LARGE" }, 413);
  let body: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 32_768) return response({ error: "REQUEST_TOO_LARGE" }, 413);
    body = JSON.parse(raw);
  } catch { return response({ error: "INVALID_JSON" }, 400); }
  try {
    return response({ data: sanitizeAiSettings(await writeAiSettings(body)) });
  } catch (error) {
    const code = error instanceof Error && /^AI_/.test(error.message) ? error.message : "AI_SETTINGS_INVALID";
    return response({ error: code }, code === "AI_SETTINGS_STORE_UNAVAILABLE" || code === "AI_SETTINGS_STORE_INVALID" ? 503 : 422);
  }
}
