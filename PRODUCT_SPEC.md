# Time Tracker — Product Spec (v2)

A self-hosted time tracking + invoicing app for CMYK/RGB LLC (solo design/dev freelancer). Replaces Harvest free plan. Core loop: start/stop timers against client → project → task, add notes, review day/week totals with dollar amounts, and generate invoices (auto-drafted on a per-client schedule, emailed via Resend) with a built-in tax set-aside calculation.

---

## 0. Locked Decisions

| Decision              | Value                                                                                                                             |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Billing precision     | **Exact minutes** — no rounding on entries or invoices                                                                            |
| Week starts           | **Monday**                                                                                                                        |
| Tax set-aside         | **30%** of invoice subtotal                                                                                                       |
| Invoice numbering     | **General sequential** (`0001`, `0002`, …) across all clients                                                                     |
| Weekly invoice cutoff | **Friday 9:00 PM America/Denver** — entries after that roll to next week                                                          |
| Invoice branding      | Minimal, classic, black & white; "CMYK/RGB" wordmark; thin CMYK + RGB color bars as the only color accents (matches cmykrgb site) |
| Stack                 | Vue 3 + TypeScript + Supabase + Resend (details in §6)                                                                            |
| Timezone              | America/Denver everywhere (timers, cutoffs, invoice periods)                                                                      |

---

## 1. Core Concepts & Hierarchy

```
Client
 └── Project (per-client)
      └── Task ("buckets" like Design, Development, Project Management, Site Visit)
           └── Time Entry (a timer session or manual entry, with optional notes)
```

- **Clients** — who gets invoiced. Contact info, email (Resend recipient), default hourly rate, invoice schedule.
- **Projects** — belong to exactly one client. Can override the client's default rate.
- **Tasks** — work buckets within a project. Can override the project rate, and can be flat-fee instead of hourly.
- **Time Entries** — the atomic unit. Created by a live timer or manual entry. Date, duration, optional start/stop timestamps, optional notes ("bleed adjustments").

### Rate resolution (cascade)

1. Task `rate_override` if set
2. else Project `hourly_rate` if set
3. else Client `default_rate`

### Billing types (task-level)

- `hourly` — amount = exact minutes × resolved rate / 60
- `flat_per_entry` — fixed `flat_amount` per logged entry, regardless of duration
  - Example: "Site Visit" task = $15 flat per trip (drive/mileage/gas). Duration may still be recorded for reference but never affects the amount.

---

## 2. Time Tracking

### Timers

- One running timer at a time (starting a new one stops the current one).
- Start by picking Project → Task (recent/favorite combos surfaced first).
- Stop, resume, and edit (adjust duration, change task, add/edit notes).
- Running timer visible globally in app chrome + browser tab title.

### Manual entries

- Add/edit an entry on any date, duration typed directly (`1:28` style) — Harvest-style week grid editing.
- Notes field (optional, free text) on every entry.

### Views

- **Day view** — entries for a selected day: duration, notes, $ amount, Start button to resume that project/task. Day total in hours and $.
- **Week view (Mon–Sun)** — grid: rows = project/task combos, columns = days, inline-editable cells. Row totals, day totals, week total in hours and $.
- Calendar view: **out of scope** for MVP.
- Invoiced entries are locked and visually distinct (warn before editing; editing requires unlinking from a draft invoice — impossible once sent).

---

## 3. Money

### Dollar amounts everywhere

- Every entry, day total, week total, and project rollup shows time and computed $ value.
- Rates snapshot onto entries at creation (`snapshot_rate`, `snapshot_amount`) so future rate changes never rewrite history.

### Tax set-aside

- Fixed at **30%** (stored in settings, editable).
- Every invoice shows: subtotal → **"Set aside for taxes: $X"** (subtotal × 30%).
- Dashboard widget: year-to-date tax set-aside total across all invoices.

---

## 4. Invoicing

### Manual generation

- Pick client (optionally narrow to project) + date range (week / month / custom).
- Pulls all uninvoiced entries in range, grouped project → task:
  - Line items: task, exact hours (or trip count for flat-fee), rate, amount
  - Detail appendix: each entry's date, duration, and **notes**
- Statuses: `draft → sent → paid`. Entries link to their invoice on inclusion.

### Scheduled auto-drafting (Supabase scheduled Edge Functions)

- Client-level `invoice_schedule`: `weekly` | `monthly` | `none`.
- **Weekly** (THE UNIVERSE CONSPIRES): every **Friday 9:00 PM MT**, draft covering all uninvoiced entries dated ≤ that Friday. Entries logged after 9pm Friday roll into next week's draft.
- **Monthly** (MACH): on the **1st**, draft covering the prior calendar month (+ any older uninvoiced stragglers).
- Drafts land in a "Needs review" queue with a badge. Review → finalize → **send via Resend** (invoice email + PDF). Nothing sends without explicit review.

