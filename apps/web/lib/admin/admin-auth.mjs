import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { createTotpProvisioningUri, createTotpSecret, verifyTotpCode } from "./totp.mjs";

const OTP_TTL_SECONDS = 300;
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const EMAILJS_SERVICE_ID = "service_7u2ntpf";
const EMAILJS_TEMPLATE_ID = "template_6p3rtkj";
const EMAILJS_PUBLIC_KEY = "t_Q0ZFCO4oKsLGLJu";

function config() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const adminEmail = process.env.QAMARIYA_ADMIN_EMAIL;
  const secret = process.env.QAMARIYA_AUTH_SECRET;
  const emailjsPrivateKey = process.env.EMAILJS_PRIVATE_KEY;
  if (!url || !token || !adminEmail || !secret || !emailjsPrivateKey) throw new Error("ADMIN_AUTH_NOT_CONFIGURED");
  return { url: url.replace(/\/$/, ""), token, adminEmail: adminEmail.trim().toLowerCase(), secret, emailjsPrivateKey };
}

async function redis(command) {
  const { url, token } = config();
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store"
  });
  if (!response.ok) throw new Error("REDIS_REQUEST_FAILED");
  const payload = await response.json();
  if (payload.error) throw new Error("REDIS_COMMAND_FAILED");
  return payload.result;
}

const TOTP_SECRET_KEY = "qamariya:admin:totp:secret";
const TOTP_PENDING_KEY = "qamariya:admin:totp:pending";
const TOTP_RECOVERY_KEY = "qamariya:admin:totp:recovery";

function encryptTotpSecret(value, secret) {
  const key = createHash("sha256").update(secret).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

function decryptTotpSecret(value, secret) {
  const [ivValue, tagValue, ciphertextValue] = String(value).split(".");
  if (!ivValue || !tagValue || !ciphertextValue) throw new Error("TOTP_SECRET_INVALID");
  const key = createHash("sha256").update(secret).digest();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextValue, "base64url")), decipher.final()]).toString("utf8");
}

