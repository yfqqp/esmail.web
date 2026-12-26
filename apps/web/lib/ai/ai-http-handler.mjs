const MAX_BODY_BYTES = 64 * 1024;
const REQUEST_ID = /^[a-zA-Z0-9._:-]{8,128}$/;

function json(status, body, requestId, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Vary": "Origin",
      "X-Request-Id": requestId,
      ...extraHeaders
    }
  });
}

function requestIdFrom(request) {
  const value = request.headers.get("x-request-id");
  return value && REQUEST_ID.test(value) ? value : "ai-" + crypto.randomUUID();
}

async function readBoundedBody(request, limit) {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
function mapError(error) {
  switch (error?.code) {
    case "AI_INVALID_REQUEST": return { status: 400, code: error.code, message: "The AI request is invalid or not authorized." };
    case "AI_TASK_DISABLED": return { status: 403, code: error.code, message: "This AI task is currently disabled." };
    case "AI_TASK_POLICY_UNAVAILABLE": return { status: 503, code: error.code, message: "AI generation is temporarily unavailable." };
    case "AI_RATE_LIMIT_UNAVAILABLE": return { status: 503, code: error.code, message: "AI generation is temporarily unavailable." };
    case "AI_AUDIT_FAILED": return { status: 503, code: error.code, message: "AI generation is temporarily unavailable." };
    case "AI_GENERATION_FAILED": return { status: 502, code: error.code, message: "The AI providers could not complete this request." };
    case "AI_RATE_LIMITED": return { status: 429, code: error.code, message: "The AI request limit has been reached.", retryAfterSeconds: error.retryAfterSeconds };
    default: return { status: 500, code: "AI_INTERNAL_ERROR", message: "AI generation is temporarily unavailable." };
  }
}

export function createAiHttpHandler({ service, verifyRequest, maxBodyBytes = MAX_BODY_BYTES } = {}) {
  if (!service || typeof service.generate !== "function") throw new TypeError("An AI generation service is required.");
  if (typeof verifyRequest !== "function") throw new TypeError("A request origin, session and CSRF verifier is required.");
  if (!Number.isInteger(maxBodyBytes) || maxBodyBytes < 1024 || maxBodyBytes > MAX_BODY_BYTES) {
    throw new RangeError("AI request body limit must be between 1 KiB and 64 KiB.");
  }

  return Object.freeze({
    async POST(request) {
      const requestId = requestIdFrom(request);
      if (request.method !== "POST") return json(405, { error: "METHOD_NOT_ALLOWED" }, requestId, { Allow: "POST" });
      try {
        const verified = await verifyRequest(request);
        if (verified !== true) return json(403, { error: "REQUEST_FORBIDDEN" }, requestId);
      } catch {
        return json(403, { error: "REQUEST_FORBIDDEN" }, requestId);
      }

      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
        return json(415, { error: "UNSUPPORTED_MEDIA_TYPE" }, requestId);
      }
      const declaredLength = Number(request.headers.get("content-length"));
      if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
        return json(413, { error: "REQUEST_TOO_LARGE" }, requestId);
      }

      let body;
      try {
        const bytes = await readBoundedBody(request, maxBodyBytes);
        if (bytes === null) return json(413, { error: "REQUEST_TOO_LARGE" }, requestId);
        body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      } catch {
        return json(400, { error: "INVALID_JSON" }, requestId);
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return json(400, { error: "INVALID_REQUEST" }, requestId);
      }

      try {
        // Fallback remains a server-side decision; callers cannot enable it.
        const result = await service.generate(body, { allowFallback: false, httpRequest: request });
        return json(200, {
          data: {
            text: result.text,
            provider: result.provider,
            model: result.model,
            usedFallback: result.usedFallback === true
          }
        }, requestId);
      } catch (error) {
        const mapped = mapError(error);
        return json(mapped.status, { error: mapped.code, message: mapped.message }, requestId,
          mapped.retryAfterSeconds ? { "Retry-After": String(mapped.retryAfterSeconds) } : {});
      }
    },
    async handle(request) {
      if (request.method !== "POST") return json(405, { error: "METHOD_NOT_ALLOWED" }, requestIdFrom(request), { Allow: "POST" });
      return this.POST(request);
    }
  });
}

export const aiHttpHandlerConstants = Object.freeze({ maxBodyBytes: MAX_BODY_BYTES });
