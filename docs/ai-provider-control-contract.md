# AI provider control contract

## Provider boundary

The provider registry supports two independent vendors:

- OpenAI: `OPENAI_API_KEY` and `AI_OPENAI_MODEL`
- Anthropic: `ANTHROPIC_API_KEY` and `AI_ANTHROPIC_MODEL`

Model identifiers are deployment configuration, not hard-coded assumptions about the latest vendor catalogue. Provider endpoints are fixed in the server-side registry; arbitrary endpoint overrides are not accepted.

## Routing

- Primary provider defaults to OpenAI; fallback defaults to Anthropic.
- Primary and fallback must be different provider IDs, and the registry confirms that they represent different companies.
- Readiness is false until a provider has both a sufficiently long key and a syntactically valid model identifier.
- Status output never returns key values, authorization headers, or environment variable values.
- The routing policy reports readiness only. It does not silently send data to a fallback provider.

## Request contract

The current generation boundary accepts only four tasks: draft content, translate, summarize, and SEO metadata. It validates Arabic, English and Russian output locales, input length and output-token bounds. Unknown fields are rejected to prevent a caller from injecting provider options or system-level overrides.

## Security and phase boundary

This is configuration, validation and routing policy only. It does not make vendor API calls, store provider keys, encrypt keys, create an AI gateway database role, or send CMS content to external vendors. Actual gateway execution, key encryption/rotation, usage metering, consent and audit trails remain Phase 10 work and require server-only credentials and approved data-handling rules. AI management is restricted to owner/admin principals at AAL2 through the shared capability policy.


## Task prompt construction

`apps/web/lib/ai/task-prompts.mjs` builds separate system and user messages for the supported writing, translation, summarization and SEO tasks in Arabic, English and Russian. Source text stays in the user-message data boundary and is explicitly treated as untrusted content; it is never interpolated into the system policy. The builder does not call either provider. A future authenticated server action must validate the request with `provider-registry.mjs`, construct these messages server-side, enforce quotas and audit usage, then call the selected provider without exposing API keys to the browser.


## Server-side provider adapters

`http-provider-adapters.mjs` supplies fixed-endpoint HTTP adapters for the OpenAI Responses API and Anthropic Messages API. API keys are read only from server environment variables and are placed in request headers; adapter metadata never returns them. Requests are bounded by the generation service timeout and use the abort signal. HTTP error bodies are not forwarded to callers. The adapters are transport code only: they do not activate credentials, send requests until invoked, or configure a production AI endpoint.

The OpenAI adapter uses the Responses API rather than the retired Assistants API. See the [official OpenAI API quickstart](https://platform.openai.com/overview) for the Responses endpoint and request pattern.


## AI control center preview

The development-only `/[locale]/ai-control-preview` route renders the sanitized provider status from server environment variables. It never serializes API keys to the browser. The UI can draft and validate primary/fallback routing and per-task output limits locally, but does not persist settings or change server policy. Its optional generation panel sends text only to the same-origin protected /api/ai/generate route with a CSRF token and request ID; it never sends provider keys from the browser. The panel supports cancellation, clears stale output when task or source text changes, and offers a copy action. The server route remains responsible for owner/admin AAL2 authorization, task policy, rate limiting, provider routing and audit-before-return. Persistent configuration, audit storage and production runtime activation still require their separate approvals.


### Server-enforced task policy

`AiGenerationService` now requires a server-side `taskPolicy.resolvePolicy` dependency. Every request is blocked if the policy store is missing, unavailable or malformed, and tasks disabled by policy are rejected before rate limiting or provider calls. The service caps caller-supplied output tokens at the task's configured maximum. The AI Control Center preview edits only a local draft; production policy persistence and authenticated owner/admin controls still need to be wired to this contract.


### Provider adapter request bounds

HTTP adapters validate model identifiers, prompt lengths, output-token budgets (64–8192), and optional abort signals before making a network request. Successful provider text is trimmed and capped at 100,000 characters. Provider response bodies and credentials are never copied into public error messages. The generation service remains responsible for authorization, rate limiting, task policy, timeout enforcement, and audit-before-return.


### Browser generation lifecycle

The browser API client accepts an optional AbortSignal and propagates cancellation rather than misreporting it as a provider outage. Cancellation is checked before the request, after asynchronous CSRF acquisition, during fetch and while reading the response. The control center aborts active work when the user cancels, edits the source or changes the task, and when the component unmounts. A completed result is cleared when its source inputs change. Clipboard access is user-triggered and reports success or a manual-copy fallback without persisting generated content.
