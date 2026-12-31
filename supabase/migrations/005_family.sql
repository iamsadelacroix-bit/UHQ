-- Family accounts. Each active member sees only their own rows.
-- Apply after 001, 003, and 004.

create table if not exists lifehq_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'member',
  status text not null default 'active',
  created_at timestamptz default now()
);

create table if not exists lifehq_invites (
  id text primary key,
  code_hash text not null unique,
  label text default '',
  created_by uuid,
  expires_at timestamptz,
  revoked_at timestamptz,
  used_by uuid,
  used_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists lifehq_reset_codes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists import_tokens (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  token_prefix text not null,
  created_at timestamptz default now(),
  revoked_at timestamptz
);

create table if not exists coach_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day text not null,
  count int not null default 0,
  primary key (user_id, day)
);

create table if not exists stickers (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  page_id text not null,
  kind text not null,
  image text default '',
  x numeric default 24,
  y numeric default 24,
  size numeric default 56,
  rotation numeric default 0,
  updated_at timestamptz default now()
);

create or replace function is_lifehq_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from lifehq_members
    where user_id = auth.uid() and status = 'active'
  );
$$;

create or replace function is_lifehq_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from lifehq_members
    where user_id = auth.uid() and status = 'active' and role = 'admin'
  );
$$;

revoke all on function is_lifehq_member() from public;
revoke all on function is_lifehq_admin() from public;
grant execute on function is_lifehq_member() to authenticated;
grant execute on function is_lifehq_admin() to authenticated;

insert into lifehq_members (user_id, email, role, status)
select user_id, email, 'admin', 'active'
from app_owner
where user_id is not null
on conflict (user_id) do update set role = 'admin', status = 'active', email = excluded.email;

do $$
declare
  t text;
begin
  foreach t in array array[
    'settings','tasks','priorities','calendar_events','goals','milestones','home_notes','briefings',
    'email_cache','vip_senders','importance_rules','reply_drafts','reply_templates','accounts',
    'transactions','imports','category_rules','budgets','bills','subscriptions','savings_goals',
    'savings_entries','debts','debt_payments','alerts','checkins','meals','meal_favorites','water_logs',
    'insight_questions','insight_results','career_goals','applications','credentials','career_contacts',
    'documents','connections','edit_history','push_subscriptions','assistant_notes',
    'appointments','routines','routine_items','routine_checks','beauty_items',
    'vision_boards','vision_items','brain_dump','coach_messages','design_themes','stickers'
  ]
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format('drop policy if exists member_all on %I', t);
    execute format(
      'create policy member_all on %I for all to authenticated using (is_lifehq_member() and user_id = auth.uid()) with check (is_lifehq_member() and user_id = auth.uid())',
      t
    );
  end loop;
end $$;

alter table lifehq_members enable row level security;
alter table lifehq_members force row level security;
drop policy if exists members_self on lifehq_members;
create policy members_self on lifehq_members
  for select to authenticated
  using (user_id = auth.uid() or is_lifehq_admin());
drop policy if exists members_admin_update on lifehq_members;
create policy members_admin_update on lifehq_members
  for update to authenticated
  using (is_lifehq_admin())
  with check (is_lifehq_admin());

alter table lifehq_invites enable row level security;
alter table lifehq_invites force row level security;
drop policy if exists invites_admin on lifehq_invites;
create policy invites_admin on lifehq_invites
  for all to authenticated
  using (is_lifehq_admin())
  with check (is_lifehq_admin());

alter table import_tokens enable row level security;
alter table import_tokens force row level security;
drop policy if exists import_tokens_own on import_tokens;
create policy import_tokens_own on import_tokens
  for all to authenticated
  using (is_lifehq_member() and user_id = auth.uid())
  with check (is_lifehq_member() and user_id = auth.uid());

alter table coach_usage enable row level security;
alter table coach_usage force row level security;
drop policy if exists coach_usage_own on coach_usage;
create policy coach_usage_own on coach_usage
  for select to authenticated
  using (is_lifehq_member() and user_id = auth.uid());

alter table lifehq_reset_codes enable row level security;
alter table lifehq_reset_codes force row level security;

drop policy if exists documents_owner on storage.objects;
drop policy if exists documents_member on storage.objects;
create policy documents_member on storage.objects
  for all to authenticated
  using (bucket_id = 'documents' and is_lifehq_member() and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'documents' and is_lifehq_member() and (storage.foldername(name))[1] = auth.uid()::text);
