import { createConfiguredCmsRouteAdapter } from "../../../lib/cms/cms-runtime-provider.mjs";
import { ensureQamariyaCmsRuntime } from "../../../lib/cms/qamariya-runtime-bootstrap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

ensureQamariyaCmsRuntime();
const cms = createConfiguredCmsRouteAdapter();

export const GET = cms.admin.GET;
export const POST = cms.admin.POST;
export const PATCH = cms.admin.PATCH;
