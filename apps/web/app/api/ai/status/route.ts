import { getAiProviderStatus, resolveAiRoutingPolicy } from "../../../../lib/ai/provider-registry.mjs";
import { getAiRuntimeResolver } from "../../../../lib/ai/ai-runtime-provider.mjs";
import { resolveAdminPrincipal } from "../../../../lib/admin/admin-auth.mjs";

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
  const providers = getAiProviderStatus(process.env).map(({ id, company, label, model, configured, keyPresent, modelValid }) => ({
    id, company, label, model, configured, keyPresent, modelValid
  }));
  let routing;
  try {
    routing = resolveAiRoutingPolicy(process.env);
  } catch {
    routing = { primary: null, fallback: null, ready: false, fallbackReady: false, crossCompanyFallback: false };
  }
  const runtimeConfigured = typeof getAiRuntimeResolver() === "function";
  const open = runtimeConfigured && routing.ready && routing.fallbackReady && routing.crossCompanyFallback;
  return Response.json({ open, state: open ? "open" : "closed", runtimeConfigured, providers, routing }, {
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
  });
}
