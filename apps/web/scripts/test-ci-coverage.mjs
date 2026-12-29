import test from "node:test";
import assert from "node:assert/strict";
import { findMissingCiTestScripts } from "./check-ci-coverage.mjs";

test("reports every test script missing from the CI workflow", () => {
  const pkg = { scripts: {
    "test:cms": "node test-cms.mjs",
    "test:editor": "node test-editor.mjs",
    "lint": "eslint .",
  } };
  const workflow = "npm run test:cms --workspace @qamariya/web";
  assert.deepEqual(findMissingCiTestScripts(pkg, workflow), ["test:editor"]);
});

test("accepts complete coverage and ignores non-test scripts", () => {
  const pkg = { scripts: {
    "test:cms": "node test-cms.mjs",
    "build": "next build",
  } };
  const workflow = "npm run test:cms --workspace @qamariya/web";
  assert.deepEqual(findMissingCiTestScripts(pkg, workflow), []);
});

test("rejects malformed package and workflow inputs", () => {
  assert.throws(() => findMissingCiTestScripts({}, "workflow"), /scripts object/);
  assert.throws(() => findMissingCiTestScripts({ scripts: {} }, ""), /non-empty text/);
});
