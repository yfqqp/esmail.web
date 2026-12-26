import test from "node:test";
import assert from "node:assert/strict";
import { resolveCmsPublicOrigin } from "../lib/cms/cms-public-origin.mjs";
test("prefers the configured canonical origin", () => assert.equal(resolveCmsPublicOrigin({ configuredOrigin: "https://qamariya.example/", vercelHost: "deployment.vercel.app", nodeEnv: "production" }), "https://qamariya.example/"));
test("uses an explicit local Playwright origin ahead of deployment host", () => assert.equal(resolveCmsPublicOrigin({ configuredOrigin: "http://127.0.0.1:4173/", vercelHost: "deployment.vercel.app", nodeEnv: "production" }), "http://127.0.0.1:4173/"));
test("uses Vercel deployment hostname when canonical origin is absent", () => assert.equal(resolveCmsPublicOrigin({ vercelHost: "qamariya-git-feature.vercel.app", nodeEnv: "production" }), "https://qamariya-git-feature.vercel.app/"));
test("uses loopback in local development, not the legacy GitHub Pages URL", () => assert.equal(resolveCmsPublicOrigin({ nodeEnv: "development" }), "http://127.0.0.1:3000/"));
test("fails closed in production without an origin", () => assert.throws(() => resolveCmsPublicOrigin({ nodeEnv: "production" }), /not configured/));
test("rejects insecure, credentialed, path-bearing and malformed origins", () => {
 for (const configuredOrigin of ["http://qamariya.example", "https://user:pass@qamariya.example/", "https://qamariya.example/path", "https://qamariya.example/?x=1", "//qamariya.example", "not-a-url"]) assert.throws(() => resolveCmsPublicOrigin({ configuredOrigin }), /origin|URL/i);
});
test("rejects unsafe Vercel host values", () => {
 for (const vercelHost of ["https://evil.example", "evil.example/path", "evil.example?x=1", "evil.example#fragment", "evil.example\\@attacker.example"]) assert.throws(() => resolveCmsPublicOrigin({ vercelHost, nodeEnv: "production" }));
});
