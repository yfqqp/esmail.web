import { getAiRuntimeResolver } from "../../../../lib/ai/ai-runtime-provider.mjs";
import { readAiSettings, sanitizeAiSettings } from "../../../../lib/ai/ai-settings-store.mjs";
import { resolveAdminPrincipal } from "../../../../lib/admin/admin-auth.mjs";
import { ensureQamariyaCmsRuntime } from "../../../../lib/cms/qamariya-runtime-bootstrap.ts";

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
    const settings = sanitizeAiSettings(await readAiSettings());
    const primary = settings.providers[settings.primary];
    const fallback = settings.providers[settings.fallback];
    const routing = {
      primary: primary.configured ? settings.primary : null,
      fallback: fallback.configured ? settings.fallback : null,
      ready: primary.configured,
      fallbackReady: fallback.configured,
      crossCompanyFallback: settings.primary !== settings.fallback
    };
    const runtimeConfigured = typeof getAiRuntimeResolver() === "function";
    const open = runtimeConfigured && routing.ready && routing.fallbackReady && routing.crossCompanyFallback && Object.values(settings.tasks).some(task => task.enabled);
    return Response.json({ open, state: open ? "open" : "closed", runtimeConfigured, providers: Object.values(settings.providers), routing, tasks: settings.tasks }, {
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ error: "AI_SETTINGS_UNAVAILABLE" }, {
      status: 503,
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  }
}
