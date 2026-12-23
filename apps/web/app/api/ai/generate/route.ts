import { createConfiguredAiRouteAdapter } from "../../../../lib/ai/ai-runtime-provider.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ai = createConfiguredAiRouteAdapter();
export const POST = ai.POST;
