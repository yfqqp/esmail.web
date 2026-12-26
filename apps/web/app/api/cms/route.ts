import { createConfiguredCmsRouteAdapter } from "../../../lib/cms/cms-runtime-provider.mjs";
import { ensureQamariyaCmsRuntime } from "../../../lib/cms/qamariya-runtime-bootstrap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cms = createConfiguredCmsRouteAdapter();
function unavailable() {
  return Response.json({ error: { code: "CMS_RUNTIME_UNAVAILABLE", message: "CMS services are not configured on this deployment." } }, {
    status: 503,
    headers: { "cache-control": "no-store, max-age=0", "content-type": "application/json; charset=utf-8", "retry-after": "30" }
  });
}
async function dispatch(handler: (request: Request) => Promise<Response>, request: Request) {
  try {
    ensureQamariyaCmsRuntime();
    return await handler(request);
  } catch {
    return unavailable();
  }
}
export const GET = (request: Request) => dispatch(cms.admin.GET, request);
export const POST = (request: Request) => dispatch(cms.admin.POST, request);
export const PATCH = (request: Request) => dispatch(cms.admin.PATCH, request);
