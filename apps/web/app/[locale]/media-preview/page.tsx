import { notFound } from "next/navigation";
import { MediaLibraryWorkbench } from "../../../lib/media/media-library-workbench";

export const dynamic = "force-dynamic";

export default async function MediaPreviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (process.env.NODE_ENV !== "development" || !["ar", "en", "ru"].includes(locale)) notFound();
  return <MediaLibraryWorkbench locale={locale as "ar" | "en" | "ru"} />;
}
