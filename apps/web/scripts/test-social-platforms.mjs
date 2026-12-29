import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const expected = ["github", "instagram", "linkedin", "telegram", "youtube", "x", "tiktok", "vk", "tellonym", "website", "other"];

test("social platform contract stays consistent across API, storage and icon UI", async () => {
  const [api, migration, icons, manager, publicView, adminPage, cmsWorkspace] = await Promise.all([
    read("app/api/social-links/route.ts"),
    read("db/migrations/202612290002_qamariya_social_platforms.sql"),
    read("components/social-platform-icon.tsx"),
    read("lib/cms/social-links-manager.tsx"),
    read("app/[locale]/social/social-links-view.tsx"),
    read("app/[locale]/admin/page.tsx"),
    read("lib/cms/admin-cms-workspace.tsx")
  ]);

  for (const platform of expected) {
    assert.ok(api.includes('"'+platform+'"'), "API accepts "+platform);
    assert.ok(migration.includes("'"+platform+"'"), "database constraint accepts "+platform);
    assert.ok(manager.includes('"'+platform+'"') || manager.includes("value: \""+platform+"\""), "admin offers "+platform);
  }
  for (const platform of ["github","instagram","linkedin","telegram","youtube","x","tiktok","vk","tellonym","website","other"]) {
    assert.ok(icons.includes(platform+":") || icons.includes('platform === "'+platform+'"'), "shared icon set covers "+platform);
  }
  assert.ok(manager.includes("SocialPlatformIcon"), "admin shows selected platform icon");
  assert.ok(publicView.includes("SocialPlatformIcon"), "public cards show platform icon");
  assert.ok(manager.includes("suggestedProfileUrl"), "username can suggest a profile URL");
  assert.ok(manager.includes("async function move("), "admin supports direct account reordering");
  assert.ok(manager.includes("aria-label={words.moveUp}"), "reordering controls are accessible");
  assert.ok(manager.includes("aria-label={words.preview}"), "draft preview is available before saving");
  assert.ok(api.includes('action === "reorder"'), "API exposes a dedicated reorder action");
  assert.ok(api.includes("jsonb_to_recordset"), "reordering is persisted in one database statement");
  assert.ok(manager.includes('action: "reorder"'), "admin sends one atomic reorder request");
  assert.ok(publicView.startsWith('"use client";'), "public view has the client directive first");
  assert.ok(publicView.includes("isSafeExternalUrl"), "public cards reject unsafe external URL schemes");
  assert.ok(manager.startsWith('"use client";'), "client directive remains first for Next.js");
  assert.ok(adminPage.includes('type WorkspaceTab = "content" | "media" | "social" | "ai" | "audit"'), "admin has a dedicated social workspace tab");
  assert.ok(adminPage.includes("<SocialLinksManager locale={locale} csrfToken={csrfToken} />"), "social manager is rendered in its own admin section");
  assert.ok(adminPage.includes('aria-label={locale === "ar" ? "أقسام لوحة الإدارة"'), "admin navigation label is localized");
  assert.ok(cmsWorkspace.includes("CmsRemoteAdminWorkbench") && !cmsWorkspace.includes("SocialLinksManager"), "content editor stays separate from social account management");
});
