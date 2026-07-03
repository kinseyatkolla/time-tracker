-- Time Tracker — Phase 1 foundations schema (PRODUCT_SPEC.md §5)
-- Single-user app for CMYK/RGB LLC. All money is numeric (no float drift),
-- durations are exact integer minutes, timestamps are timestamptz stored UTC.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- ---------------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- clients
-- ---------------------------------------------------------------------------
create table public.clients (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  contact_name     text,
  email            text,
  default_rate     numeric(12, 2),
  invoice_schedule text not null default 'none'
                     check (invoice_schedule in ('none', 'weekly', 'monthly')),
  notes            text,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger clients_set_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- projects (belong to exactly one client)
-- ---------------------------------------------------------------------------
create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  -- restrict deleting a client that still has projects; archive instead
  client_id   uuid not null references public.clients (id) on delete restrict,
  name        text not null,
  hourly_rate numeric(12, 2), -- nullable → inherit client default_rate
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index projects_client_id_idx on public.projects (client_id);

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- tasks (work buckets within a project)
-- ---------------------------------------------------------------------------
create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  -- restrict deleting a project that still has tasks; archive instead
  project_id    uuid not null references public.projects (id) on delete restrict,
  name          text not null,
  billing_type  text not null default 'hourly'
                  check (billing_type in ('hourly', 'flat_per_entry')),
  rate_override numeric(12, 2), -- nullable → inherit project/client rate
  flat_amount   numeric(12, 2), -- required when billing_type = 'flat_per_entry'
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- flat_per_entry tasks must carry a flat_amount
  constraint tasks_flat_amount_present check (
    billing_type <> 'flat_per_entry' or flat_amount is not null
  )
);

create index tasks_project_id_idx on public.tasks (project_id);

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- invoices (created empty in Phase 1; populated in Phase 3)
-- Defined before time_entries because time_entries references it.
-- ---------------------------------------------------------------------------
create table public.invoices (
  id                   uuid primary key default gen_random_uuid(),
  invoice_number       integer not null unique, -- global sequential, zero-padded in UI
  client_id            uuid not null references public.clients (id) on delete restrict,
  period_start         date,
  period_end           date,
  status               text not null default 'draft'
                         check (status in ('draft', 'sent', 'paid')),
  subtotal             numeric(12, 2) not null default 0,
  tax_set_aside_pct    numeric(5, 2) not null default 30,
  tax_set_aside_amount numeric(12, 2) not null default 0,
  generated_by         text not null default 'manual'
                         check (generated_by in ('manual', 'schedule')),
  issued_at            timestamptz,
  sent_at              timestamptz,
  paid_at              timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index invoices_client_id_idx on public.invoices (client_id);

create trigger invoices_set_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- time_entries (created empty in Phase 1; populated in Phase 2)
-- ---------------------------------------------------------------------------
create table public.time_entries (
  id               uuid primary key default gen_random_uuid(),
  -- restrict deleting a task that still has entries; archive instead
  task_id          uuid not null references public.tasks (id) on delete restrict,
  date             date not null, -- entry "date" is defined in America/Denver
  started_at       timestamptz,
  stopped_at       timestamptz,
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  notes            text,
  is_running       boolean not null default false,
  snapshot_rate    numeric(12, 2), -- null for flat_per_entry entries
  snapshot_amount  numeric(12, 2),
  -- releasing a deleted invoice returns entries to uninvoiced
  invoice_id       uuid references public.invoices (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index time_entries_task_id_idx on public.time_entries (task_id);
create index time_entries_invoice_id_idx on public.time_entries (invoice_id);
create index time_entries_date_idx on public.time_entries (date);

create trigger time_entries_set_updated_at
  before update on public.time_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- settings (single row enforced via id = 1)
-- ---------------------------------------------------------------------------
create table public.settings (
  id                  integer primary key default 1 check (id = 1),
  tax_set_aside_pct   numeric(5, 2) not null default 30,
  week_starts_on      text not null default 'monday'
                        check (week_starts_on in ('monday', 'sunday')),
  weekly_cutoff_time  time not null default '21:00',
  timezone            text not null default 'America/Denver',
  business_name       text,
  business_address    text,
  business_email      text,
  business_url        text,
  business_tagline    text,
  next_invoice_number integer not null default 1,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create trigger settings_set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Single-user app: exactly one authenticated account. Any authenticated
-- request has full access; anonymous requests have none.
-- ---------------------------------------------------------------------------
alter table public.clients      enable row level security;
alter table public.projects     enable row level security;
alter table public.tasks        enable row level security;
alter table public.invoices     enable row level security;
alter table public.time_entries enable row level security;
alter table public.settings     enable row level security;

create policy "authenticated full access" on public.clients
  for all to authenticated using (true) with check (true);

create policy "authenticated full access" on public.projects
  for all to authenticated using (true) with check (true);

create policy "authenticated full access" on public.tasks
  for all to authenticated using (true) with check (true);

create policy "authenticated full access" on public.invoices
  for all to authenticated using (true) with check (true);

create policy "authenticated full access" on public.time_entries
  for all to authenticated using (true) with check (true);

create policy "authenticated full access" on public.settings
  for all to authenticated using (true) with check (true);
