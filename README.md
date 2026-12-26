# QAMARIYA — Esmail Almekhlafi

QAMARIYA is the personal platform and portfolio of Esmail Almekhlafi. The repository currently preserves the existing static GitHub Pages website while developing a new multilingual application in an isolated Next.js workspace.

## Repository layout

- `index.html`, `assets/`, `favicon/`, `robots.txt`, and `sitemap.xml`: the existing public GitHub Pages site. These files remain intact during the new application build.
- `apps/web/`: the new Next.js application, with Arabic, English, and Russian routes.
- `apps/web/lib/cms/`: CMS domain contracts, validation, optimistic concurrency, permission policy, and the isolated Neon-backed preview runtime. Owner access uses Redis-backed email OTP; publish/archive/audit actions remain gated behind the separate AAL2 requirement.
- `apps/web/lib/ai/`: OpenAI/Anthropic provider registry, cross-vendor routing policy and bounded localized generation request validation. It does not call external AI APIs yet.
- `apps/web/lib/editor/`: validated visual-page document model, operations, undo/redo history, renderer, and development workbench.
- `docs/`: architecture contracts, design quality gates, and environment configuration guidance.
- `apps/web/app/[locale]/brand/`: the multilingual QAMARIYA brand identity guide, covering the brand story, primary marks, colour palette, typography, and experience principles.
- `assets/` and `favicon/`: preserved source media and brand assets copied into the Next.js public directory during local development/build.

## Local development

Requirements: Node.js 22.11+ and npm 10.9+.

```bash
npm install
npm run dev
```

The app runs from the `apps/web` workspace. Before proposing a change, run:

```bash
npm run typecheck
npm run lint
npm run build
npm run design-check --workspace @qamariya/web
npm run test:cms --workspace @qamariya/web
npm run test:editor --workspace @qamariya/web
npm run test:e2e --workspace @qamariya/web
npm run smoke --workspace @qamariya/web
```

The build copies required source assets into `apps/web/public/`; generated copies are ignored by Git.

## Languages and accessibility

The public application supports Arabic (RTL), English (LTR), and Russian (LTR). Shared navigation includes keyboard support, visible focus states, skip navigation, responsive controls, and a direct route to the brand identity guide at `/ar/brand`, `/en/brand`, and `/ru/brand`. The admin entry page uses the same identity system and explains the owner sign-in flow. Public metadata includes localized canonical/alternate links and schema.org Person/WebSite structured data.

## Security and integration boundaries

- Never commit credentials or `.env` files.
- Keep production and development provider projects separate.
- CMS domain rules are not a substitute for authentication, database RLS, or transactional audit persistence.
- The visual editor workbench is a development preview and does not persist documents to a server.
- Supabase migrations, content import, production deployment, cutover, and changes to `main` require their explicit approval checkpoints.
- The existing GitHub Pages site remains the public site until cutover is approved.

## Configuration

See [docs/CONFIG.md](docs/CONFIG.md) for the V3.1 environment inventory. Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS origin in Vercel production; the GitHub Pages subpath is only a fallback for the preserved legacy site and CI.

## License and personal content

See [LICENSE](LICENSE). Personal photographs, CV files, certificates, and other personal materials must not be reused without written permission.

© Esmail Almekhlafi. All rights reserved.
