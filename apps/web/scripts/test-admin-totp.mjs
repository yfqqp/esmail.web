import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
process.env.QAMARIYA_ADMIN_EMAIL = "owner@example.com";
process.env.QAMARIYA_AUTH_SECRET = "test-auth-secret";
process.env.EMAILJS_PRIVATE_KEY = "test-emailjs-private-key";

const originalFetch = globalThis.fetch;
const store = new Map();
const token = "a".repeat(64);
const sessionStorageKey = "qamariya:admin:session:" + createHash("sha256").update(token).digest("hex");
store.set(sessionStorageKey, JSON.stringify({ email: "owner@example.com", role: "owner", createdAt: Date.now() }));

function mockRedis(command) {
  const [operation, ...args] = command;
  if (operation === "GET") return store.get(args[0]) ?? null;
  if (operation === "SET") {
    const [key, value, ...options] = args;
    if (options.includes("NX") && store.has(key)) return null;
    store.set(key, value);
    return "OK";
  }
  if (operation === "DEL") {
    let count = 0;
    for (const key of args) if (store.delete(key)) count += 1;
    return count;
  }
  if (operation === "INCR") {
    const value = Number(store.get(args[0]) ?? 0) + 1;
    store.set(args[0], String(value));
    return value;
  }
  if (operation === "EXPIRE") return 1;
  if (operation === "EVAL") {
    const [script, keyCountText, ...rest] = args;
    const keyCount = Number(keyCountText);
    const keys = rest.slice(0, keyCount);
    const values = rest.slice(keyCount);
    if (script.includes("EXISTS")) {
      if (store.has(keys[0])) return 0;
      store.set(keys[0], values[0]);
      store.set(keys[1], values[1]);
      store.delete(keys[2]);
      store.set(keys[3], values[2]);
      return 1;
    }
    if (script.includes("local raw = redis.call('GET'")) {
      const current = JSON.parse(store.get(keys[0]) ?? "[]");
      const index = current.indexOf(values[0]);
      if (index < 0) return 0;
      current.splice(index, 1);
      store.set(keys[0], JSON.stringify(current));
      return 1;
    }
    return 0;
  }
  throw new Error("Unexpected Redis operation: " + operation);
}

globalThis.fetch = async (url, options = {}) => {
  if (!String(url).includes("redis.example.test")) throw new Error("Unexpected network request");
  const command = JSON.parse(options.body);
  return Response.json({ result: mockRedis(command) });
};

const auth = await import("../lib/admin/admin-auth.mjs");
const totp = await import("../lib/admin/totp.mjs");
const request = () => new Request("https://qamariya.example/api/admin/auth", {
  headers: { cookie: "qam_admin_session=" + token }
});

test("owner can enroll TOTP, receive recovery codes and obtain AAL2", async () => {
  const setup = await auth.beginAdminTotpSetup(request());
  assert.equal(setup.status, 200);
  const setupData = await setup.json();
  assert.match(setupData.secret, /^[A-Z2-7]+$/);
  assert.match(setupData.provisioningUri, /^otpauth:\/\/totp\//);

  const confirmation = await auth.confirmAdminTotpSetup(request(), totp.createTotpCode(setupData.secret));
  assert.equal(confirmation.status, 200);
  const confirmationData = await confirmation.json();
  assert.equal(confirmationData.recoveryCodes.length, 8);

  const sessionResponse = await auth.getAdminSession(request());
  const session = await sessionResponse.json();
  assert.equal(session.totpEnabled, true);
  assert.equal(session.assuranceLevel, "aal2");
  const principal = await auth.resolveAdminPrincipal(request());
  assert.equal(principal.assuranceLevel, "aal2");
});

test("a recovery code elevates a fresh AAL1 session once and cannot be reused", async () => {
  const raw = JSON.parse(store.get(sessionStorageKey));
  delete raw.assuranceLevel;
  delete raw.aal2At;
  store.set(sessionStorageKey, JSON.stringify(raw));
  const recoveryCodes = JSON.parse(store.get("qamariya:admin:totp:recovery"));
  const recoveryCode = "0000000000";
  const { createHmac } = await import("node:crypto");
  const recoveryHash = createHmac("sha256", process.env.QAMARIYA_AUTH_SECRET).update("recovery:" + recoveryCode).digest("hex");
  const list = recoveryCodes.slice();
  list.push(recoveryHash);
  store.set("qamariya:admin:totp:recovery", JSON.stringify(list));

  const first = await auth.verifyAdminTotp(request(), recoveryCode);
  assert.equal(first.status, 200);
  assert.equal((await auth.getAdminSession(request()).then(value => value.json())).assuranceLevel, "aal2");

  const againSession = JSON.parse(store.get(sessionStorageKey));
  delete againSession.assuranceLevel;
  delete againSession.aal2At;
  store.set(sessionStorageKey, JSON.stringify(againSession));
  const second = await auth.verifyAdminTotp(request(), recoveryCode);
  assert.equal(second.status, 400);
  assert.equal((await second.json()).error, "INVALID_TOTP");
});

test.after(() => {
  globalThis.fetch = originalFetch;
});
