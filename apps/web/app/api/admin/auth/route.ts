import {
  getAdminSession,
  isTrustedAdminOrigin,
  logoutAdmin,
  requestAdminOtp,
  verifyAdminOtp
} from "../../../../lib/admin/admin-auth.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return await getAdminSession(request);
  } catch {
    return Response.json({ error: "ADMIN_AUTH_UNAVAILABLE" }, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
}

export async function POST(request: Request) {
  if (!isTrustedAdminOrigin(request)) {
    return Response.json({ error: "ORIGIN_REJECTED" }, {
      status: 403,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 2048) return Response.json({ error: "REQUEST_TOO_LARGE" }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  try {
    const action = (body as { action?: string })?.action;
    if (action === "request") return await requestAdminOtp(request);
    if (action === "verify") {
      const code = String((body as { code?: string })?.code ?? "");
      return await verifyAdminOtp(request, code);
    }
    if (action === "logout") return await logoutAdmin(request);
    return Response.json({ error: "UNKNOWN_ACTION" }, { status: 400 });
  } catch {
    return Response.json({ error: "ADMIN_AUTH_UNAVAILABLE" }, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
}
