# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is an online platform (UI in Spanish) for playing retro arcade games in the browser and competing for the highest score. Game catalog and scores live in Supabase; four real games are playable (ROCAS, CAÍDA, BLOQUE BUSTER, SERPENTINA and more) see `references\implemented-games.md` when you need to check which games are implemented and how implemented new ones. `README.md` holds the full setup guide (env vars, Supabase CLI, migrations).

### Routes (`app/`)

- `/` home landing · `/juegos` library (category filter) · `/juegos/[id]` game detail + leaderboard · `/juegos/[id]/jugar` player · `/salon` Hall of Fame · `/acerca` about + contact form · `/auth` login/register (mock) · `/api/health` Supabase health check.
- Server Actions: `app/acerca/actions.ts` (`sendContact`, Resend) and `app/juegos/[id]/jugar/actions.ts` (`saveScore`, validates and calls `updateTag("scores")`).

### Data (Supabase)

- Tables `games` and `scores`; the app reads the views `game_catalog` (games with `best`, `plays`) and `leaderboard` (best score per player per game, with rank). Schema in `supabase/migrations/`; one migration per published game (`add_game_<id>.sql`).
- RLS: public read of `games`/`scores`; anonymous insert into `scores` limited to `game_id`, `player`, `score`. No update/delete.
- Pages never query Supabase directly: they use `lib/queries.ts` (`getGames`, `getGame`, `getLeaderboard`, `getLeaderboards`), which use `"use cache"` + `cacheTag("games" | "scores")`.
- Clients in `lib/supabase/`: `server` (cookies, `server-only`), `client` (`"use client"`), `public` (`createPublicClient`, no cookies — required inside `"use cache"` and used by `saveScore`). `database.types.ts` is generated (`npm run supabase:types`), never edit by hand.
- `npm run build` needs valid `NEXT_PUBLIC_SUPABASE_*` vars and network: `/juegos/[id]` uses `generateStaticParams` over `games`.
- The Supabase MCP server is configured in `.mcp.json` for the linked project.

### Games

- Contract in `lib/game-engine.ts`: each engine exports `createXGame(canvas, callbacks) => GameInstance` (`pause`/`resume`/`destroy`), reporting `onStats` (only on change) and `onGameOver` (once).
- Engines live in `lib/<game>/` (`constants.ts`, `engine.ts`, plus extras like `entities.ts`, `levels.ts`, `sprites.ts`). Screens in `components/<game>-screen.tsx`, built on the shared `components/game-canvas.tsx` (DPR backing store, lifecycle, pause).
- `components/game-player.tsx` owns the HUD, pause (keyboard + tab visibility), game-over modal and score saving. A game is registered in `GAME_SCREENS` with its `Screen` and `controls`; a game in `games` without an entry runs in simulation mode.
- Each game needs a `.cover-<id>` class in `app/globals.css`.
- Ports start from `references/started-games/` (plain JS originals); extra assets in `references/source-assets/`.

### Other

- Session (`lib/session.tsx`) is a mock: `localStorage` store via `useSyncExternalStore`, no real auth yet, so player names are unverified.
- Home "recent scores" / "top players" still come from static data in `lib/home.ts`.
- Visual design follows `references/templates/` (original JSX/HTML/CSS mockups); `app/globals.css` must match `references/templates/styles.css`.

## Commands

- `npm run dev` · `npm run build` (also type-checks) · `npm run lint` · `npx tsc --noEmit`
- `npm run supabase:types` regenerates DB types after every schema change.
- Migrations: `npx supabase migration new <name>` then `npx supabase db push --remote` (no local stack; applies to the linked project).
- No test framework is configured.

## Skills and workflow

Work follows Spec Driven Design: specs live in `specs/NN-<slug>.md` (status `Borrador` → `Aprobado` → `Implementado`), written in Spanish. `specs/.spec-config.yml`: `AutoCreateBranch: true` (branch `spec-NN-slug`), `AutoCommitSteps: false`. Each spec is merged to `main` through a PR.

- `/spec` and `/spec-impl` (from https://github.com/Klerith/fernando-skills, install: `npx skills@latest add Klerith/fernando-skills`): write a spec, then implement it step by step.
- `/add-game <references/started-games folder | one-line description>` (`.claude/skills/add-game/`): writes the spec for a new game (port or original) with its platform integration and leaderboard, following `integration-contract.md` and `spec-template.md`. Implement it afterwards with `/spec-impl`. Original games only: no recreations of specific commercial games.
- `/frontend-design`: always use it to design user interface using HTML.

Skills are mirrored in `.agents/skills/` and pinned in `skills-lock.json`.

## Stack and configuration

- **Next.js 16.4 (App Router) + React 19.3 + TypeScript strict.** APIs differ from older Next.js; check `node_modules/next/dist/docs/` (`01-app/` covers the App Router) before using a Next API.
- `next.config.ts` enables `cacheComponents` (Cache Components / `"use cache"` model), `partialPrefetching`, and `experimental.agentFeedback`. Write data fetching and caching against the Cache Components model (`"use cache"`, `cacheTag`, `updateTag`), not the legacy `fetch` cache / route segment config options.
- **Tailwind CSS v4**, wired through Turbopack with the `@tailwindcss/turbopack` loader on `*.css` (no PostCSS config, no `tailwind.config.*`), **without preflight** (only theme + utilities layers). Single dark neon theme: CSS variables in `:root` of `app/globals.css`, exposed to utilities under `@theme inline` (`bg-bg-2`, `text-cyan`, `font-pixel`…).
- Fonts via `next/font/google`: Press Start 2P (`--font-pixel`), JetBrains Mono / Courier Prime (`--font-mono`).
- Email via **Resend** (`RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`). Env vars documented in `.env.template`; copy to `.env.local`.
- Layout and page props use the global generated types (e.g. `LayoutProps<"/">`, `PageProps<"/juegos/[id]">`) rather than hand-written prop types.
- Path alias: `@/*` maps to the repo root.
