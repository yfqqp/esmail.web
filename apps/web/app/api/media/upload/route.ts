import { createConfiguredMediaRouteAdapter } from "../../../../lib/media/media-runtime-provider.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const media = createConfiguredMediaRouteAdapter();
export const POST = media.POST;
