-- v2: add Developer / DevOps track to tasks.
-- Safe for existing data: defaults to 'developer' and backfills existing rows.

alter table public.tasks
  add column if not exists track text not null default 'developer';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tasks_track_check'
  ) then
    alter table public.tasks
      add constraint tasks_track_check check (track in ('developer', 'devops'));
  end if;
end $$;

update public.tasks
set track = 'developer'
where track is null or track not in ('developer', 'devops');

create index if not exists tasks_project_track_idx on public.tasks(project_id, track);
