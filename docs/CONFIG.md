# QAMARIYA environment configuration

This file is an inventory only. Never commit credentials or real secret values.

## Phase 1

The Next.js public foundation currently needs no private credentials.

## Later integrations

| Variable | Consumer | Phase | Handling |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser-safe Supabase client | 2–3 | Public project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser-safe Supabase client | 2–3 | Public key; RLS is the security boundary |
| `SUPABASE_SERVICE_ROLE_KEY` | Narrow server-only privileged module | 2–3 | Secret; never expose to browser |
| `CLOUDINARY_CLOUD_NAME` | Media adapter | 4 | Public identifier |
| `CLOUDINARY_API_KEY` | Server media adapter | 4 | Secret |
| `CLOUDINARY_API_SECRET` | Server media adapter | 4 | Secret |
| `RESEND_API_KEY` | Mail adapter | 9 | Secret |
| `TURNSTILE_SECRET_KEY` | Server bot-check adapter | 9 | Secret |
| `GITHUB_SNAPSHOT_TOKEN` | Snapshot adapter | 5 | Fine-grained, single-repository token |
| AI provider credentials | AI gateway only | 10 | Encrypted server-side storage; never browser env |

Use separate development and production projects. Production credentials must not be added during Phase 1.

## Local setup

1. Install Node.js 22.11 or later and npm 10.9 or later.
2. Run `npm install` from the repository root.
3. Run `npm run dev` to start the web app.
4. Run `npm run typecheck`, `npm run lint` and `npm run build` before proposing a change.

The public GitHub Pages site remains the production site until the final cutover approval.
