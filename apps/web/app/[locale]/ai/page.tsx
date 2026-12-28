import { notFound } from "next/navigation";
import { AiStatusEntry } from "../../../lib/ai/ai-status-entry";

export const dynamic = "force-dynamic";

export default async function AiPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!["ar", "en", "ru"].includes(locale)) notFound();
  return <AiStatusEntry locale={locale as "ar" | "en" | "ru"} />;
}
