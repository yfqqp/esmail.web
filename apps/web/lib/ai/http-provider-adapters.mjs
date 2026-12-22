const ENDPOINTS = Object.freeze({
  openai: "https://api.openai.com/v1/responses",
  anthropic: "https://api.anthropic.com/v1/messages"
});

export class AiProviderHttpError extends Error {
  code = "AI_PROVIDER_HTTP_ERROR";
  constructor(provider, status) {
    super("The configured AI provider returned an unsuccessful response.");
    this.name = "AiProviderHttpError";
    this.provider = provider;
    this.status = status;
  }
}

function extractOpenAiText(payload) {
  if (typeof payload?.output_text === "string") return payload.output_text;
  const parts = [];
  for (const item of payload?.output ?? []) {
    if (item?.type !== "message" || !Array.isArray(item.content)) continue;
    for (const block of item.content) {
      if (block?.type === "output_text" && typeof block.text === "string") parts.push(block.text);
    }
  }
  return parts.join("\n");
}

function extractAnthropicText(payload) {
  if (!Array.isArray(payload?.content)) return "";
  return payload.content
    .filter((block) => block?.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("\n");
}

async function postJson(fetchImpl, provider, url, headers, body, signal) {
  const response = await fetchImpl(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal
  });
  if (!response.ok) throw new AiProviderHttpError(provider, response.status);
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new AiProviderHttpError(provider, response.status);
  }
  return payload;
}

export function createHttpAiProviderAdapters({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== "function") throw new TypeError("A server-side fetch implementation is required.");
  const adapters = {};
  const openAiKey = env.OPENAI_API_KEY;
  if (typeof openAiKey === "string" && openAiKey.trim() === openAiKey && openAiKey.length >= 20) {
    adapters.openai = {
      async generate({ model, system, user, maxOutputTokens, signal }) {
        const payload = await postJson(fetchImpl, "openai", ENDPOINTS.openai, {
          Authorization: "Bearer " + openAiKey,
          "Content-Type": "application/json"
        }, {
          model,
          instructions: system,
          input: user,
          max_output_tokens: maxOutputTokens
        }, signal);
        const text = extractOpenAiText(payload);
        if (!text.trim()) throw new AiProviderHttpError("openai", 200);
        return { text };
      }
    };
  }

  const anthropicKey = env.ANTHROPIC_API_KEY;
  if (typeof anthropicKey === "string" && anthropicKey.trim() === anthropicKey && anthropicKey.length >= 20) {
    adapters.anthropic = {
      async generate({ model, system, user, maxOutputTokens, signal }) {
        const payload = await postJson(fetchImpl, "anthropic", ENDPOINTS.anthropic, {
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json"
        }, {
          model,
          system,
          messages: [{ role: "user", content: user }],
          max_tokens: maxOutputTokens
        }, signal);
        const text = extractAnthropicText(payload);
        if (!text.trim()) throw new AiProviderHttpError("anthropic", 200);
        return { text };
      }
    };
  }
  return Object.freeze(adapters);
}
