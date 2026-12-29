import { notFound } from "next/navigation";
import { VisualEditorWorkbench } from "../../../lib/editor/visual-editor-workbench";

export const dynamic = "force-dynamic";

export default async function EditorPreviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (process.env.NODE_ENV !== "development" || !["ar", "en", "ru"].includes(locale)) notFound();
  return <VisualEditorWorkbench />;
}
