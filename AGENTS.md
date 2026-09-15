# AGENTS.md - Assignment Board

## Project Overview

Cloudflare-based web app for university group assignment collaboration with a Kanban board.

**Stack**: React 18 + Vite + TypeScript + Tailwind + shadcn/ui (frontend) → Cloudflare Workers + Hono (API) → Cloudflare D1 + Drizzle ORM (data) → Cloudflare R2 (files).

> The renderer does not use Electron IPC. All data flows through the HTTP API in `src/lib/api-client.ts`.
> `electron/` is a thin client: it loads the same built renderer over `app://` and injects the API base URL
> at runtime (`API_BASE_URL` env → electron-store → local default). Its legacy `ipc/*.ts` handlers
> (local SQLite) are still present but unreachable from the renderer.

## Architecture

```
├── worker/                 # Cloudflare Workers API
│   ├── src/
│   │   ├── index.ts        # App entry: CORS allow-list, route mounting, 404/500 JSON
│   │   ├── routes/         # auth, workspaces, assignments, tasks, comments, resources
│   │   ├── lib/
│   │   │   ├── access.ts   # Workspace-role resolution + ownership chain (task→assignment→workspace)
│   │   │   ├── validate.ts # Input coercion; `pickField` distinguishes absent vs explicit null
│   │   │   ├── invite.ts   # 6-char invite codes (ambiguity-free alphabet)
│   │   │   ├── crypto.ts   # PBKDF2-SHA256 password hashing (NOT plain SHA-256)
│   │   │   ├── session.ts  # Session create/validate/soft-delete
│   │   │   └── http.ts     # Error helpers, `requireParam`, `withValidation`
│   │   ├── middleware/auth.ts
│   │   └── db/schema.ts    # Drizzle schema (single source of truth)
│   ├── drizzle/migrations/ # Generated D1 migrations
│   └── test/               # Vitest + workerd integration tests
├── src/                    # React frontend
│   ├── pages/              # Route components
│   ├── components/         # task-detail-dialog, app-shell, copy-button, ui/
│   ├── hooks/              # React Query hooks (one file per resource)
│   ├── lib/                # api-client, query-keys, ordering, utils
│   └── types/api.ts        # Types mirroring API responses
├── e2e/                    # Playwright suites (web, static-host, desktop) + server orchestration
├── movement/               # Refactor plan + verified acceptance checklists
└── electron/               # Desktop shell — thin client to the Worker API (app:// protocol)
```

## Critical Commands

```bash
npm install && npm --prefix worker install   # install both package trees
npm run worker:migrate:local                 # create local D1 schema (required before dev/test)

npm run dev            # Worker (127.0.0.1:8787) + frontend (127.0.0.1:5175) together
npm run dev:worker     # API only
npm run dev:vite       # frontend only

npm run typecheck      # renderer + worker
npm run test           # web unit tests + worker API tests
npm run test:web       # Vitest + jsdom
npm run test:worker    # Vitest + workerd + local D1/R2
npm run test:e2e       # Playwright (requires both servers running)
npm run test:all       # typecheck + all tests + e2e

npm run build          # production frontend build

# Worker deploy (needs a Cloudflare account)
npm --prefix worker run db:generate       # regenerate migration after schema change
npm --prefix worker run db:migrate:remote
npm --prefix worker run deploy
```

## The Three TypeScript Configs

- `tsconfig.json` — Renderer: ESM, bundler resolution, `@/*` → `src/*`
- `worker/tsconfig.json` — Worker: `@cloudflare/vitest-pool-workers` + wrangler-generated globals
- `electron/tsconfig.json` — Legacy main process: CommonJS

Path aliases: `@/*` → `src/*`. The renderer has **no** `@electron/*` alias anymore.

## Worker Binding Types

`worker/worker-configuration.d.ts` is **generated** by `npm --prefix worker run types` (i.e. `wrangler types`)
and is gitignored. Do not hand-edit it, and do not re-add `@cloudflare/workers-types` — the generated file
supersedes it. After changing `wrangler.toml`, re-run `types`.

## Testing Conventions

- **Worker tests** run inside real `workerd` via `@cloudflare/vitest-pool-workers`. `worker/vitest.config.ts`
  uses the vitest 4 API (`cloudflareTest` plugin) — **not** the removed `defineWorkersConfig`.
  Each test file replays migrations once via `test/apply-migrations.ts`, and isolated storage gives every
  test a clean database. Helpers in `worker/test/helpers.ts` (`post`/`get`/`put`/`del`/`upload`/`registerUser`/`createWorkspace`).
