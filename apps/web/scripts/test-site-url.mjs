import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSiteUrl } from "../lib/site-url.mjs";

test("normalizes an HTTPS origin and removes trailing slashes", () => {
  assert.equal(normalizeSiteUrl("https://example.com///"), "https://example.com");
  assert.equal(normalizeSiteUrl("https://example.com/qamariya/"), "https://example.com/qamariya");
});

test("preserves a GitHub Pages project subpath", () => {
  assert.equal(normalizeSiteUrl("https://yfqqp.github.io/esmail.web/"), "https://yfqqp.github.io/esmail.web");
});

test("allows local HTTP development URLs", () => {
  assert.equal(normalizeSiteUrl("http://localhost:3000/"), "http://localhost:3000");
  assert.equal(normalizeSiteUrl("http://127.0.0.1:4173/"), "http://127.0.0.1:4173");
});

test("rejects insecure remote URLs and malformed input", () => {
  for (const value of ["http://example.com", "javascript:alert(1)", "//example.com", "", " https://example.com"]) {
    assert.throws(() => normalizeSiteUrl(value));
  }
});

test("rejects embedded credentials, query strings and fragments", () => {
  for (const value of ["https://user:pass@example.com", "https://example.com/?token=x", "https://example.com/#section"]) {
    assert.throws(() => normalizeSiteUrl(value));
  }
});
