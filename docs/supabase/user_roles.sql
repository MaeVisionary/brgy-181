-- Multiple roles per user, including custom roles (NOT YET APPLIED). Mirrors src/config/userRoles.ts.
-- A user keeps one main role (public.profiles.role) that decides the portal; user_roles adds more.
create table public.roles (
  id text primary key,                    -- 'secretary', 'kagawad', ... or 'role-<random>' for custom roles
  name text not null,
  description text not null default '',
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id),
  archived_at timestamptz                 -- soft delete only
);
create unique index roles_name_once on public.roles (lower(name)) where archived_at is null;

create table public.role_permissions (
  role_id text not null references public.roles (id),
  permission text not null,
  primary key (role_id, permission)
);

create table public.user_roles (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id),
  role_id text not null references public.roles (id),
  assigned_at timestamptz not null default now(),
  assigned_by uuid not null references public.profiles (id),
  ended_at timestamptz,                   -- a role taken off is ended, never erased
  ended_by uuid references public.profiles (id)
);
create unique index user_roles_active_once on public.user_roles (user_id, role_id) where ended_at is null;

-- Everything a user may do: main role + added roles + per-account grants.
create or replace function public.has_permission(p text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.role_permissions rp
    join public.roles r on r.id = rp.role_id and r.archived_at is null
    where rp.permission = p and (
      rp.role_id = (select role::text from public.profiles where id = auth.uid())
      or rp.role_id in (select role_id from public.user_roles where user_id = auth.uid() and ended_at is null)
    )
  );
$$;

alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
create policy roles_read on public.roles for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);
create policy user_roles_read on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_permission('users.manage'));
-- No insert, update or delete policies: changes go through the approval function (a second person approves), and nothing is deleted.
revoke delete on public.roles, public.role_permissions, public.user_roles from authenticated;
