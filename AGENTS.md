# Project

Full-stack boilerplate: TanStack Start (React 19, Router, Query) on Cloudflare Workers, with D1 + Drizzle, Better Auth (email/password + Google), shadcn/ui (Radix), Tailwind CSS v4, Zustand for shared client state and Motion for animation. Package manager: pnpm.

# Starting a new project from this template
This repo is a template. Until it is renamed, `wrangler.jsonc` points at the template's own Worker (`tanstack-fast`), D1 database (`d83bd6b6-…`), KV namespace (`2069204d…`) and R2 bucket (`tanstack-faster-images`). While any of those are still there, don't deploy, run `pnpm db:migrate:remote`, or write data through `pnpm dev`: do the setup below first.

When the user asks to set up or rename the project, ask for the project name if they didn't give one (kebab-case, e.g. `acme-shop`), then replace every template name with it:

| Where | Change to |
| --- | --- |
| `wrangler.jsonc` `name` | `<project>` |
| `wrangler.jsonc` D1 `database_name`, `database_id` | `<project>-db` and the id of the new database |
| `wrangler.jsonc` D1 `binding` (`tanstack_fast_db`) | `DB`; also in `src/db/index.ts` and the two `db:migrate` scripts in `package.json` |
| `wrangler.jsonc` KV `id` | id of a new `<project>-cache` namespace |
| `wrangler.jsonc` R2 `bucket_name` | `<project>-assets` |
| `package.json` `name` | `<project>` |
| `src/lib/site.ts` | name, title, description, production `url` |
| `public/manifest.json` | `name`, `short_name` |
| `src/routes/index.tsx`, `README.md` | headings that say "TanStack Start" |

- No code uses the KV (`CACHE`), R2 (`BUCKET`) or `ratelimits` bindings. Ask the user whether the project needs each one; delete the ones it doesn't instead of creating resources for them.
- A rate-limit `namespace_id` is shared across the whole Cloudflare account: two Workers with the same id count against the same limit. For each `ratelimits` entry the project keeps, replace the template's `1001`, `1002` and `1003` with ids no other Worker in the account uses, and rename the `CART_*` bindings to what they limit.
- New resources are created with `pnpm exec wrangler d1 create <project>-db`, `pnpm exec wrangler kv namespace create <project>-cache` and `pnpm exec wrangler r2 bucket create <project>-assets`. These create real resources in the user's Cloudflare account and need `wrangler login`: show the user the names and get a yes before running them, then copy the ids they print into `wrangler.jsonc`.
- Afterwards: `pnpm cf-typegen`, create `.dev.vars` from `.dev.vars.example` with a fresh `BETTER_AUTH_SECRET`, `pnpm db:generate`, then `pnpm db:migrate` (or `pnpm db:migrate:remote` while the D1 binding has `"remote": true`).
- Finish by searching the project (outside this section) for `tanstack-fast`, `tanstack_fast_db`, `tanstack-faster`, `tanstack-cloudflare`, `d83bd6b6-e112-4640-853b-d8cab86732ba` and `2069204dd71a4931884227dc8724ab3d`. None may remain, and no `ratelimits` entry may still use `1001`, `1002` or `1003`. Then delete this section, and in step 1 of "Getting started" in `README.md` delete the sentence that points to it.

# Commands
- Dev server: `pnpm dev` (port 3000)
- Build: `pnpm build`
- Typecheck: `pnpm typecheck`
- Lint + format check: `pnpm check` (auto-fix: `pnpm exec biome check --write`)
- Test: `pnpm test` / single file: `pnpm exec vitest run <file>`
- DB: `pnpm db:generate` (migration from schema) → `pnpm db:migrate` (local D1) / `pnpm db:migrate:remote`
  - Bindings in `wrangler.jsonc` with `"remote": true` make `pnpm dev` use the real Cloudflare resources; check before migrating or writing data
- Env types: `pnpm cf-typegen` after changing `wrangler.jsonc` or `.dev.vars.example`
- Add UI component: `pnpm dlx shadcn@latest add <component>`

Before finishing a change, run `pnpm typecheck`, `pnpm check` and `pnpm build`.

# Architecture
```
src/
  routes/              # file-based routes: URLs, loaders, head(), guards only
  features/<name>/
    components/        # UI for this feature
    server/            # server-only modules (Worker env, D1, secrets, SDK clients)
    functions.ts       # server functions (createServerFn) callable from client code
    client.ts          # browser-side clients (e.g. authClient)
    store.ts           # Zustand store for this feature's shared client state (optional)
    schema.ts          # Drizzle tables for this feature
  components/          # shared components; components/ui = shadcn (generated)
  db/                  # D1 client (index.ts) + schema.ts re-exporting feature schemas
  lib/                 # shared utils: site.ts (SEO config), seo.ts, utils.ts (cn)
```

