import { notFound } from "next/navigation";
import { AiControlCenter } from "../../../lib/ai/ai-control-center";
import { getAiProviderStatus, resolveAiRoutingPolicy } from "../../../lib/ai/provider-registry.mjs";

export const dynamic = "force-dynamic";

export default async function AiControlPreviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (process.env.NODE_ENV !== "development" || !["ar", "en", "ru"].includes(locale)) notFound();
  const providers = getAiProviderStatus(process.env);
  let routing;
  try {
    routing = resolveAiRoutingPolicy(process.env);
  } catch {
    routing = { primary: null, fallback: null, ready: false, fallbackReady: false, crossCompanyFallback: false };
  }
  return <AiControlCenter locale={locale as "ar" | "en" | "ru"} providers={providers} routing={routing} />;
}
