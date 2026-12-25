"use client";

import { useMemo } from "react";
import { CmsApiClient } from "./cms-api-client.mjs";
import { CmsWorkbenchRemoteDataSource } from "./cms-workbench-remote-data-source.mjs";
import { CmsRemoteAdminWorkbench } from "./cms-remote-admin-workbench";

export function AdminCmsWorkspace({ locale, csrfToken }: { locale: "ar" | "en" | "ru"; csrfToken: string }) {
  const dataSource = useMemo(() => {
    const client = new CmsApiClient({
      getCsrfToken: async () => csrfToken
    });
    return new CmsWorkbenchRemoteDataSource({ client, maxDocuments: 500, pageSize: 100 });
  }, [csrfToken]);
  return <CmsRemoteAdminWorkbench locale={locale} dataSource={dataSource} />;
}
