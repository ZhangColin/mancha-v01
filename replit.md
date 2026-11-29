# [Project name]

_Replace the heading above with the project's name, and this line with one sentence describing what this app does for users._

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Release auth checks

- `VITE_CLERK_PUBLISHABLE_KEY=<live-key> AUTH_SMOKE_BASE_URL=<running-preview-url> pnpm run release:auth` — verify the production bundle, auth routes, and unauthenticated progress protection before release
- Add `AUTH_SMOKE_FULL=1`, `AUTH_SMOKE_EMAIL`, `AUTH_SMOKE_PASSWORD`, `AUTH_SMOKE_EMAIL_CODE`, `AUTH_SMOKE_EMAIL_2`, `AUTH_SMOKE_PASSWORD_2`, and `AUTH_SMOKE_EMAIL_CODE_2` to run the opt-in two-account auth, cloud restore, refresh, isolation, and sign-out flow. On the first run, an unknown email is registered and verified with its code; later runs detect the existing account and use its password to sign in instead. Email codes are only required when a new account is registered. The smoke test never prints credentials or codes.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