### Invoice document

- Numbering: global sequential, zero-padded (`0001`).
- Template: classic black & white, generous whitespace, "CMYK/RGB" wordmark, thin CMYK bar + RGB bar as header/footer accents (mirrors the website).
- **Footer sign-off**: the 9-square CMYK/RGB favicon mark (3×3 color grid, stored as SVG so it prints crisp) centered or left-aligned at the end of the invoice, with a small line of contact text beneath it — `hello@cmyk-rgb.info · cmyk-rgb.info · Denver & Manitou Springs, CO`. This is the only place the full-color mark appears; the rest of the document stays black & white with the thin color bars.
- Rendered as a print-optimized HTML view → PDF (browser print in MVP, automated PDF for email attachment in Phase 4).

---

## 5. Data Model

```
clients
  id, name, contact_name, email, default_rate,
  invoice_schedule (none|weekly|monthly), notes, archived_at

projects
  id, client_id, name, hourly_rate (nullable → inherit), archived_at

tasks
  id, project_id, name, billing_type (hourly|flat_per_entry),
  rate_override (nullable → inherit), flat_amount (nullable), archived_at

time_entries
  id, task_id, date, started_at (nullable), stopped_at (nullable),
  duration_minutes, notes, is_running, snapshot_rate, snapshot_amount,
  invoice_id (nullable), created_at, updated_at

invoices
  id, invoice_number (sequential), client_id, period_start, period_end,
  status (draft|sent|paid), subtotal, tax_set_aside_pct, tax_set_aside_amount,
  generated_by (manual|schedule), issued_at, sent_at, paid_at

settings  (single row)
  tax_set_aside_pct = 30, week_starts_on = 'monday',
  weekly_cutoff_time = '21:00', timezone = 'America/Denver',
  business_name = 'CMYK/RGB LLC', business_address,
  business_email = 'hello@cmyk-rgb.info', business_url = 'cmyk-rgb.info',
  business_tagline = 'Design & creative development — Denver & Manitou Springs, CO',
  next_invoice_number
```

All tables live in Supabase Postgres with RLS scoped to the single authenticated user.

---

## 6. Stack

- **Frontend**: Vue 3 + TypeScript + Vite, Pinia for state, Tailwind for styling. (SPA — no SSR needed for a single-user tool.)
- **Backend**: Supabase
  - Postgres (schema above) + Row Level Security
  - Supabase Auth (single user — you)
  - **Scheduled Edge Functions** for the Friday 9pm MT weekly job and the monthly 1st-of-month job
- **Email**: **Resend**, called from an Edge Function — sends finalized invoices (HTML email, PDF attachment in Phase 4) to the client's email on record.
- **PDF**: print-optimized invoice route with print CSS (MVP: browser print-to-PDF). Phase 4: automated PDF generation in the Edge Function for email attachments.
- **Timer accuracy**: server timestamps (`started_at`) as source of truth; UI ticks locally.

---

## 7. Build Phases

**Phase 1 — Foundations**
Supabase project + schema + RLS + auth. Clients/Projects/Tasks CRUD with rate cascade. Settings. Seed real data: THE UNIVERSE CONSPIRES (weekly), MACH (monthly), current rates and tasks.

**Phase 2 — Time tracking**
Timers (one-running-at-a-time), manual entries, notes, Day view, Week view (Mon–Sun grid), $ amounts everywhere.

**Phase 3 — Invoicing**
Manual invoice generation for a date range, exact-minute line items + notes appendix, 30% tax set-aside display, statuses, entry locking, sequential numbering, branded print/PDF view.

**Phase 4 — Automation & delivery**
Scheduled Edge Functions (Fri 9pm MT weekly, monthly on the 1st), "Needs review" queue, send-via-Resend flow with PDF attachment, tax set-aside dashboard widget.

**Later / nice-to-have**
Payment reminders, reports (income by client/quarter), CSV export for accountant, Harvest data import, invoice "paid" webhooks if you ever add online payment.

---

## 8. Notes for Implementation

- Store all timestamps UTC; convert to America/Denver at the edges. The 9pm Friday cutoff and "date" of an entry are defined in Denver time.
- `next_invoice_number` incremented transactionally when an invoice is created (draft gets its number immediately so drafts are traceable).
- Deleting a draft invoice releases its entries back to uninvoiced.
- Flat-fee entries: `snapshot_amount = flat_amount`, `snapshot_rate = null`.
