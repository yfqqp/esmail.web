import test from "node:test";
import assert from "node:assert/strict";

process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
process.env.QAMARIYA_ADMIN_EMAIL = "owner@example.com";
process.env.QAMARIYA_AUTH_SECRET = "test-auth-secret";
process.env.EMAILJS_PRIVATE_KEY = "test-emailjs-private-key";

const originalFetch = globalThis.fetch;
let sentCode = "";
let evalResult = 1;

function mockFetch(url, options = {}) {
  if (String(url).includes("emailjs.com")) {
    const payload = JSON.parse(options.body);
    assert.equal(payload.template_id, "template_6p3rtkj", "OTP must use the owner notification template");
    assert.equal(payload.accessToken, "test-emailjs-private-key", "EmailJS strict mode must receive the private access token");
    assert.equal(payload.template_params.email, "owner@example.com");
    const match = payload.template_params.message.match(/(?:code: |رمز دخول إدارة قمرية: )(\d{6})/);
    sentCode = match?.[1] ?? "";
    return Promise.resolve(new Response("OK", { status: 200 }));
  }
  const command = JSON.parse(options.body);
  let result = "OK";
  if (command[0] === "INCR") result = 1;
  if (command[0] === "EXPIRE") result = 1;
  if (command[0] === "DEL") result = 1;
  if (command[0] === "EVAL") result = evalResult;
  if (command[0] === "GET") result = JSON.stringify({ email: "owner@example.com", role: "owner", createdAt: Date.now() });
  return Promise.resolve(Response.json({ result }));
}

globalThis.fetch = mockFetch;
const auth = await import("../lib/admin/admin-auth.mjs");
const totp = await import("../lib/admin/totp.mjs");

test("owner OTP is delivered only after a Redis cooldown is acquired", async () => {
  const response = await auth.requestAdminOtp(new Request("https://qamariya.example/api/admin/auth", {
    method: "POST",
    headers: { "x-forwarded-for": "203.0.113.10" }
  }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).expiresIn, 300);
  assert.match(sentCode, /^\d{6}$/);
});

test("valid OTP creates an HttpOnly, Secure, SameSite=Strict owner session cookie", async () => {
  const response = await auth.verifyAdminOtp(sentCode);
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Max-Age=28800/);
});

test("incorrect OTP is rejected without creating a session", async () => {
  evalResult = 0;
  const response = await auth.verifyAdminOtp("000000");
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "INVALID_OTP");
});

test("session lookup rejects missing cookies", async () => {
  const response = await auth.getAdminSession(new Request("https://qamariya.example/api/admin/auth"));
  assert.equal(response.status, 401);
  assert.equal((await response.json()).authenticated, false);
});

test("TOTP follows RFC 6238, validates a narrow time window and creates an authenticator URI", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(totp.createTotpCode(secret, 59000), "287082");
  assert.equal(totp.verifyTotpCode(secret, "287082", 59000), true);
  assert.equal(totp.verifyTotpCode(secret, "287083", 59000), false);
  assert.equal(totp.verifyTotpCode(secret, "287082", 59000 + 120000, 1), false);
  const generated = totp.createTotpSecret();
  assert.equal(totp.decodeBase32(generated).length, 20);
  assert.match(totp.createTotpProvisioningUri(generated, "owner@example.com"), /^otpauth:\/\/totp\//);
});

test.after(() => {
  globalThis.fetch = originalFetch;
});
