-- Time Tracker — Phase 1 seed data (PRODUCT_SPEC.md §3, §7)
-- Safe to run against a fresh database. Idempotent-ish: clears the domain
-- tables first so re-running produces the same state.

begin;

-- Reset (children first to respect FKs). Does not touch auth.users.
truncate table public.time_entries, public.invoices,
               public.projects, public.clients restart identity cascade;

-- ---------------------------------------------------------------------------
-- settings (single row)
-- ---------------------------------------------------------------------------
insert into public.settings (
  id, tax_set_aside_pct, week_starts_on, weekly_cutoff_time, timezone,
  business_name, business_email, business_url, business_tagline,
  next_invoice_number
) values (
  1, 30, 'monday', '21:00', 'America/Denver',
  'CMYK/RGB LLC', 'hello@cmyk-rgb.info', 'cmyk-rgb.info',
  'Design & creative development — Denver & Manitou Springs, CO',
  1
)
on conflict (id) do update set
  tax_set_aside_pct   = excluded.tax_set_aside_pct,
  week_starts_on      = excluded.week_starts_on,
  weekly_cutoff_time  = excluded.weekly_cutoff_time,
  timezone            = excluded.timezone,
  business_name       = excluded.business_name,
  business_email      = excluded.business_email,
  business_url        = excluded.business_url,
  business_tagline    = excluded.business_tagline,
  next_invoice_number = excluded.next_invoice_number;

-- ---------------------------------------------------------------------------
-- Client: THE UNIVERSE CONSPIRES (weekly, $25/hr default)
-- Projects inherit the client rate unless overridden. Task-level detail now
-- lives in time_entries.notes, so we seed a single hourly project.
-- ---------------------------------------------------------------------------
with uc_client as (
  insert into public.clients (name, default_rate, invoice_schedule)
  values ('THE UNIVERSE CONSPIRES', 25, 'weekly')
  returning id
)
insert into public.projects (client_id, name, billing_type)
select id, 'THE UNIVERSE CONSPIRES', 'hourly' from uc_client;

-- ---------------------------------------------------------------------------
-- Client: MACH (monthly, $125/hr default)
-- ---------------------------------------------------------------------------
with mach_client as (
  insert into public.clients (name, default_rate, invoice_schedule)
  values ('MACH', 125, 'monthly')
  returning id
)
insert into public.projects (client_id, name, billing_type)
select id, 'MACH 2026', 'hourly' from mach_client;

commit;
