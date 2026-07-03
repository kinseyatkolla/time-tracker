-- Phase 2: enforce exactly one running timer at a time (spec §2).
create unique index time_entries_one_running_idx
  on public.time_entries ((true))
  where is_running = true;
