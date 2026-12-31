-- Appointments, home routines, beauty, vision, brain dump, coach, and saved themes.
-- Apply after 001_init.sql and 003_safety.sql.

alter table settings add column if not exists prefs jsonb default '{}'::jsonb;
alter table checkins add column if not exists extras jsonb default '{}'::jsonb;

create table if not exists appointments (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  kind text default 'personal',
  date text not null,
  start text,
  "end" text,
  provider text default '',
  place text default '',
  address text default '',
  phone text default '',
  notes text default '',
  reminder_min int,
  updated_at timestamptz default now()
);

create table if not exists routines (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  area text default 'home',
  cadence text default 'weekly',
  weekdays jsonb default '[]'::jsonb,
  notes text default '',
  updated_at timestamptz default now()
);

create table if not exists routine_items (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id text not null references routines(id) on delete cascade,
  title text not null,
  sort int default 0,
  updated_at timestamptz default now()
);

create table if not exists routine_checks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id text not null references routines(id) on delete cascade,
  item_id text not null references routine_items(id) on delete cascade,
  period text not null,
  done boolean default false,
  updated_at timestamptz default now()
);

create table if not exists beauty_items (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  last_done text,
  interval_count int default 1,
  interval_unit text default 'weeks',
  cost numeric,
  provider text default '',
  notes text default '',
  updated_at timestamptz default now()
);

create table if not exists vision_boards (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  year int not null,
  title text not null,
  updated_at timestamptz default now()
);

create table if not exists vision_items (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null references vision_boards(id) on delete cascade,
  kind text default 'statement',
  body text default '',
  image_url text default '',
  goal_id text,
  milestone_id text,
  updated_at timestamptz default now()
);

create table if not exists brain_dump (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  done boolean default false,
  created_at text,
  updated_at timestamptz default now()
);

create table if not exists coach_messages (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  body text not null,
  created_at text,
  updated_at timestamptz default now()
);

create table if not exists design_themes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  payload jsonb not null,
  updated_at timestamptz default now()
);

do $$
declare
  t text;
begin
  foreach t in array array[
    'appointments','routines','routine_items','routine_checks','beauty_items',
    'vision_boards','vision_items','brain_dump','coach_messages','design_themes'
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
