# QAMARIYA environment configuration — V3.1

Inventory only. Never commit credential values. Use separate development and production projects. Production credentials are not created during Phase 1.

## Browser-visible variables (not secrets)

| Variable | Consumer | Phase | Handling |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, sitemap and Open Graph | 1 | Public HTTPS origin; set explicitly in Vercel for production, including the final custom domain. The legacy GitHub Pages subpath is only a local/CI fallback. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Fixed-width media URL builder | 4 | Public Cloudinary identifier |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Captcha widget | 3 / 9 | Public site key |

## Server-only variables (Vercel)

| Variable | Consumer | Phase | Handling |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Database and Auth endpoint | 2–3 | Server only |
| `SUPABASE_ANON_KEY` | Public reads under RLS | 2–5 | Server only; browser never receives a Supabase key |
| `SUPABASE_SERVICE_ROLE_KEY` | The single privileged module, `lib/server/privileged.ts` | 3+ | Secret; never import outside that module |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Signed uploads, private URLs, archive and usage APIs | 4 | Server only |
| `TURNSTILE_SECRET_KEY` | Captcha verification | 3 / 9 | Server only |
| `RESEND_API_KEY`, `MAIL_FROM` | Contact, newsletter confirmations and sign-in alerts | 9 | Server only |
| `ADMIN_EMAILS` | Second lock on admin sign-in | 3 | Server only |
| `IP_HASH_SECRET` | Keyed visitor/IP hash; raw IP is not stored | 3 / 9 | Server only |
| `REVALIDATE_SECRET` | On-demand page refresh authorisation | 5 | Server only |
| `GITHUB_SNAPSHOT_TOKEN`, `GITHUB_SNAPSHOT_REPO` | Commit the public content snapshot | 5 | Fine-grained token limited to one repository |
| `GITHUB_BACKUP_DISPATCH_TOKEN` | Optional admin-triggered backup workflow | 5.5 | Fine-grained token; optional |
| `CRON_SECRET` | Optional convenience cron only | 5 / 5.5 | Server only; not a resilience dependency |
| `AI_KEY_ENCRYPTION_KEY` | AES-256-GCM master key for AI provider keys | 10 | Server only; password manager only; never in DB, Git or backups |
| `AI_GATEWAY_DB_URL` | Restricted `ai_gateway` database role | 10 | Server only; no content or personal-data grants |
| `OPENAI_API_KEY`, `AI_OPENAI_MODEL` | OpenAI provider configuration | 10 | Server only; model ID is non-secret, API key is secret |
| `ANTHROPIC_API_KEY`, `AI_ANTHROPIC_MODEL` | Anthropic provider configuration | 10 | Server only; model ID is non-secret, API key is secret |
| `AI_PRIMARY_PROVIDER`, `AI_FALLBACK_PROVIDER` | Cross-vendor routing policy | 10 | Server only; IDs only, no automatic fallback execution |

## GitHub Actions secrets (backup workflows)

| Secret | Consumer | Handling |
| --- | --- | --- |
| `BACKUP_READER_DB_URL` | Weekly/manual `pg_dump` as `backup_reader` | Read-only role, session pooler |
| `BACKUP_RECORDER_DB_URL` | `backup_recorder` function call | Can record results only; cannot read tables |
| `AGE_PUBLIC_KEY` | Encrypt dumps before upload | Public key only; private key remains offline |
| `BACKUP_REPO_TOKEN` | Upload encrypted dumps | Fine-grained token for the private backup repository |

The Supabase service-role key is never stored in GitHub Actions.

## Dashboard-only configuration

Set these in provider dashboards, not in `.env` files:

- Supabase Auth: public sign-ups off, captcha, mandatory TOTP MFA, redirect URLs and mail settings.
- Cloudinary: development folder and signed-upload preset.
- Vercel: project domain and environment scopes.
- GitHub: private backup repository, repository permissions and Actions secrets.

## Local development

1. Use Node.js 22.11+ and npm 10.9+.
2. Run `npm install` from the repository root.
3. Run `npm run dev`.
4. Run `npm run typecheck`, `npm run lint` and `npm run build` before proposing a change.
5. Use development-only Supabase and Cloudinary projects/folders. Never copy production credentials into local development.

`.env*` files are ignored by Git. Keep secret values in the password manager and the appropriate provider secret store.

## Rotation and legacy note

- Rotate any suspected secret immediately; review active keys at least yearly.
- The legacy static site contains a browser-visible EmailJS public identifier in `assets/js/script.js`. It is not a server secret, but V3.1 calls for rotating the EmailJS credentials at the start and moving new contact submissions to the server-side Resend/Turnstile flow in Phase 9. Do not copy the legacy EmailJS integration into the new application.
- Do not add any real credential in Phase 1. Production credentials and production deployment remain blocked until their respective approval checkpoints.

## Platform status

The repository has a development branch and a pre-change backup branch. Vercel, Supabase development, Cloudinary development, the private backup repository, and their secrets still require owner-side account setup/confirmation. The GitHub Pages site remains the current public site until final cutover approval.


### Cloudinary server-side upload service

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET` (server-only; never prefix with `NEXT_PUBLIC_`)
- `CLOUDINARY_UPLOAD_FOLDER` (optional; defaults to `qamariya/media`)
- `CLOUDINARY_UPLOAD_PRESET` (required; configure it in Cloudinary with a 12 MB maximum and the approved image formats)

The upload service accepts JPEG, PNG, WebP and AVIF images up to 12 MB, fixes the upload folder and disables overwrite. API credentials are read only in server-side code.


## AI task policy

The server-side generation service must receive a task policy reader. The environment-backed implementation reads `AI_TASK_POLICY_JSON` as a JSON object containing exactly four task entries: `draft-content`, `translate`, `summarize`, and `seo-metadata`. Each entry contains only `enabled` (boolean) and `maxOutputTokens` (integer from 64 to 8192). Missing, malformed, oversized, incomplete, or extended configuration fails closed; no task is silently enabled by a default. Keep this value in server-only Vercel environment configuration and never expose it through `NEXT_PUBLIC_*`.

Example shape (set as one-line JSON in the server environment):

```json
{
  "draft-content": { "enabled": true, "maxOutputTokens": 2048 },
  "translate": { "enabled": true, "maxOutputTokens": 2048 },
  "summarize": { "enabled": true, "maxOutputTokens": 1024 },
  "seo-metadata": { "enabled": true, "maxOutputTokens": 512 }
}
```
