# Time Tracker — CMYK/RGB LLC

A single-user time tracking + invoicing app for CMYK/RGB LLC. See
[`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md) for the full product spec — it is the
source of truth.

This repo currently implements **Phase 1 — Foundations**:

- Vue 3 + TypeScript + Vite (SPA), Pinia, Vue Router, Tailwind CSS,
  `@supabase/supabase-js`.
- Supabase Postgres schema (spec §5) with RLS, foreign keys, and CHECK enums.
- Email/password auth (single account, login page only — no signup UI).
- CRUD for **Clients → Projects → Tasks**, plus a **Settings** page.
- A shared, unit-tested **rate cascade** utility (task → project → client).

Timers, time entries, day/week views, and invoicing are **Phases 2–4** and are
intentionally not built yet. The `time_entries` and `invoices` tables exist
(empty) so later phases are pure app work.

---

## Prerequisites

- Node.js 20+ and npm.
- A Supabase project (hosted at supabase.com) **or** the
  [Supabase CLI](https://supabase.com/docs/guides/cli) for local development.

---

## 1. Install

```bash
npm install
```

## 2. Configure environment

Copy the example env file and fill in your project's API credentials
(Supabase dashboard → Project Settings → API):

```bash
cp .env.example .env
```

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

`.env` is gitignored — **never commit real keys**.

## 3. Apply the database schema + seed

The schema lives in [`supabase/migrations/`](./supabase/migrations) and the
seed data in [`supabase/seed.sql`](./supabase/seed.sql).

### Option A — Local Supabase (CLI)

```bash
supabase start          # boots local Postgres, Auth, etc.
supabase db reset       # applies migrations/ then runs seed.sql
```

`supabase db reset` recreates the database, runs every migration in order, and
then executes `seed.sql` (configured in `supabase/config.toml`). Use the local
API URL/anon key printed by `supabase start` in your `.env`.

### Option B — Hosted Supabase project

Link the CLI to your project and push:

```bash
supabase link --project-ref your-project-ref
supabase db push                        # applies migrations/
psql "$SUPABASE_DB_URL" -f supabase/seed.sql   # loads seed data
```

Or, without the CLI: open the Supabase dashboard → **SQL Editor**, paste and
run the contents of `supabase/migrations/0001_init.sql`, then paste and run
`supabase/seed.sql`.

## 4. Create the single login account

There is no signup flow. Create your one user via either:

- **Supabase CLI (local):** `supabase start` seeds no users — create one in
  Studio (`http://localhost:54323`) → Authentication → Add user, or:
- **Hosted:** Dashboard → Authentication → Users → **Add user** (set email +
  password, mark email confirmed).

> Tip: In hosted projects you may want to disable public signups under
> Authentication → Providers → Email. Local dev already has signups off via
> `supabase/config.toml`.

## 5. Run the app

```bash
npm run dev
```

Open the printed URL, sign in with your account, and you should see both
seeded clients (**THE UNIVERSE CONSPIRES**, **MACH**) with their projects and
tasks.

---

## Scripts

| Script              | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Start the Vite dev server                     |
| `npm run build`     | Type-check (`vue-tsc`) and build for prod     |
| `npm run preview`   | Preview the production build                  |
| `npm run test`      | Run the Vitest unit tests once                |
| `npm run test:watch`| Run Vitest in watch mode                      |
| `npm run typecheck` | Type-check only                               |

---

## Project structure

```
src/
  lib/supabase.ts        Supabase client (reads VITE_ env vars)
  types/database.ts      TypeScript mirror of the DB schema (single source)
  utils/
    money.ts             Cent-safe money helpers (no float drift)
    rates.ts             Rate cascade utility (task → project → client)
    rates.test.ts        Unit tests for the cascade (all fallback levels)
  stores/                Pinia stores: auth, clients, projects, tasks, settings
  layouts/AppLayout.vue  Sidebar shell
  views/                 Login, Clients, Projects, Tasks, Settings
  components/            ModalDialog, PageHeader, BrandMark
supabase/
  migrations/0001_init.sql   Schema, RLS, FKs, CHECK enums, triggers
  seed.sql                   Settings + seeded clients/projects/tasks
  config.toml                Local CLI config (signups off, seed path)
```

---

## Conventions (spec §8)

- **Money:** stored as Postgres `numeric`; all arithmetic done in integer cents
  (`src/utils/money.ts`) to avoid float drift.
- **Time:** durations are exact integer minutes — no rounding, anywhere.
- **Timezones:** timestamps stored UTC (`timestamptz`); the app displays
  America/Denver. Entry "dates" and the Friday 9pm cutoff are Denver-local.
- **Types:** the DB shape is mirrored once in `src/types/database.ts`.
- **Rate cascade:** implemented once in `src/utils/rates.ts` and reused
  everywhere a rate is resolved/displayed.

## Rate cascade

Resolution order for an hourly task:

1. Task `rate_override`
2. else Project `hourly_rate`
3. else Client `default_rate`

`flat_per_entry` tasks bill a fixed `flat_amount` per entry and skip the
cascade entirely. The UI shows the resolved rate with its source, e.g.
`$125.00/hr (inherited from client)`. Unit tests in `src/utils/rates.test.ts`
cover all three fallback levels plus the flat-fee case.
