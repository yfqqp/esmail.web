"use client";

import { useMemo } from "react";
import { CmsApiClient } from "./cms-api-client.mjs";
import { CmsRemoteAdminWorkbench } from "./cms-remote-admin-workbench";
import { CmsWorkbenchRemoteDataSource } from "./cms-workbench-remote-data-source.mjs";

export function CmsRemotePreviewClient({ locale }: { locale: "ar" | "en" | "ru" }) {
  const dataSource = useMemo(() => {
    const client = new CmsApiClient({
      getCsrfToken: async () => "preview-only-csrf-token"
    });
    return new CmsWorkbenchRemoteDataSource({ client, maxDocuments: 100, pageSize: 50 });
  }, []);

  return <CmsRemoteAdminWorkbench locale={locale} dataSource={dataSource} />;
}
