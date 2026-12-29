import { ensureQamariyaCmsRuntime } from "../../../../lib/cms/qamariya-runtime-bootstrap";
import { createConfiguredMediaLibraryRouteAdapter } from "../../../../lib/media/media-runtime-provider.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mediaLibrary = createConfiguredMediaLibraryRouteAdapter();

export async function GET(request: Request) {
  try {
    ensureQamariyaCmsRuntime();
    return await mediaLibrary.GET(request);
  } catch {
    return Response.json({ error: { code: "MEDIA_LIBRARY_UNAVAILABLE", message: "The media inventory is temporarily unavailable." } }, {
      status: 503,
      headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
    });
  }
}
