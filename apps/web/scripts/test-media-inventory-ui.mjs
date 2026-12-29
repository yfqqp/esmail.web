import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const root=new URL("../",import.meta.url);
const [workbench,page,inventory,api,quickPublish]=await Promise.all([
 readFile(new URL("lib/media/media-library-workbench.tsx",root),"utf8"),
 readFile(new URL("app/[locale]/admin/page.tsx",root),"utf8"),
 readFile(new URL("lib/media/media-asset-inventory.tsx",root),"utf8"),
 readFile(new URL("app/api/media/library/route.ts",root),"utf8"),
 readFile(new URL("lib/cms/cms-quick-publish-workspace.tsx",root),"utf8")
]);
test("admin media workspace is connected to the CSRF-protected upload client",()=>{
 assert.match(page,/new MediaUploadApiClient\(\{ getCsrfToken: \(\) => csrfToken \}\)/);
 assert.match(page,/uploadClient=\{mediaUploadClient\}/);
 assert.match(workbench,/await uploadClient\.upload\(file\)/);
});
test("remote inventory is rendered separately from local browser drafts",()=>{
 assert.match(workbench,/<MediaAssetInventory locale=\{locale\} cmsMediaUsage=\{cmsMediaUsage\} \/>/);
 assert.match(inventory,/payload\?\.data\?\.scope\s*!==\s*"registered-verified-assets"/);
 assert.match(inventory,/credentials\s*:\s*\"same-origin\"/);
 assert.match(inventory,/cache\s*:\s*\"no-store\"/);
});
test("inventory UI is localized and validates Cloudinary image origins",()=>{
 for(const phrase of ["الأصول الموثقة على Cloudinary","Verified Cloudinary assets","Проверенные ресурсы Cloudinary"])assert.ok(inventory.includes(phrase));
 assert.match(inventory,/url\.hostname\s*!==\s*\"res\.cloudinary\.com\"/);
});
test("inventory endpoint is a GET-only API route",()=>{
 assert.match(api,/export async function GET/);
 assert.doesNotMatch(api,/export async function (POST|DELETE|PUT)/);
});

test("verified Cloudinary assets can be selected directly into the publishing editor",()=>{\n assert.match(inventory,/onSelectAsset\?: \(asset: Asset\) => void/);\n assert.match(inventory,/t\.useInPost/);\n assert.match(quickPublish,/<MediaAssetInventory locale=\{locale\} onSelectAsset=/);\n assert.match(quickPublish,/assetId: asset\.publicId/);\n assert.match(quickPublish,/setShowMediaPicker\(false\)/);\n assert.match(quickPublish,/imageRequiredAlt/);\n});\n