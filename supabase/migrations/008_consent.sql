-- App Store consent, coach reports. Apply after 007.

alter table lifehq_members add column if not exists terms_version text;
alter table lifehq_members add column if not exists privacy_version text;
alter table lifehq_members add column if not exists consented_at timestamptz;
alter table lifehq_members add column if not exists analytics_consent boolean not null default false;

create table if not exists coach_reports (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id text,
  reason text not null default '',
  reply_excerpt text not null default '',
  created_at timestamptz default now()
);

alter table coach_reports enable row level security;
alter table coach_reports force row level security;
drop policy if exists member_all on coach_reports;
create policy member_all on coach_reports
  for all to authenticated
  using (is_lifehq_member() and user_id = auth.uid())
  with check (is_lifehq_member() and user_id = auth.uid());
