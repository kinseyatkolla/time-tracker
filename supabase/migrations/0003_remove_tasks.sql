-- Phase 2 revision: remove the tasks tier entirely.
-- Time is now tracked directly against a project (Client → Project). Billing
-- type (hourly | flat_per_entry) and flat_amount move from tasks onto projects.
-- Task-level detail is captured in time_entries.notes as free text.

begin;

-- ---------------------------------------------------------------------------
-- 1. Projects gain billing_type + flat_amount (previously task-level).
--    projects.hourly_rate already exists (nullable → inherit client rate).
-- ---------------------------------------------------------------------------
alter table public.projects
  add column billing_type text not null default 'hourly'
    check (billing_type in ('hourly', 'flat_per_entry')),
  add column flat_amount numeric(12, 2);

alter table public.projects
  add constraint projects_flat_amount_present check (
    billing_type <> 'flat_per_entry' or flat_amount is not null
  );

-- Best-effort backfill: if a project historically had exactly one task and it
-- was flat, carry that billing config up to the project.
update public.projects p
set billing_type = t.billing_type,
    flat_amount  = t.flat_amount
from (
  select project_id,
         min(billing_type) as billing_type,
         min(flat_amount)  as flat_amount,
         count(*)          as task_count,
         count(*) filter (where billing_type = 'flat_per_entry') as flat_count
  from public.tasks
  group by project_id
) t
where t.project_id = p.id
  and t.task_count = 1
  and t.flat_count = 1;

-- ---------------------------------------------------------------------------
-- 2. Repoint time_entries from task_id → project_id.
-- ---------------------------------------------------------------------------
alter table public.time_entries
  add column project_id uuid references public.projects (id) on delete restrict;

update public.time_entries te
set project_id = t.project_id
from public.tasks t
where te.task_id = t.id;

alter table public.time_entries
  alter column project_id set not null;

create index time_entries_project_id_idx on public.time_entries (project_id);

-- Drop the old task linkage (index on task_id drops with the column).
alter table public.time_entries drop column task_id;

-- ---------------------------------------------------------------------------
-- 3. Drop the tasks table (its updated_at trigger drops with it).
-- ---------------------------------------------------------------------------
drop table public.tasks;

commit;
