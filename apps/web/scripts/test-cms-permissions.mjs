import assert from "node:assert/strict";
import test from "node:test";
import { hasCmsCapability, isCmsAal2Required } from "../lib/cms/permissions.mjs";

const capabilities = [
  "content:read", "content:write", "content:review", "content:publish",
  "content:archive", "content:reorder", "audit:read", "ai:manage", "media:upload", "media:manage"
];
const roles = {
  owner: capabilities,
  admin: capabilities,
  editor: ["content:read", "content:write", "content:review", "media:upload"],
  translator: ["content:read", "content:write"],
  viewer: ["content:read"]
};
const aal2Only = new Set(["content:publish", "content:archive", "content:reorder", "audit:read", "ai:manage", "media:manage"]);
const principal = (role, assuranceLevel = "aal2", overrides = {}) => ({
  id: "actor-" + role,
  roles: [role],
  authenticated: true,
  assuranceLevel,
  ...overrides
});

test("enforces the complete role-to-capability matrix at AAL2", () => {
  for (const [role, allowed] of Object.entries(roles)) {
    for (const capability of capabilities) {
      assert.equal(
        hasCmsCapability(principal(role, "aal2"), capability),
        allowed.includes(capability),
        role + " -> " + capability
      );
    }
  }
});

test("requires AAL2 for privileged capabilities without changing basic role grants", () => {
  for (const role of Object.keys(roles)) {
    for (const capability of capabilities) {
      const expected = roles[role].includes(capability) && !aal2Only.has(capability);
      assert.equal(
        hasCmsCapability(principal(role, "aal1"), capability),
        expected,
        "AAL1 " + role + " -> " + capability
      );
    }
  }
});

test("rejects malformed, unauthenticated and partially invalid principals", () => {
  const invalid = [
    null,
    undefined,
    {},
    principal("owner", "aal2", { authenticated: false }),
    principal("owner", "aal2", { id: "" }),
    principal("owner", "aal2", { id: "   " }),
    principal("owner", "aal2", { id: "x".repeat(257) }),
    principal("owner", "aal2", { roles: [] }),
    principal("owner", "aal2", { roles: "owner" }),
    principal("owner", "aal2", { roles: ["owner", "root"] }),
    principal("owner", "aal2", { assuranceLevel: "aal3" }),
    principal("owner", "aal2", { assuranceLevel: null })
  ];
  for (const candidate of invalid) {
    for (const capability of capabilities) {
      assert.equal(hasCmsCapability(candidate, capability), false);
    }
  }
});

test("rejects unknown capabilities and unknown roles instead of partially authorizing", () => {
  assert.equal(hasCmsCapability(principal("owner"), "system:root"), false);
  assert.equal(hasCmsCapability(principal("root"), "content:read"), false);
  assert.equal(hasCmsCapability(principal("viewer", "aal2", { roles: ["viewer", "root"] }), "content:read"), false);
});

test("keeps viewer and translator privileges narrow even with AAL2", () => {
  for (const capability of ["content:publish", "content:archive", "content:reorder", "audit:read", "ai:manage", "media:manage", "media:upload"]) {
    assert.equal(hasCmsCapability(principal("viewer"), capability), false);
    assert.equal(hasCmsCapability(principal("translator"), capability), false);
  }
});

test("identifies AAL2 step-up separately from ordinary role denial", () => {
  for (const capability of aal2Only) {
    assert.equal(isCmsAal2Required(principal("owner", "aal1"), capability), true, capability);
    assert.equal(isCmsAal2Required(principal("owner", "aal2"), capability), false, capability);
    assert.equal(isCmsAal2Required(principal("editor", "aal1"), capability), false, capability);
  }
  assert.equal(isCmsAal2Required(principal("owner", "aal1"), "content:write"), false);
  assert.equal(isCmsAal2Required(principal("owner", "aal1", { authenticated: false }), "content:publish"), false);
});