- **Frontend tests** are pure-logic unit tests (Vitest + jsdom). The drag-ordering math lives in
  `src/lib/ordering.ts` specifically so it can be tested without a DOM.
- **E2E** (`e2e/run.mjs`) drives real Chromium against the real Worker. Add `data-testid` to new interactive
  board elements rather than relying on text/class selectors.
- **Static-host regression** (`e2e/static-host.mjs`) serves `dist/` with `_redirects` semantics and enters
  deep links directly. This is the only suite that catches broken asset paths on static hosting — do not
  remove it. It fails if `base` is ever set to a relative value.
- **Desktop E2E** (`e2e/desktop.mjs`) drives the real Electron app via Playwright's `_electron`.
- `npm run test:all` runs everything; `node e2e/with-servers.mjs --all` runs both E2E suites against one
  pair of server processes.

## Data Conventions

- **Timestamps are Unix seconds** (`Math.floor(Date.now() / 1000)`). `formatDate()` in `src/lib/utils.ts` converts.
- **`isArchived` is `0 | 1`** from the API, not a boolean — use the `isArchived()` helper in `src/types/api.ts`.
- **`order` is REAL.** The physical column is `sort_order` (`order` is a SQL keyword); the API field is `order`.
  Drag-and-drop inserts at the midpoint of neighbouring orders so a drag never rewrites the whole column.

## Security Invariants

Keep these intact when editing:

1. **Passwords use PBKDF2-SHA256** with a per-user salt and constant-time comparison. Never downgrade to a bare hash.
2. **Login returns an identical message for unknown user and wrong password** (no user enumeration).
3. **Logout soft-deletes only the current session**; other devices' sessions must stay valid.
4. **`fileKey` (the R2 object path) is never returned to clients.** Files are addressed by resource id and
   downloaded through an authenticated endpoint that checks workspace membership.
5. **Auth middleware is mounted per route**, never as `router.use('*')` on a router mounted at `/api` — a
   catch-all makes every unknown `/api/*` path return 401 instead of 404.
6. **Authorization goes through `src/lib/access.ts`** so the ownership chain is resolved in one place.
   Distinguish 404 (resource missing) from 403 (not a member).
7. **Deletes clean up children explicitly** — do not rely on D1 enforcing `ON DELETE CASCADE`.

## Common Pitfalls

- Do not use `body.a ?? body.b` to read an optional field that can be explicitly `null`: `??` collapses a
  deliberate `null` into `undefined`. Use `pickField(body, 'a', 'b')` from `worker/src/lib/validate.ts`.
- Remember to mount new Worker routers in `worker/src/index.ts` and give every route its `authMiddleware`.
- `c.req.param('x')` is typed `string | undefined`; use `requireParam(c, 'x')`.
- The frontend dev server is pinned to `127.0.0.1:5175` with `strictPort: true`. If it "moves" ports, the
  Worker CORS allow-list and the e2e script will silently break — check for a stale process instead of
  allowing the port change.
- CORS origins come from the `CORS_ORIGINS` var in `wrangler.toml`. Update it when the deployed origin changes.
  It must also list the desktop shell's origin, `app://bundle`.
- **`vite.config.ts` must keep `base: '/'` (absolute).** With a relative base, deep links served via SPA
  fallback (`/workspace/:id/board/:aid`) resolve `./assets/...` against the deep path and the page goes
  blank on static hosting. `npm run test:static` guards this — if you "fix" it back to `'./'`, that test
  will fail (correctly).
- **Never load the built renderer over `file://`.** Chromium blocks ES modules from a `null` origin, so the
  window renders blank. The desktop shell serves `dist/` over a privileged `app://` scheme instead
  (`electron/protocol.ts`), which also means `registerAppScheme()` must be called before `app.whenReady()`.

## Adding a New Feature

1. Add/adjust tables in `worker/src/db/schema.ts`, then `npm --prefix worker run db:generate`.
2. Add the route in `worker/src/routes/`, resolving access through `src/lib/access.ts`, and mount it in
   `worker/src/index.ts` with `authMiddleware`.
3. Add API integration tests in `worker/test/`.
4. Add types to `src/types/api.ts` and the method to `src/lib/api-client.ts`.
5. Add a React Query hook in `src/hooks/` using `queryKeys` from `src/lib/query-keys.ts`.
6. Use the hook in a page/component; add `data-testid` if the e2e suite needs to interact with it.
7. Run `npm run test:all`.

## Formatting

- Prettier: no semicolons, single quotes, 100 char width, trailing commas (es5)
- EditorConfig: LF line endings, 2-space indent
- Tailwind: use `cn()` from `src/lib/utils.ts` for conditional classes
- No linter is configured; `npm run typecheck` is the static gate.
