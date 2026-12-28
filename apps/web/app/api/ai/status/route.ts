import { getAiProviderStatus, resolveAiRoutingPolicy } from "../../../../lib/ai/provider-registry.mjs";\nimport { getAiRuntimeResolver } from "../../../../lib/ai/ai-runtime-provider.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const providers = getAiProviderStatus(process.env).map(({ id, company, label, model, configured, keyPresent, modelValid }) => ({
    id, company, label, model, configured, keyPresent, modelValid
  }));
  let routing;
  try {
    routing = resolveAiRoutingPolicy(process.env);
  } catch {
    routing = { primary: null, fallback: null, ready: false, fallbackReady: false, crossCompanyFallback: false };
  }
  const open = routing.ready && routing.fallbackReady && routing.crossCompanyFallback;
  return Response.json({ open, state: open ? "open" : "closed", providers, routing }, {
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
  });
}
