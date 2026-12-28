import { resolveAiRoutingPolicy } from "../../../../lib/ai/provider-registry.mjs";
import { getAiRuntimeResolver } from "../../../../lib/ai/ai-runtime-provider.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let routing;
  try {
    routing = resolveAiRoutingPolicy(process.env);
  } catch {
    routing = { primary: null, fallback: null, ready: false, fallbackReady: false, crossCompanyFallback: false };
  }
  const runtimeConfigured = typeof getAiRuntimeResolver() === "function";
  const open = runtimeConfigured && routing.ready && routing.fallbackReady && routing.crossCompanyFallback;
  return Response.json({ open, state: open ? "open" : "closed" }, {
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
  });
}
