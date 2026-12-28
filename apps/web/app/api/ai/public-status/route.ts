import { getAiRuntimeResolver } from "../../../../lib/ai/ai-runtime-provider.mjs";
import { readAiSettings, sanitizeAiSettings } from "../../../../lib/ai/ai-settings-store.mjs";
import { ensureQamariyaCmsRuntime } from "../../../../lib/cms/qamariya-runtime-bootstrap.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    ensureQamariyaCmsRuntime();
    const settings = sanitizeAiSettings(await readAiSettings());
    const primary = settings.providers[settings.primary];
    const fallback = settings.providers[settings.fallback];
    const runtimeConfigured = typeof getAiRuntimeResolver() === "function";
    const open = runtimeConfigured && primary.configured && fallback.configured && settings.primary !== settings.fallback && Object.values(settings.tasks).some(task => task.enabled);
    return Response.json({ open, state: open ? "open" : "closed" }, {
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ open: false, state: "closed" }, {
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  }
}
