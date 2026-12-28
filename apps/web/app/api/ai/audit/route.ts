import { resolveAdminPrincipal } from "../../../../../lib/admin/admin-auth.mjs";
import { createPostgresAiAuditReader } from "../../../../../lib/ai/postgres-audit-reader.mjs";
import { ensureQamariyaCmsRuntime, getQamariyaRuntimePool } from "../../../../../lib/cms/qamariya-runtime-bootstrap.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const principal = await resolveAdminPrincipal(request);
  if (!principal || !principal.roles.includes("owner")) {
    return Response.json({ error: "ADMIN_AUTH_REQUIRED" }, {
      status: 401,
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  }

  try {
    ensureQamariyaCmsRuntime();
    const url = new URL(request.url);
    const rawLimit = url.searchParams.get("limit");
    const rawCursor = url.searchParams.get("before");
    const limit = rawLimit === null ? 50 : Number(rawLimit);
    const beforeId = rawCursor === null ? null : Number(rawCursor);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
        (beforeId !== null && (!Number.isSafeInteger(beforeId) || beforeId < 1))) {
      return Response.json({ error: "INVALID_AUDIT_QUERY" }, {
        status: 400,
        headers: { "Cache-Control": "no-store, max-age=0" }
      });
    }
    const reader = createPostgresAiAuditReader(getQamariyaRuntimePool());
    const page = await reader.listRecent({ limit, beforeId });
    return Response.json({ data: page }, {
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ error: "AI_AUDIT_UNAVAILABLE" }, {
      status: 503,
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  }
}
