-- Work Tracker initial schema + RLS
-- Run this in the Supabase SQL editor (or via supabase db push).

create extension if not exists "pgcrypto";

-- =========================
-- Profiles (roles)
-- =========================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'reader' check (role in ('admin', 'developer', 'reader')),
  created_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);

alter table public.profiles enable row level security;

-- Helper functions (security definer) to avoid RLS recursion on profiles.
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_developer_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'developer')
  );
$$;

-- Create a profile row when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    'reader' -- everyone signs up as Reader; Admins are promoted manually/by an Admin
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Enforce: users must not be able to change their own role.
-- Also only admins may change roles at all.
create or replace function public.prevent_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    -- Only admins can change roles.
    if not public.is_admin() then
      raise exception 'Only admins can change roles.';
    end if;
    -- No one can change their own role (including admins).
    if auth.uid() = old.id then
      raise exception 'You cannot change your own role.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_role_change_trigger on public.profiles;
create trigger prevent_role_change_trigger
  before update on public.profiles
  for each row execute procedure public.prevent_role_change();

-- Profiles RLS policies
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid() and role = 'reader');

drop policy if exists "Users can update own profile (not role)" on public.profiles;
create policy "Users can update own profile (not role)"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
  -- The prevent_role_change trigger is the authoritative guard against role changes.

-- =========================
-- Projects
-- =========================
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists projects_created_at_idx on public.projects(created_at desc);

alter table public.projects enable row level security;

drop policy if exists "Projects are viewable by authenticated users" on public.projects;
create policy "Projects are viewable by authenticated users"
  on public.projects for select
  to authenticated
  using (true);

drop policy if exists "Developers and admins can create projects" on public.projects;
create policy "Developers and admins can create projects"
  on public.projects for insert
  to authenticated
  with check (public.is_developer_or_admin() and created_by = auth.uid());

drop policy if exists "Developers and admins can update projects" on public.projects;
create policy "Developers and admins can update projects"
  on public.projects for update
  to authenticated
  using (public.is_developer_or_admin())
  with check (public.is_developer_or_admin());

drop policy if exists "Developers and admins can delete projects" on public.projects;
create policy "Developers and admins can delete projects"
  on public.projects for delete
  to authenticated
  using (public.is_developer_or_admin());

-- =========================
-- Tasks
-- =========================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  summary text not null default '',
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  priority text check (priority in ('low', 'medium', 'high')),
  due_date date,
  assignee_id uuid references public.profiles(id) on delete set null,
  -- sections: [{ "heading": string, "description": string, "checklist": [{ "text": string, "done": boolean }] }]
  sections jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists tasks_project_id_idx on public.tasks(project_id);
create index if not exists tasks_assignee_id_idx on public.tasks(assignee_id);
create index if not exists tasks_status_idx on public.tasks(status);
create index if not exists tasks_priority_idx on public.tasks(priority);
create index if not exists tasks_created_at_idx on public.tasks(created_at desc);

alter table public.tasks enable row level security;

drop policy if exists "Tasks are viewable by authenticated users" on public.tasks;
create policy "Tasks are viewable by authenticated users"
  on public.tasks for select
  to authenticated
  using (true);

drop policy if exists "Developers and admins can create tasks" on public.tasks;
create policy "Developers and admins can create tasks"
  on public.tasks for insert
  to authenticated
  with check (public.is_developer_or_admin() and created_by = auth.uid());

drop policy if exists "Developers and admins can update tasks" on public.tasks;
create policy "Developers and admins can update tasks"
  on public.tasks for update
  to authenticated
  using (public.is_developer_or_admin())
  with check (public.is_developer_or_admin());

drop policy if exists "Developers and admins can delete tasks" on public.tasks;
create policy "Developers and admins can delete tasks"
  on public.tasks for delete
  to authenticated
  using (public.is_developer_or_admin());

-- =========================
-- Comments
-- =========================
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists comments_task_id_idx on public.comments(task_id, created_at asc);

alter table public.comments enable row level security;

drop policy if exists "Comments are viewable by authenticated users" on public.comments;
create policy "Comments are viewable by authenticated users"
  on public.comments for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can create comments" on public.comments;
create policy "Authenticated users can create comments"
  on public.comments for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users can delete their own comments or admins can delete any" on public.comments;
create policy "Users can delete their own comments or admins can delete any"
  on public.comments for delete
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- =========================
-- Convenience: grant usage to authenticated role (RLS still applies)
-- =========================
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.comments to authenticated;
