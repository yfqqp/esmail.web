import { createConfiguredAiRouteAdapter } from "../../../../lib/ai/ai-runtime-provider.mjs";
import { ensureQamariyaCmsRuntime } from "../../../../lib/cms/qamariya-runtime-bootstrap.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ai = createConfiguredAiRouteAdapter();
export async function POST(request: Request) {
  try {
    ensureQamariyaCmsRuntime();
    return await ai.POST(request);
  } catch {
    return Response.json({ error: { code: "AI_RUNTIME_UNAVAILABLE", message: "AI generation is temporarily unavailable." } }, {
      status: 503,
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  }
}