function digest(value, secret) {
  return createHmac("sha256", secret).update(value).digest("hex");
}
function sessionKey(token) {
  return `qamariya:admin:session:${createHash("sha256").update(token).digest("hex")}`;
}
function readCookie(request) {
  const header = request.headers.get("cookie") ?? "";
  const item = header.split(";").map(value => value.trim()).find(value => value.startsWith("qam_admin_session="));
  if (!item) return "";
  try {
    return decodeURIComponent(item.slice("qam_admin_session=".length));
  } catch {
    return "";
  }
}
function secureCookie(value, maxAge) {
  return `qam_admin_session=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "Pragma": "no-cache", "X-Content-Type-Options": "nosniff", ...headers }
  });
}
function requestOriginIsTrusted(request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  return origin === new URL(request.url).origin && site !== "cross-site";
}
function clientFingerprint(request, secret) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return digest(forwarded.slice(0, 100), secret).slice(0, 32);
}

async function sendOtpEmail(email, code) {
  const { emailjsPrivateKey } = config();
  const now = new Date();
  const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: EMAILJS_SERVICE_ID,
      template_id: EMAILJS_TEMPLATE_ID,
      user_id: EMAILJS_PUBLIC_KEY,
      accessToken: emailjsPrivateKey,
      template_params: {
        from_name: "QAMARIYA Security",
        from_email: email,
        to_name: "Esmail",
        name: "Esmail",
        email,
        message: `رمز دخول إدارة قمرية: ${code}\nQAMARIYA admin sign-in code: ${code}\nينتهي الرمز خلال 5 دقائق. لا تشاركه مع أحد.`,
        date: now.toLocaleDateString("en-GB", { timeZone: "UTC" }),
        time: now.toLocaleTimeString("en-GB", { timeZone: "UTC" }),
        reply_to: email
      }
    }),
    cache: "no-store"
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    console.error("QAMARIYA admin OTP email delivery failed", { status: response.status, detail });
    throw new Error("OTP_EMAIL_DELIVERY_FAILED");
  }
}

export async function requestAdminOtp(request) {
  const { adminEmail, secret } = config();
  const fingerprint = clientFingerprint(request, secret);
  const globalCooldown = await redis(["SET", "qamariya:admin:otp:global-cooldown", "1", "EX", "60", "NX"]);
  const cooldown = await redis(["SET", `qamariya:admin:otp:cooldown:${fingerprint}`, "1", "EX", "60", "NX"]);
  if (globalCooldown !== "OK" || cooldown !== "OK") {
    return json({ error: "OTP_RATE_LIMITED" }, 429, { "Retry-After": "60" });
  }

  const hourlyKey = `qamariya:admin:otp:hour:${fingerprint}`;
  const globalHourlyKey = "qamariya:admin:otp:global-hour";
  const [hourlyCount, globalHourlyCount] = await Promise.all([
    redis(["INCR", hourlyKey]),
    redis(["INCR", globalHourlyKey])
  ]).then(values => values.map(Number));
  if (hourlyCount === 1) await redis(["EXPIRE", hourlyKey, "3600"]);
  if (globalHourlyCount === 1) await redis(["EXPIRE", globalHourlyKey, "3600"]);
  if (hourlyCount > 5 || globalHourlyCount > 5) {
    return json({ error: "OTP_RATE_LIMITED" }, 429, { "Retry-After": "3600" });
  }

  const code = String(randomInt(100000, 1000000));
  const codeHash = digest(`${adminEmail}:${code}`, secret);
  await redis(["SET", "qamariya:admin:otp:challenge", codeHash, "EX", String(OTP_TTL_SECONDS)]);
  try {
    await sendOtpEmail(adminEmail, code);
  } catch {
    await redis(["DEL", "qamariya:admin:otp:challenge"]);
    return json({ error: "OTP_DELIVERY_FAILED" }, 502);
  }
  return json({ ok: true, expiresIn: OTP_TTL_SECONDS });
}

export async function verifyAdminOtp(code) {
  const { adminEmail, secret } = config();
  if (!/^\d{6}$/.test(code)) return json({ error: "INVALID_OTP" }, 400);

  const token = randomBytes(32).toString("hex");
  const key = sessionKey(token);
  const session = JSON.stringify({ email: adminEmail, role: "owner", createdAt: Date.now() });
  const expected = digest(`${adminEmail}:${code}`, secret);
  const script = `
    local challenge = redis.call('GET', KEYS[1])
    if not challenge then return -1 end
    local attempts = redis.call('INCR', KEYS[2])
    if attempts == 1 then redis.call('EXPIRE', KEYS[2], 300) end
    if attempts > 5 then redis.call('DEL', KEYS[1]); return -2 end
    if challenge ~= ARGV[1] then
      if attempts >= 5 then redis.call('DEL', KEYS[1]) end
      return 0
    end
    redis.call('SET', KEYS[3], ARGV[2], 'EX', ARGV[3])
    redis.call('DEL', KEYS[1], KEYS[2])
    return 1
  `;
  const result = Number(await redis(["EVAL", script, "3",
    "qamariya:admin:otp:challenge",
    "qamariya:admin:otp:attempts",
    key,
    expected,
    session,
    String(SESSION_TTL_SECONDS)
  ]));
  if (result === -1) return json({ error: "OTP_EXPIRED" }, 410);
  if (result === -2) return json({ error: "OTP_ATTEMPTS_EXCEEDED" }, 429);
  if (result !== 1) return json({ error: "INVALID_OTP" }, 400);
  return json({ ok: true, expiresIn: SESSION_TTL_SECONDS }, 200, {
    "Set-Cookie": secureCookie(token, SESSION_TTL_SECONDS)
  });
}

async function readOwnerSession(request) {
  const { adminEmail } = config();
  const token = readCookie(request);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const raw = await redis(["GET", sessionKey(token)]);
  if (!raw) return null;
  let session;
  try { session = JSON.parse(raw); } catch { return null; }
  if (session.email !== adminEmail || session.role !== "owner") return null;
  return { token, session };
}

async function elevateSession(token, session) {
  session.assuranceLevel = "aal2";
  session.aal2At = Date.now();
  await redis(["SET", sessionKey(token), JSON.stringify(session), "EX", String(SESSION_TTL_SECONDS)]);
}

export async function beginAdminTotpSetup(request) {
  const owner = await readOwnerSession(request);
  if (!owner) return json({ error: "ADMIN_SESSION_REQUIRED" }, 401);
  const existing = await redis(["GET", TOTP_SECRET_KEY]);
  if (existing) return json({ error: "TOTP_ALREADY_ENABLED" }, 409);
  const { adminEmail, secret } = config();
  const totpSecret = createTotpSecret();
  await redis(["SET", TOTP_PENDING_KEY, encryptTotpSecret(totpSecret, secret), "EX", "600"]);
  return json({ ok: true, secret: totpSecret, provisioningUri: createTotpProvisioningUri(totpSecret, adminEmail) });
}

export async function confirmAdminTotpSetup(request, code) {
  const owner = await readOwnerSession(request);
  if (!owner) return json({ error: "ADMIN_SESSION_REQUIRED" }, 401);
  const { secret } = config();
  const setupAttemptsKey = "qamariya:admin:totp:setup-attempts:" + createHash("sha256").update(owner.token).digest("hex");
  const setupAttempts = Number(await redis(["INCR", setupAttemptsKey]));
  if (setupAttempts === 1) await redis(["EXPIRE", setupAttemptsKey, "600"]);
  if (setupAttempts > 5) return json({ error: "TOTP_ATTEMPTS_EXCEEDED" }, 429);
  const pending = await redis(["GET", TOTP_PENDING_KEY]);
  if (!pending) return json({ error: "TOTP_SETUP_EXPIRED" }, 410);
  let totpSecret;
  try { totpSecret = decryptTotpSecret(pending, secret); } catch { return json({ error: "TOTP_SETUP_INVALID" }, 400); }
  if (!verifyTotpCode(totpSecret, code)) return json({ error: "INVALID_TOTP" }, 400);
  const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(5).toString("hex").toUpperCase());
  const recoveryHashes = recoveryCodes.map(value => digest("recovery:" + value, secret));
  const elevatedSession = { ...owner.session, assuranceLevel: "aal2", aal2At: Date.now() };
  const enrollScript = "if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end\n" +
    "redis.call('SET', KEYS[1], ARGV[1], 'EX', '31536000')\n" +
    "redis.call('SET', KEYS[2], ARGV[2], 'EX', '31536000')\n" +
    "redis.call('DEL', KEYS[3])\n" +
    "redis.call('SET', KEYS[4], ARGV[3], 'EX', ARGV[4])\n" +
    "return 1";
  const enrolled = Number(await redis(["EVAL", enrollScript, "4", TOTP_SECRET_KEY, TOTP_RECOVERY_KEY, TOTP_PENDING_KEY, sessionKey(owner.token), pending, JSON.stringify(recoveryHashes), JSON.stringify(elevatedSession), String(SESSION_TTL_SECONDS)]));
  if (enrolled !== 1) return json({ error: "TOTP_ALREADY_ENABLED" }, 409);
  await redis(["DEL", setupAttemptsKey]);
  return json({ ok: true, recoveryCodes, assuranceLevel: "aal2" });
}

export async function verifyAdminTotp(request, code) {
  const owner = await readOwnerSession(request);
  if (!owner) return json({ error: "ADMIN_SESSION_REQUIRED" }, 401);
  const { secret } = config();
  const attemptsKey = "qamariya:admin:totp:attempts:" + createHash("sha256").update(owner.token).digest("hex");
  const attempts = Number(await redis(["INCR", attemptsKey]));
  if (attempts === 1) await redis(["EXPIRE", attemptsKey, "300"]);
  if (attempts > 10) return json({ error: "TOTP_ATTEMPTS_EXCEEDED" }, 429);
  const encrypted = await redis(["GET", TOTP_SECRET_KEY]);
  if (!encrypted) return json({ error: "TOTP_NOT_CONFIGURED" }, 409);
  let totpSecret;
  try { totpSecret = decryptTotpSecret(encrypted, secret); } catch { return json({ error: "TOTP_SECRET_INVALID" }, 503); }
  let valid = verifyTotpCode(totpSecret, code);
  if (!valid && typeof code === "string" && /^[A-F0-9]{10}$/.test(code)) {
    const recoveryHash = digest("recovery:" + code, secret);
    const consumeRecovery = "local raw = redis.call('GET', KEYS[1])\n" +
      "if not raw then return 0 end\n" +
      "local codes = cjson.decode(raw)\n" +
      "for i = 1, #codes do\n" +
      "  if codes[i] == ARGV[1] then\n" +
      "    table.remove(codes, i)\n" +
      "    redis.call('SET', KEYS[1], cjson.encode(codes), 'EX', '31536000')\n" +
      "    return 1\n" +
      "  end\n" +
      "end\n" +
      "return 0";
    valid = Number(await redis(["EVAL", consumeRecovery, "1", TOTP_RECOVERY_KEY, recoveryHash])) === 1;
  }
  if (!valid) return json({ error: "INVALID_TOTP" }, 400);
  await elevateSession(owner.token, owner.session);
  await redis(["DEL", attemptsKey]);
  return json({ ok: true, assuranceLevel: "aal2" });
}

export async function getAdminSession(request) {
  config();
  const token = readCookie(request);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return json({ authenticated: false }, 401);
  const raw = await redis(["GET", sessionKey(token)]);
  if (!raw) return json({ authenticated: false }, 401);
  try {
    const session = JSON.parse(raw);
    if (session.email !== config().adminEmail || session.role !== "owner") {
      await redis(["DEL", sessionKey(token)]);
      return json({ authenticated: false }, 401);
    }
    const csrfToken = digest(`csrf:${token}`, config().secret);
    const totpEnabled = Boolean(await redis(["GET", TOTP_SECRET_KEY]));
    const assuranceLevel = session.assuranceLevel === "aal2" ? "aal2" : "aal1";
    return json({ authenticated: true, role: "owner", csrfToken, totpEnabled, assuranceLevel }, 200, {
      "Set-Cookie": `qam_admin_csrf=${csrfToken}; Path=/; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}`
    });
  } catch {
    return json({ authenticated: false }, 401);
  }
}

export async function logoutAdmin(request) {
  const token = readCookie(request);
  if (token && /^[a-f0-9]{64}$/.test(token)) await redis(["DEL", sessionKey(token)]);
  return json({ ok: true }, 200, {
    "Set-Cookie": secureCookie("", 0)
  });
}

export async function resolveAdminPrincipal(request) {
  try {
    const { adminEmail } = config();
    const response = await getAdminSession(request);
    if (!response.ok) return null;
    const data = await response.json();
    if (data.authenticated !== true) return null;
    return { authenticated: true, id: adminEmail, roles: ["owner"], assuranceLevel: data.assuranceLevel === "aal2" && data.totpEnabled ? "aal2" : "aal1" };
  } catch {
    return null;
  }
}

export async function verifyAdminCsrf(request) {
  try {
    const { secret } = config();
    const token = readCookie(request);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
    const expected = digest(`csrf:${token}`, secret);
    const supplied = request.headers.get("x-csrf-token") ?? "";
    const cookieHeader = request.headers.get("cookie") ?? "";
    const cookie = cookieHeader.split(";").map(value => value.trim()).find(value => value.startsWith("qam_admin_csrf="));
    const cookieValue = cookie ? decodeURIComponent(cookie.slice("qam_admin_csrf=".length)) : "";
    if (!/^[a-f0-9]{64}$/.test(supplied) || supplied !== expected || cookieValue !== expected) return false;
    return true;
  } catch {
    return false;
  }
}

export function unauthorizedResponse() {
  return json({ error: "ADMIN_AUTH_NOT_CONFIGURED" }, 503);
}

export function isTrustedAdminOrigin(request) {
  return requestOriginIsTrusted(request);
}
