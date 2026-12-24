import { notFound } from "next/navigation";
import { CmsRemotePreviewClient } from "../../../lib/cms/cms-remote-preview-client";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function CmsRemotePreviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (process.env.QAMARIYA_ENABLE_TEST_ROUTES !== "true" || !["ar", "en", "ru"].includes(locale)) notFound();
  return <CmsRemotePreviewClient locale={locale as "ar" | "en" | "ru"} />;
}
