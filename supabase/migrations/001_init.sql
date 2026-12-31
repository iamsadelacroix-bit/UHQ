-- Life HQ schema. Apply in the Supabase SQL editor.
-- Every user table is limited to the signed-in owner through row-level security.
-- The app also fails closed unless OWNER_EMAIL matches the signed-in account.

create extension if not exists pgcrypto;

create table if not exists app_owner (
  id int primary key default 1 check (id = 1),
  email text not null,
  user_id uuid,
  google_id text
);

create or replace function is_lifehq_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from app_owner
    where id = 1
      and (
        (user_id is not null and user_id = auth.uid())
        or (email is not null and lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      )
  );
$$;

revoke all on function is_lifehq_owner() from public;
grant execute on function is_lifehq_owner() to authenticated;

create table if not exists settings (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text default '',
  week_start text default 'monday',
  theme text default 'light',
  setup_completed boolean default false,
  setup_step int default 0,
  water_goal numeric default 8,
  water_unit text default 'glasses',
  buffer numeric default 50,
  hide_amounts boolean default false,
  install_hint_dismissed boolean default false,
  morning_time text default '09:00',
  afternoon_time text default '14:00',
  sunday_time text default '10:00',
  checkin_reminder text default '20:00',
  notifications_enabled boolean default false,
  payday_weekday int,
  payday_cadence text,
  payday_anchor text,
  expected_pay numeric,
  planned_savings numeric default 0,
  ical_url text default '',
  briefing_sections jsonb default '[]'::jsonb,
  dismissed_alerts jsonb default '[]'::jsonb,
  categories jsonb default '[]'::jsonb,
  alert_rules jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists tasks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text default '',
  date text,
  start text,
  "end" text,
  priority_rank int,
  done boolean default false,
  hub_tag text,
  repeat_rule text default 'none',
  due_date text,
  completed_at text,
  updated_at timestamptz default now()
);

create table if not exists priorities (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date text not null,
  task_ids jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists calendar_events (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  date text not null,
  start text,
  "end" text,
  source text default 'manual',
  external_id text,
  location text default '',
  updated_at timestamptz default now()
);

create table if not exists goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  horizon text not null,
  start text,
  "end" text,
  progress_mode text default 'percent',
  progress_value numeric default 0,
  target_value numeric default 100,
  pinned boolean default false,
  icon text default 'flag',
  next_step text default '',
  target_date text,
  updated_at timestamptz default now()
);

create table if not exists milestones (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id text,
  title text not null,
  due text,
  done boolean default false,
  updated_at timestamptz default now()
);

create table if not exists home_notes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text default '',
  updated_at timestamptz default now()
);

create table if not exists briefings (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  date text not null,
  generated_text text not null,
  read_at text,
  updated_at timestamptz default now()
);

create table if not exists email_cache (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  sender text,
  sender_email text,
  subject text,
  snippet text,
  body text,
  date text,
  important boolean default false,
  handled boolean default false,
  starred boolean default false,
  attachments jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists vip_senders (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  name text default '',
  updated_at timestamptz default now()
);

create table if not exists importance_rules (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  keyword text not null,
  updated_at timestamptz default now()
);

create table if not exists reply_drafts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email_id text,
  "to" text,
  subject text,
  body text,
  status text default 'draft',
  send_id text,
  sent_at text,
  updated_at timestamptz default now()
);

create table if not exists reply_templates (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  updated_at timestamptz default now()
);

create table if not exists accounts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text default 'checking',
  balance numeric default 0,
  as_of text,
  institution text default '',
  plaid_item_id text,
  plaid_account_id text,
  updated_at timestamptz default now()
);

create table if not exists transactions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id text,
  date text not null,
  description text default '',
  amount numeric not null,
  category text default 'Other',
  pending boolean default false,
  source text default 'manual',
  import_hash text,
  plaid_transaction_id text,
  updated_at timestamptz default now()
);

create unique index if not exists transactions_user_hash on transactions(user_id, import_hash);

create table if not exists imports (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text,
  imported_at text,
  rows_added int default 0,
  rows_skipped int default 0,
  updated_at timestamptz default now()
);