Rules (the import rules are enforced by Biome in `biome.json`):
- Routes stay thin: move UI into `features/<name>/components/` and data access into `server/` + `functions.ts`.
- Client code (routes, components, `client.ts`) must not import `cloudflare:workers`, `@/db` or anything in `features/*/server/`. Call a server function from `functions.ts` instead.
- No barrel `index.ts` files or `export *`. Import modules by direct path, e.g. `@/features/auth/components/sign-in-form`. Barrels pull whole features into the main bundle.
- Features don't import each other's internals; move shared code to `src/lib/` or `src/components/`.
- New tables: define them in `features/<name>/schema.ts`, re-export from `src/db/schema.ts` with a relative path (drizzle-kit doesn't resolve `@/`), then `pnpm db:generate`.
- Access Worker bindings/secrets via `import { env } from "cloudflare:workers"` (server-only).

# State
- Server data (D1, APIs): TanStack Query. Shareable UI state (filters, tabs, pagination): URL search params validated with Zod. State of one component or form: `useState`.
- Client-only state shared across distant components (cart, wizard, UI preferences): Zustand, in `features/<name>/store.ts`. `src/features/counter/` is a working example (shown on the home page); copy its pattern. To remove it, delete the folder and the `Counter` import and `<Counter />` element in `src/routes/index.tsx`.
- A store created with `create()` at module scope is shared by every request in the Worker isolate. Never write per-user data to it during SSR: update it only from event handlers and effects. If the server must render with store data, build the store per request with `createStore` and provide it through React context.
- With the `persist` middleware, set `skipHydration: true` and call `useStore.persist?.rehydrate()` in an effect, so the first client render matches the server HTML. Keep the `?.`: `persist` is undefined when the browser blocks localStorage.

# Animation
- Open/close of shadcn components (dialog, sheet, popover, accordion): `tw-animate-css` classes such as `animate-in` and `fade-in-0`. It is imported in `src/styles.css`; the shadcn components produce no animation without it.
- Hover, focus, colour and size changes: Tailwind `transition-*` utilities.
- What CSS can't do well (layout animations, gestures, drag, scroll-linked effects, exit animations for your own components): Motion. Import from `motion/react` (`motion`, `AnimatePresence`), not `framer-motion`.
- Import Motion in the component that animates, not in `src/routes/__root.tsx`, so routes that don't animate don't load it.
- Reduced motion, CSS: the `prefers-reduced-motion` rule at the end of `src/styles.css` cuts every CSS animation and transition (including the shadcn ones) to near-zero. Keep it.
- Reduced motion, Motion: that CSS rule does not reach Motion's JS animations. Wrap Motion subtrees in `<MotionConfig reducedMotion="user">`.
- Motion components are server-rendered with their `initial` styles. Don't put `initial={{ opacity: 0 }}` on above-the-fold content: it stays invisible until hydration.

# Auth
- Better Auth config: `src/features/auth/server/auth.ts`, mounted at `src/routes/api/auth/$.ts`.
- Read the session with `getSession()` from `@/features/auth/functions` (it strips the session token; never send the token to the client).
- Protected pages go under `src/routes/_authed/` (redirects to `/sign-in`, `noindex`).
- `_authed/` only protects pages. Every server function is a public HTTP endpoint: one that reads or writes user data must call `auth.api.getSession()` itself and scope its queries to that user's id.
- Browser actions (sign in/up/out, social) use `authClient` from `@/features/auth/client`.
- After adding Better Auth plugins that need tables, update `src/features/auth/schema.ts` (Better Auth CLI: `pnpm dlx auth@latest generate`).

# Security
- Response headers (CSP `frame-ancestors`, `X-Frame-Options`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) are added in `src/server.ts` to everything the Worker returns. Static files in `/public` get theirs from `public/_headers`. Add or change headers there, not per route.
- The CSP does not restrict `script-src`, because SSR emits inline scripts. Tightening it needs per-request nonces.
- Auth rate limiting is on in production builds and counts in the D1 `rate_limit` table (`rateLimit` in `src/features/auth/server/auth.ts`). Keep `storage: "database"`: Better Auth's in-memory default is per isolate and does not work on Workers. The table must be migrated before deploying or auth requests fail.
- The client IP comes from `cf-connecting-ip`. Don't read `x-forwarded-for`; clients can set it.
- Redirect targets taken from the URL must pass `isSameOriginPath` (`src/routes/sign-in.tsx`).
- `src/components/error-boundary.tsx` shows `error.message` only in development. Don't surface raw server errors to users.

# SEO
- Site-wide settings in `src/lib/site.ts` (name, production `url`, description, OG image).
- Every page route sets `head: () => seo({ title, description })`; use `noindex: true` for private pages.
- Canonical URL, `og:url`, JSON-LD and icons are added by `src/routes/__root.tsx`; don't add them per route.
- `/sitemap.xml` is generated from the router. Opt a route out with `staticData: { sitemap: false }`; add dynamic URLs in `getDynamicEntries()` in `src/routes/sitemap[.]xml.ts`.

# Code Style
- Biome: tab indentation, double quotes, organized imports; `@/` alias for `src/`
- Strict TypeScript, no unused locals/parameters
- camelCase for variables/functions, PascalCase for components, kebab-case file names
- Validate input with Zod (search params, forms, server function inputs)
- Styling: Tailwind CSS with `cn()` for class merging; prefer shadcn components over custom primitives

# Don't edit
- `src/routeTree.gen.ts` (generated by the router plugin)
- `worker-configuration.d.ts` (run `pnpm cf-typegen`)
- `src/components/ui/*` by hand unless needed; they're shadcn-generated and can be overwritten
- Existing migrations in `drizzle/`; generate new ones instead

# Secrets
- Local: `.dev.vars` (gitignored), template in `.dev.vars.example`
- Production: `wrangler secret put <NAME>`
