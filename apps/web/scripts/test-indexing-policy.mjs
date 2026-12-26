import assert from "node:assert/strict";
import test from "node:test";
import { isIndexingAllowed } from "../lib/indexing-policy.mjs";

test("allows a production GitHub Pages build without Vercel environment variables", () => {
  assert.equal(isIndexingAllowed({ nodeEnv: "production", vercelEnv: undefined }), true);
});

test("allows an explicitly enabled non-preview production deployment", () => {
  assert.equal(isIndexingAllowed({ nodeEnv: "development", vercelEnv: undefined, override: "true" }), true);
});

test("keeps local development out of search indexes by default", () => {
  assert.equal(isIndexingAllowed({ nodeEnv: "development", vercelEnv: undefined }), false);
});

test("blocks Vercel preview and development deployments", () => {
  assert.equal(isIndexingAllowed({ nodeEnv: "production", vercelEnv: "preview", override: "true" }), false);
  assert.equal(isIndexingAllowed({ nodeEnv: "production", vercelEnv: "development" }), false);
});

test("allows only production Vercel deployments by default", () => {
  assert.equal(isIndexingAllowed({ nodeEnv: "production", vercelEnv: "production" }), true);
  assert.equal(isIndexingAllowed({ nodeEnv: "production", vercelEnv: "preview" }), false);
});

test("an explicit false override always disables indexing", () => {
  assert.equal(isIndexingAllowed({ nodeEnv: "production", vercelEnv: "production", override: "false" }), false);
});
