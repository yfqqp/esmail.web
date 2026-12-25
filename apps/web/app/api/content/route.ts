import { createConfiguredCmsRouteAdapter } from "../../../lib/cms/cms-runtime-provider.mjs";
import { ensureQamariyaCmsRuntime } from "../../../lib/cms/qamariya-runtime-bootstrap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cms = createConfiguredCmsRouteAdapter();
export async function GET(request: Request) {
  try {
    ensureQamariyaCmsRuntime();
    return await cms.public.GET(request);
  } catch {
    return Response.json({ error: { code: "CMS_RUNTIME_UNAVAILABLE", message: "Public content services are not configured on this deployment." } }, {
      status: 503,
      headers: { "cache-control": "no-store, max-age=0", "content-type": "application/json; charset=utf-8", "retry-after": "30" }
    });
  }
}
