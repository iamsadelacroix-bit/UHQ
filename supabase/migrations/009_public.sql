-- Public accounts, optional family groups. Apply after 008.
-- Existing members stay in the current admin family. New public accounts start with no family.

create table if not exists lifehq_families (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

alter table lifehq_members add column if not exists family_id uuid references lifehq_families(id) on delete set null;
alter table lifehq_invites add column if not exists family_id uuid references lifehq_families(id) on delete cascade;

do $$
declare
  admin_id uuid;
  fam uuid;
begin
  select user_id into admin_id
  from lifehq_members
  where role = 'admin' and status = 'active'
  order by created_at
  limit 1;
  if admin_id is not null and not exists (select 1 from lifehq_members where user_id = admin_id and family_id is not null) then
    fam := gen_random_uuid();
    insert into lifehq_families (id, created_by) values (fam, admin_id);
    update lifehq_members set family_id = fam where family_id is null;
    update lifehq_invites set family_id = fam where family_id is null;
  end if;
end $$;

create or replace function lifehq_my_family_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select family_id from lifehq_members
  where user_id = auth.uid() and status = 'active';
$$;

revoke all on function lifehq_my_family_id() from public;
grant execute on function lifehq_my_family_id() to authenticated;

alter table lifehq_families enable row level security;
alter table lifehq_families force row level security;
drop policy if exists families_member on lifehq_families;
create policy families_member on lifehq_families
  for select to authenticated
  using (id = lifehq_my_family_id());

drop policy if exists members_self on lifehq_members;
create policy members_self on lifehq_members
  for select to authenticated
  using (
    user_id = auth.uid()
    or (
      is_lifehq_admin()
      and family_id is not null
      and family_id = lifehq_my_family_id()
    )
  );

drop policy if exists members_admin_update on lifehq_members;
create policy members_admin_update on lifehq_members
  for update to authenticated
  using (
    is_lifehq_admin()
    and family_id is not null
    and family_id = lifehq_my_family_id()
  )
  with check (
    is_lifehq_admin()
    and family_id is not null
    and family_id = lifehq_my_family_id()
  );

drop policy if exists invites_admin on lifehq_invites;
create policy invites_admin on lifehq_invites
  for all to authenticated
  using (
    is_lifehq_admin()
    and family_id is not null
    and family_id = lifehq_my_family_id()
  )
  with check (
    is_lifehq_admin()
    and family_id is not null
    and family_id = lifehq_my_family_id()
  );
