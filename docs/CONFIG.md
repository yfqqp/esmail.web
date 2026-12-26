# QAMARIYA environment configuration — V3.1

Inventory only. Never commit credential values. Production credentials are not created or used by GitHub-only implementation work.

## Browser-visible variables (not secrets)

| Variable | Consumer | Handling |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, sitemap and Open Graph | Public HTTPS origin; configure only after deployment approval. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Fixed-width media URL builder | Public Cloudinary identifier. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Captcha widget when activated | Public site key. |

## Server-only variables

| Variable | Consumer | Handling |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Future database and Auth adapters | Server-only in this architecture; not connected yet. |
| `SUPABASE_SERVICE_ROLE_KEY` | Future privileged server adapter | Secret; never import into browser code. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Signed media upload | API secret is server-only. |
| `CLOUDINARY_UPLOAD_FOLDER`, `CLOUDINARY_UPLOAD_PRESET` | Restricted image upload policy | 12 MB maximum; JPEG, PNG, WebP or AVIF only. |
| `AI_TASK_POLICY_JSON` | Server-side AI task policy | Server-only JSON; malformed or missing policy fails closed. |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | Future AI provider adapters | Server-only; no provider credentials are configured. |

## GitHub Actions backup secrets and variables

The encrypted backup and scratch-restore workflows are manual/scheduled only. They do not run on ordinary pushes and do not deploy the site.

| Name | Type | Purpose |
| --- | --- | --- |
| `BACKUP_READER_DB_URL` | Secret | PostgreSQL URL for `qamariya_backup_reader`, a read-only `LOGIN BYPASSRLS` role with SELECT-only access to the public schema; used only by `pg_dump`. |
| `BACKUP_RECORDER_DB_URL` | Secret | PostgreSQL URL for the insert-only `qamariya_backup_recorder` role. |
| `AGE_PUBLIC_KEY` | Secret | Public age recipient used to encrypt each database dump. |
| `BACKUP_REPO_TOKEN` | Secret | Fine-grained token with Contents read/write only on the private backup repository. |
| `BACKUP_REPOSITORY` | Repository variable | Private destination in `owner/repository` form. |
| `AGE_IDENTITY` | Secret | Offline age private identity, used only by the manually dispatched restore test. |
| `RESTORE_TEST_DB_URL` | Secret | Dedicated empty scratch database; its name must end in `_restore_test`. Never point it at production. |

Migration `202612250001_qamariya_backup_runs.sql` creates an append-only backup ledger, a non-login role `qamariya_backup_recorder`, and the read-only login role `qamariya_backup_reader`. The reader needs BYPASSRLS so `pg_dump` captures private and draft rows rather than a partial RLS-filtered view; it receives SELECT on public tables/sequences only and no write privileges. Set a strong password for `qamariya_backup_reader` out-of-band in the database dashboard/SQL editor, then place its session-pooler URL in `BACKUP_READER_DB_URL`. The recorder role is insert-only: create a separate login role and grant it membership in `qamariya_backup_recorder`; do not give it read, update or delete privileges.

The backup workflow creates weekly and monthly encrypted snapshots after it exists on the default branch, and can also be started manually. It holds one repeatable-read PostgreSQL snapshot while it counts every public table and runs `pg_dump` against that exact snapshot, streams the dump directly into age encryption (the unencrypted dump is never written as a temporary file), verifies SHA-256 and byte count without loading the archive into memory, and retains the eight newest weekly plus twelve newest monthly releases in the private repository. Each manifest and `qamariya_backup_runs` ledger row includes exact row counts per table.

The restore workflow requires the exact confirmation `RESTORE_TO_SCRATCH`, verifies the release manifest, decrypts with `AGE_IDENTITY`, restores without `--clean` into a database whose name ends in `_restore_test`, then compares every public table's row count with the manifest before recording a successful restore. Configure the GitHub `restore-test` environment with required reviewers before enabling manual restore runs.

## Other server and provider configuration

- `TURNSTILE_SECRET_KEY`: server-side captcha verification.
- `RESEND_API_KEY`, `MAIL_FROM`: future contact intake and sign-in alerts.
- `ADMIN_EMAILS`: second lock on admin sign-in.
- `IP_HASH_SECRET`: keyed visitor/IP hash; raw IP is not stored.
- `REVALIDATE_SECRET`: on-demand page refresh authorization.
- `GITHUB_SNAPSHOT_TOKEN`, `GITHUB_SNAPSHOT_REPO`: future public-content snapshot writer, fine-grained and limited to one repository.
- `CRON_SECRET`: optional convenience cron only; not a resilience dependency.

## Dashboard-only configuration

- Supabase Auth: public sign-ups off, captcha, mandatory TOTP MFA, redirect URLs and mail settings.
- Cloudinary: development folder and signed-upload preset.
- Vercel: project domain and environment scopes.
- GitHub: private backup repository, fine-grained repository token, Actions secrets and protected `restore-test` environment.

## Local development and safety

1. Use Node.js 22.11+ and npm 10.9+.
2. Run `npm install` from the repository root.
3. Run `npm run dev`.
4. Run typecheck, lint, build and the complete CI workflow before proposing a change.
5. Use development-only Supabase and Cloudinary projects/folders. Never copy production credentials into local development.

`.env*` files are ignored by Git. Keep secret values in the password manager and provider secret stores.

## Current integration status

- Database, authentication and provider credentials are not connected.
- Backup workflows are code-only until the owner configures the private backup repository, database roles and secrets.
- The restore workflow must first be tested against a disposable `*_restore_test` database.
- No migration is applied, no content is imported, no Vercel deployment is triggered, and no change is made to `main` by this configuration.
