export type CmsRole = "owner" | "admin" | "editor" | "translator" | "viewer";
export type CmsCapability = "content:read" | "content:write" | "content:review" | "content:publish" | "content:archive" | "audit:read";

const ROLE_CAPABILITIES: Readonly<Record<CmsRole, readonly CmsCapability[]>> = {
  owner: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "audit:read"],
  admin: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "audit:read"],
  editor: ["content:read", "content:write", "content:review"],
  translator: ["content:read", "content:write"],
  viewer: ["content:read"]
};

export interface CmsPrincipal {
  id: string;
  roles: readonly CmsRole[];
  authenticated: boolean;
  assuranceLevel: "aal1" | "aal2";
}

export function hasCmsCapability(principal: CmsPrincipal, capability: CmsCapability): boolean {
  if (!principal.authenticated || !principal.id.trim()) return false;
  if (capability === "content:publish" || capability === "content:archive" || capability === "audit:read") {
    if (principal.assuranceLevel !== "aal2") return false;
  }
  return principal.roles.some((role) => ROLE_CAPABILITIES[role]?.includes(capability) ?? false);
}
