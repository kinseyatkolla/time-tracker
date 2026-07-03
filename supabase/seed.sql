-- Time Tracker — Phase 1 seed data (PRODUCT_SPEC.md §3, §7)
-- Safe to run against a fresh database. Idempotent-ish: clears the domain
-- tables first so re-running produces the same state.

begin;

-- Reset (children first to respect FKs). Does not touch auth.users.
truncate table public.time_entries, public.invoices, public.tasks,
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
-- ---------------------------------------------------------------------------
with uc_client as (
  insert into public.clients (name, default_rate, invoice_schedule)
  values ('THE UNIVERSE CONSPIRES', 25, 'weekly')
  returning id
),
uc_project as (
  insert into public.projects (client_id, name)
  select id, 'THE UNIVERSE CONSPIRES' from uc_client
  returning id
)
insert into public.tasks (project_id, name, billing_type)
select id, t.name, 'hourly'
from uc_project,
     (values ('Design'), ('Programming'), ('Project Management')) as t(name);

-- ---------------------------------------------------------------------------
-- Client: MACH (monthly, $125/hr default)
-- ---------------------------------------------------------------------------
with mach_client as (
  insert into public.clients (name, default_rate, invoice_schedule)
  values ('MACH', 125, 'monthly')
  returning id
),
mach_project as (
  insert into public.projects (client_id, name)
  select id, 'MACH 2026' from mach_client
  returning id
)
insert into public.tasks (project_id, name, billing_type)
select id, t.name, 'hourly'
from mach_project,
     (values ('Programming'), ('Project Management')) as t(name);

commit;
