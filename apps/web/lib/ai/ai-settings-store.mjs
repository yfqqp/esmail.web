import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const KEY = "qamariya:ai:control:v1";
const TASKS = ["draft-content", "translate", "summarize", "seo-metadata"];
const PROVIDERS = ["openai", "anthropic"];
const MODEL = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,119}$/;

function configuration() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const secret = process.env.QAMARIYA_AUTH_SECRET;
  if (!url || !token || typeof secret !== "string" || secret.length < 32) throw new Error("AI_SETTINGS_STORE_UNAVAILABLE");
  return { url: url.replace(/\/$/, ""), token, key: createHash("sha256").update("qamariya-ai-settings:v1:").update(secret).digest() };
}

async function redis(command) {
  const { url, token } = configuration();
  const response = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(command), cache: "no-store" });
  if (!response.ok) throw new Error("AI_SETTINGS_STORE_UNAVAILABLE");
  const payload = await response.json();
  if (payload.error) throw new Error("AI_SETTINGS_STORE_UNAVAILABLE");
  return payload.result;
}

function encrypt(value, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}
function decrypt(value, key) {
  const [iv, tag, ciphertext, extra] = String(value).split(".");
  if (!iv || !tag || !ciphertext || extra !== undefined) throw new Error("AI_SETTINGS_STORE_INVALID");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}

function defaults() {
  return {
    version: 1,
    providers: { openai: { model: "", encryptedKey: "" }, anthropic: { model: "", encryptedKey: "" } },
    primary: "openai",
    fallback: "anthropic",
    tasks: Object.fromEntries(TASKS.map(id => [id, { enabled: true, maxOutputTokens: 2048 }]))
  };
}

function validate(input, current) {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some(k => !["providers", "primary", "fallback", "tasks"].includes(k))) throw new TypeError("AI_SETTINGS_INVALID");
  if (!input.providers || typeof input.providers !== "object" || Array.isArray(input.providers) ||
      Object.keys(input.providers).some(k => !PROVIDERS.includes(k))) throw new TypeError("AI_PROVIDERS_INVALID");
  const providers = {};
  for (const id of PROVIDERS) {
    const patch = input.providers[id] ?? {};
    if (!patch || typeof patch !== "object" || Array.isArray(patch) ||
        Object.keys(patch).some(k => !["model", "apiKey", "clearKey"].includes(k))) throw new TypeError("AI_PROVIDER_INVALID");
    const model = patch.model === undefined ? current.providers[id].model : patch.model;
    if (typeof model !== "string" || (model !== "" && !MODEL.test(model))) throw new TypeError("AI_MODEL_INVALID");
    if (patch.apiKey !== undefined && (typeof patch.apiKey !== "string" || patch.apiKey.length > 512 || (patch.apiKey !== "" && (patch.apiKey.length < 20 || patch.apiKey.trim() !== patch.apiKey || /[\u0000-\u001f\u007f]/.test(patch.apiKey))))) throw new TypeError("AI_KEY_INVALID");
    if (patch.clearKey !== undefined && typeof patch.clearKey !== "boolean") throw new TypeError("AI_KEY_INVALID");
    providers[id] = { model, encryptedKey: patch.clearKey ? "" : patch.apiKey ? encrypt(patch.apiKey, configuration().key) : current.providers[id].encryptedKey };
  }
  const primary = input.primary ?? current.primary;
  const fallback = input.fallback ?? current.fallback;
  if (!PROVIDERS.includes(primary) || !PROVIDERS.includes(fallback) || primary === fallback) throw new TypeError("AI_ROUTE_INVALID");
  const tasksInput = input.tasks ?? current.tasks;
  if (!tasksInput || typeof tasksInput !== "object" || Array.isArray(tasksInput) ||
      Object.keys(tasksInput).length !== TASKS.length || Object.keys(tasksInput).some(k => !TASKS.includes(k))) throw new TypeError("AI_TASKS_INVALID");
  const tasks = {};
  for (const id of TASKS) {
    const task = tasksInput[id];
    if (!task || typeof task !== "object" || Array.isArray(task) ||
        Object.keys(task).some(k => !["enabled", "maxOutputTokens"].includes(k)) ||
        typeof task.enabled !== "boolean" || !Number.isInteger(task.maxOutputTokens) ||
        task.maxOutputTokens < 64 || task.maxOutputTokens > 8192) throw new TypeError("AI_TASK_POLICY_INVALID");
    tasks[id] = { enabled: task.enabled, maxOutputTokens: task.maxOutputTokens };
  }
  return { version: 1, providers, primary, fallback, tasks };
}

export async function readAiSettings() {
  const { key } = configuration();
  const raw = await redis(["GET", KEY]);
  if (!raw) return defaults();
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1 || !parsed.providers || !parsed.tasks) throw new Error();
    return parsed;
  } catch { throw new Error("AI_SETTINGS_STORE_INVALID"); }
}

export async function writeAiSettings(input) {
  const current = await readAiSettings();
  const next = validate(input, current);
  await redis(["SET", KEY, JSON.stringify(next)]);
  return next;
}

export function sanitizeAiSettings(settings) {
  const { key } = configuration();
  const providers = Object.fromEntries(PROVIDERS.map(id => {
    const item = settings.providers[id];
    let keyPresent = false;
    if (item.encryptedKey) {
      try { keyPresent = decrypt(item.encryptedKey, key).length >= 20; } catch { keyPresent = false; }
    }
    return [id, { id, model: item.model || null, keyPresent, configured: keyPresent && Boolean(item.model) }];
  }));
  return { version: 1, providers, primary: settings.primary, fallback: settings.fallback, tasks: settings.tasks };
}

export function getAiProviderSecrets(settings) {
  const { key } = configuration();
  return Object.fromEntries(PROVIDERS.map(id => [id, settings.providers[id].encryptedKey ? decrypt(settings.providers[id].encryptedKey, key) : ""]));
}