create table if not exists category_rules (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pattern text not null,
  category text not null,
  updated_at timestamptz default now()
);

create table if not exists budgets (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start text,
  period_end text,
  category text,
  amount numeric default 0,
  updated_at timestamptz default now()
);

create table if not exists bills (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount numeric default 0,
  amount_varies boolean default false,
  due_date text,
  repeat text default 'monthly',
  autopay boolean default false,
  paid_dates jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists subscriptions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount numeric default 0,
  cycle text default 'monthly',
  last_charge text,
  updated_at timestamptz default now()
);

create table if not exists savings_goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target numeric default 0,
  saved numeric default 0,
  target_date text,
  updated_at timestamptz default now()
);

create table if not exists savings_entries (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id text,
  amount numeric default 0,
  date text,
  note text default '',
  updated_at timestamptz default now()
);

create table if not exists debts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  creditor text not null,
  starting_balance numeric default 0,
  current_balance numeric default 0,
  apr numeric,
  minimum_payment numeric default 0,
  due_day int default 1,
  updated_at timestamptz default now()
);

create table if not exists debt_payments (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id text,
  amount numeric default 0,
  date text,
  updated_at timestamptz default now()
);

create table if not exists alerts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text,
  message text,
  related_id text,
  created_at text,
  dismissed_at text,
  updated_at timestamptz default now()
);

create table if not exists checkins (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date text not null,
  mood int,
  energy int,
  sleep_hours numeric,
  water numeric,
  exercise_min numeric,
  note text default '',
  updated_at timestamptz default now()
);

create unique index if not exists checkins_user_date on checkins(user_id, date);

create table if not exists meals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date text,
  time text,
  type text,
  description text,
  favorite_id text,
  updated_at timestamptz default now()
);

create table if not exists meal_favorites (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text,
  description text,
  updated_at timestamptz default now()
);

create table if not exists water_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date text,
  time text,
  amount numeric default 1,
  updated_at timestamptz default now()
);

create table if not exists insight_questions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text,
  updated_at timestamptz default now()
);

create table if not exists insight_results (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text,
  result text,
  days_used int,
  computed_at text,
  updated_at timestamptz default now()
);

create table if not exists career_goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text default '',
  target_date text,
  updated_at timestamptz default now()
);

create table if not exists applications (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  organization text,
  role text,
  status text default 'saved',
  applied_on text,
  follow_up text,
  contact text default '',
  notes text default '',
  updated_at timestamptz default now()
);

create table if not exists credentials (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  issued text,
  expires text,
  updated_at timestamptz default now()
);

create table if not exists career_contacts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  organization text default '',
  email text default '',
  notes text default '',
  updated_at timestamptz default now()
);

create table if not exists documents (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  folder text default 'other',
  file_path text,
  mime text,
  size int default 0,
  expiry text,
  notes text default '',
  uploaded_at text,
  updated_at timestamptz default now()
);

create table if not exists connections (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  status text default 'disconnected',
  last_sync text,
  detail text default '',
  updated_at timestamptz default now()
);

create table if not exists edit_history (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  table_name text,
  record_id text,
  snapshot jsonb,
  saved_at text
);

create table if not exists connection_secrets (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  encrypted_payload text not null,
  updated_at timestamptz default now(),
  primary key (user_id, provider)
);

create table if not exists push_subscriptions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription jsonb not null,
  updated_at timestamptz default now()
);

-- Owner lookup table is not readable by the browser.
alter table app_owner enable row level security;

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
    'documents','connections','edit_history','push_subscriptions'
  ]
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format(
      'create policy owner_all on %I for all to authenticated using (is_lifehq_owner() and user_id = auth.uid()) with check (is_lifehq_owner() and user_id = auth.uid())',
      t
    );
  end loop;
end $$;

alter table connection_secrets enable row level security;
-- No policies for authenticated users: tokens stay server-side with the service role.

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists documents_owner on storage.objects;
create policy documents_owner on storage.objects
  for all to authenticated
  using (bucket_id = 'documents' and is_lifehq_owner() and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'documents' and is_lifehq_owner() and (storage.foldername(name))[1] = auth.uid()::text);
