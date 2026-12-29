const ROLE_CAPABILITIES = Object.freeze({
  owner: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "content:reorder", "audit:read", "ai:manage", "media:upload", "media:manage"],
  admin: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "content:reorder", "audit:read", "ai:manage", "media:upload", "media:manage"],
  editor: ["content:read", "content:write", "content:review", "media:upload"],
  translator: ["content:read", "content:write"],
  viewer: ["content:read"]
});

const VALID_CAPABILITIES = new Set(Object.values(ROLE_CAPABILITIES).flat());
const VALID_ROLES = new Set(Object.keys(ROLE_CAPABILITIES));
const AAL2_CAPABILITIES = new Set(["content:publish", "content:archive", "content:reorder", "audit:read", "ai:manage", "media:manage"]);

export function isCmsAal2Required(principal, capability) {
  return Boolean(principal && principal.authenticated === true &&
    typeof principal.id === "string" && principal.id.trim().length > 0 && principal.id.length <= 256 &&
    Array.isArray(principal.roles) && principal.roles.length > 0 &&
    principal.roles.every((role) => VALID_ROLES.has(role)) &&
    principal.assuranceLevel === "aal1" &&
    AAL2_CAPABILITIES.has(capability) &&
    principal.roles.some((role) => ROLE_CAPABILITIES[role].includes(capability)));
}

export function hasCmsCapability(principal, capability) {
  if (!principal || principal.authenticated !== true ||
      typeof principal.id !== "string" || !principal.id.trim() || principal.id.length > 256 ||
      !Array.isArray(principal.roles) || principal.roles.length === 0 ||
      !principal.roles.every((role) => VALID_ROLES.has(role)) ||
      !["aal1", "aal2"].includes(principal.assuranceLevel) ||
      !VALID_CAPABILITIES.has(capability)) {
    return false;
  }
  if (AAL2_CAPABILITIES.has(capability) && principal.assuranceLevel !== "aal2") return false;
  return principal.roles.some((role) => ROLE_CAPABILITIES[role].includes(capability));
}
