import { notFound } from "next/navigation";
import { CmsAdminWorkbench } from "../../../lib/cms/cms-admin-workbench";

export const dynamic = "force-dynamic";

export default async function CmsPreviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (process.env.NODE_ENV !== "development" || !["ar", "en", "ru"].includes(locale)) notFound();
  return <CmsAdminWorkbench locale={locale as "ar" | "en" | "ru"} />;
}
