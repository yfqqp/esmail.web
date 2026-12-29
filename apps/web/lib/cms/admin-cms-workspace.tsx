"use client";

import { useMemo } from "react";
import { CmsApiClient } from "./cms-api-client.mjs";
import { CmsWorkbenchRemoteDataSource } from "./cms-workbench-remote-data-source.mjs";
import { CmsRemoteAdminWorkbench } from "./cms-remote-admin-workbench";

const securityNote = {
  ar: "يمكنك إنشاء المسودات وتحريرها وإرسالها للمراجعة. النشر والأرشفة وسجل التدقيق تتطلب تحققًا بعامل ثانٍ (AAL2)، ولن نخفّض هذه الحماية.",
  en: "Draft creation, editing and review are available. Publishing, archiving and audit history require a second factor (AAL2); this security requirement will not be weakened.",
  ru: "Создание черновиков, редактирование и отправка на проверку доступны. Публикация, архивирование и журнал аудита требуют второго фактора (AAL2); мы не будем ослаблять эту защиту."
} as const;

export function AdminCmsWorkspace({ locale, csrfToken, onOpenMediaLibrary, onMediaUsageChange }: { locale: "ar" | "en" | "ru"; csrfToken: string; onOpenMediaLibrary?: () => void; onMediaUsageChange?: (usage: Array<{ assetId?: string; url: string; documentCount: number; placementCount: number; matchType: "verified-id" | "url-only" }> | null) => void }) {
  const dataSource = useMemo(() => {
    const client = new CmsApiClient({
      getCsrfToken: async () => csrfToken
    });
    return new CmsWorkbenchRemoteDataSource({ client, maxDocuments: 500, pageSize: 100 });
  }, [csrfToken]);
  return <div role="region" aria-label={locale === "ar" ? "إدارة الموقع" : locale === "ru" ? "Управление сайтом" : "Website management"}>
    <aside role="note" aria-label={locale === "ar" ? "متطلبات الأمان" : locale === "ru" ? "Требования безопасности" : "Security requirements"} style={{ margin: "0 0 20px", padding: "14px 16px", borderRadius: "14px", background: "#f3f5f8", color: "#46505d", fontSize: "13px", lineHeight: 1.8 }}>
      {securityNote[locale]}
    </aside>
    <CmsRemoteAdminWorkbench locale={locale} dataSource={dataSource} csrfToken={csrfToken} onOpenMediaLibrary={onOpenMediaLibrary} onMediaUsageChange={onMediaUsageChange} />
  </div>;
}
