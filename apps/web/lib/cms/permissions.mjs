const ROLE_CAPABILITIES = Object.freeze({
  owner: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "audit:read", "ai:manage", "media:upload", "media:manage"],
  admin: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "audit:read", "ai:manage", "media:upload", "media:manage"],
  editor: ["content:read", "content:write", "content:review", "media:upload"],
  translator: ["content:read", "content:write"],
  viewer: ["content:read"]
});

const AAL2_CAPABILITIES = new Set(["content:publish", "content:archive", "audit:read", "ai:manage", "media:manage"]);

export function hasCmsCapability(principal, capability) {
  if (!principal || principal.authenticated !== true || typeof principal.id !== "string" || !principal.id.trim()) return false;
  if (AAL2_CAPABILITIES.has(capability) && principal.assuranceLevel !== "aal2") return false;
  return Array.isArray(principal.roles) && principal.roles.some((role) => ROLE_CAPABILITIES[role]?.includes(capability) ?? false);
}
