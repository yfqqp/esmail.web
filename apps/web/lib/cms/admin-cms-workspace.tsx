"use client";

import { useMemo } from "react";
import { CmsApiClient } from "./cms-api-client.mjs";
import { CmsWorkbenchRemoteDataSource } from "./cms-workbench-remote-data-source.mjs";
import { CmsRemoteAdminWorkbench } from "./cms-remote-admin-workbench";
import { CmsQuickPublishWorkspace } from "./cms-quick-publish-workspace";
import type { MediaUploadApiClient } from "../media/media-upload-api-client.mjs";

const securityNote = {
  ar: "يمكنك إنشاء المسودات وتحريرها بسهولة. النشر والأرشفة وسجل التدقيق تتطلب تحققاً بعامل ثانٍ (AAL2)، ولن نخفّض هذه الحماية.",
  en: "Create and edit drafts in the simple publishing space. Publishing, archiving and audit history require a second factor (AAL2); this security requirement will not be weakened.",
  ru: "Создавайте и редактируйте черновики в простом редакторе. Публикация, архивирование и журнал аудита требуют второго фактора (AAL2); мы не будем ослаблять эту защиту."
} as const;

export function AdminCmsWorkspace({ locale, csrfToken, onOpenMediaLibrary, onMediaUsageChange, uploadClient }: { locale: "ar" | "en" | "ru"; csrfToken: string; onOpenMediaLibrary?: () => void; uploadClient?: MediaUploadApiClient; onMediaUsageChange?: (usage: Array<{ assetId?: string; url: string; documentCount: number; placementCount: number; matchType: "verified-id" | "url-only" }> | null) => void }) {
  const dataSource = useMemo(() => {
    const client = new CmsApiClient({ getCsrfToken: async () => csrfToken });
    return new CmsWorkbenchRemoteDataSource({ client, maxDocuments: 500, pageSize: 100 });
  }, [csrfToken]);
  return <div role="region" aria-label={locale === "ar" ? "إدارة الموقع" : locale === "ru" ? "Управление сайтом" : "Website management"}>
    <CmsQuickPublishWorkspace locale={locale} csrfToken={csrfToken} onOpenMediaLibrary={onOpenMediaLibrary} uploadClient={uploadClient} />
    <details className="qam-advanced-management">
      <summary>{locale === "ar" ? "الإدارة المتقدمة" : locale === "ru" ? "Расширенное управление" : "Advanced management"}</summary>
      <aside role="note" aria-label={locale === "ar" ? "متطلبات الأمان" : locale === "ru" ? "Требования безопасности" : "Security requirements"} style={{ margin: "16px 0 20px", padding: "14px 16px", borderRadius: "14px", background: "#f3f5f8", color: "#46505d", fontSize: "13px", lineHeight: 1.8 }}>
        {securityNote[locale]}
      </aside>
      <CmsRemoteAdminWorkbench locale={locale} dataSource={dataSource} csrfToken={csrfToken} onOpenMediaLibrary={onOpenMediaLibrary} onMediaUsageChange={onMediaUsageChange} />
    </details>
    <style jsx>{`
      .qam-advanced-management{margin-top:24px;border:1px solid #0e11171b;border-radius:14px;background:#ffffff80;padding:0 16px}
      .qam-advanced-management>summary{min-height:54px;display:flex;align-items:center;cursor:pointer;color:#344054;font-size:13px;font-weight:650;list-style-position:inside}
      .qam-advanced-management[open]>summary{border-bottom:1px solid #0e11171b}
    `}</style>
  </div>;
}
