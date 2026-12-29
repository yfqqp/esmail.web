export type CmsRole = "owner" | "admin" | "editor" | "translator" | "viewer";
export type CmsCapability = "content:read" | "content:write" | "content:review" | "content:publish" | "content:archive" | "content:reorder" | "audit:read" | "ai:manage" | "media:upload" | "media:manage";
export interface CmsPrincipal {
  id: string;
  roles: readonly CmsRole[];
  authenticated: boolean;
  assuranceLevel: "aal1" | "aal2";
}
export function hasCmsCapability(principal: CmsPrincipal | null, capability: CmsCapability): boolean;\nexport function isCmsAal2Required(principal: CmsPrincipal | null, capability: CmsCapability): boolean;
