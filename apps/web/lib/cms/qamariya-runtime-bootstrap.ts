import { Pool } from "@neondatabase/serverless";
import { createHmac } from "node:crypto";
import { configurePostgresCmsRuntime } from "./cms-postgres-runtime-bootstrap.ts";
import { resolveAdminPrincipal, verifyAdminCsrf, isTrustedAdminOrigin } from "../admin/admin-auth.mjs";
import { createPostgresMediaRuntime } from "../media/media-postgres-runtime.mjs";
import { configureMediaRuntimeResolver, configureMediaLibraryRuntimeResolver } from "../media/media-runtime-provider.mjs";
import { createStoredAiRuntimeResolver } from "../ai/stored-runtime.mjs";
import { configureAiRuntimeResolver } from "../ai/ai-runtime-provider.mjs";
import { createPostgresAiAuditWriter } from "../ai/postgres-audit-writer.mjs";

const KEY = Symbol.for("qamariya.postgres.runtime.v1");
type RuntimeState = { configured: boolean; pool: Pool };

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const secret = process.env.QAMARIYA_AUTH_SECRET;
  if (!url || !token || !secret) throw new Error("QAMARIYA_REDIS_NOT_CONFIGURED");
  return { url: url.replace(/\/$/, ""), token, secret };
}

async function redis(command: unknown[]) {
  const { url, token } = redisConfig();
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store"
  });
  if (!response.ok) throw new Error("QAMARIYA_REDIS_UNAVAILABLE");
  const payload = await response.json();
  if (payload.error) throw new Error("QAMARIYA_REDIS_COMMAND_FAILED");
  return payload.result;
}

function requestFingerprint(request: Request, secret: string) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return createHmac("sha256", secret).update(forwarded.slice(0, 100)).digest("hex").slice(0, 32);
}

async function consume(key: string, limit: number, windowSeconds: number) {
  const count = Number(await redis(["INCR", key]));
  if (count === 1) await redis(["EXPIRE", key, String(windowSeconds)]);
  return Number.isSafeInteger(count) && count <= limit;
}

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("QAMARIYA_DATABASE_NOT_CONFIGURED");
  return new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 7000,
    allowExitOnIdle: true
  });
}

function allowedOrigins() {
  const values = (process.env.QAMARIYA_ALLOWED_ORIGINS ?? "").split(",").map(value => value.trim()).filter(Boolean);
  if (process.env.VERCEL_URL) values.push("https://" + process.env.VERCEL_URL);
  if (process.env.NODE_ENV !== "production") values.push("http://localhost:3000", "http://127.0.0.1:3000");
  if (values.length === 0) throw new Error("QAMARIYA_ALLOWED_ORIGINS_NOT_CONFIGURED");
  return [...new Set(values)];
}

/** Lazy, process-wide composition. No database connection is opened at build time. */
export function ensureQamariyaCmsRuntime() {
  const runtimeStore = globalThis as typeof globalThis & { [KEY]?: RuntimeState };
  if (runtimeStore[KEY]?.configured) return;
  const pool = createPool();
  const { secret } = redisConfig();
  const adminRateLimit = async ({ principal }: { request: Request; principal: { id: string } }) => {
    const actor = createHmac("sha256", secret).update(principal.id).digest("hex").slice(0, 32);
    return consume(`qamariya:cms:admin:${actor}`, 90, 60);
  };
  configurePostgresCmsRuntime({
    pool,
    security: {
      resolveSession: resolveAdminPrincipal,
      verifyCsrf: verifyAdminCsrf,
      allowedOrigins: allowedOrigins(),
      consumeRateLimit: adminRateLimit
    },
    publicRateLimit: async (request: Request) => {
      const fingerprint = requestFingerprint(request, secret);
      return consume(`qamariya:cms:public:${fingerprint}`, 120, 60);
    }
  });

  const mediaRuntime = createPostgresMediaRuntime({
    pool,
    resolveSession: resolveAdminPrincipal,
    verifyCsrf: verifyAdminCsrf,
    allowedOrigins: allowedOrigins(),
    consumeRateLimit: async ({ principal }: { request: Request; principal: unknown }) => {
      const actorId = principal && typeof principal === "object" && "id" in principal
        ? (principal as { id?: unknown }).id
        : null;
      if (typeof actorId !== "string" || !actorId.trim()) return false;
      const actor = createHmac("sha256", secret).update(actorId).digest("hex").slice(0, 32);
      return consume(`qamariya:media:upload:${actor}`, 20, 3600);
    }
  });
  configureMediaRuntimeResolver(async () => mediaRuntime.handler);
  configureMediaLibraryRuntimeResolver(async () => mediaRuntime.libraryHandler);

  const aiAudit = createPostgresAiAuditWriter(pool);
  configureAiRuntimeResolver(createStoredAiRuntimeResolver({
    getInfrastructure: async ({ request }) => ({
      pool,
      authorizer: {
        resolvePrincipal: ({ request: aiRequest }) => resolveAdminPrincipal(aiRequest ?? request)
      },
      audit: aiAudit,
      verifyRequest: async aiRequest => isTrustedAdminOrigin(aiRequest) && await verifyAdminCsrf(aiRequest)
    })
  }));

  Object.defineProperty(globalThis, KEY, {
    configurable: false, enumerable: false, writable: false,
    value: Object.freeze({ configured: true, pool })
  });
}


/** Return the shared pool only after the canonical server runtime is initialized. */
export function getQamariyaRuntimePool(): Pool {
  const runtimeStore = globalThis as typeof globalThis & { [KEY]?: RuntimeState };
  if (!runtimeStore[KEY]?.configured) {
    throw new Error("QAMARIYA_RUNTIME_NOT_INITIALIZED");
  }
  return runtimeStore[KEY].pool;
}
