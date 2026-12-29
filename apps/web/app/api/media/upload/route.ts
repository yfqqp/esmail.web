import { ensureQamariyaCmsRuntime } from "../../../../lib/cms/qamariya-runtime-bootstrap";
import { createConfiguredMediaRouteAdapter } from "../../../../lib/media/media-runtime-provider.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const media = createConfiguredMediaRouteAdapter();

export async function POST(request: Request) {
  try {
    ensureQamariyaCmsRuntime();
    return await media.POST(request);
  } catch {
    return Response.json({ error: { code: "MEDIA_RUNTIME_UNAVAILABLE", message: "Media uploads are not configured on this server." } }, {
      status: 503,
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  }
}
