-- Safer deletes and assistant notes. Apply after 001_init.sql.

create table if not exists assistant_notes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  body text not null,
  created_at text,
  updated_at timestamptz default now()
);

alter table assistant_notes enable row level security;
drop policy if exists owner_all on assistant_notes;
create policy owner_all on assistant_notes
  for all to authenticated
  using (is_lifehq_owner() and user_id = auth.uid())
  with check (is_lifehq_owner() and user_id = auth.uid());

-- Remove child rows whose parent is already gone, then enforce the link.
delete from milestones where goal_id is not null and goal_id not in (select id from goals);
delete from savings_entries where goal_id is not null and goal_id not in (select id from savings_goals);
delete from debt_payments where debt_id is not null and debt_id not in (select id from debts);

alter table milestones drop constraint if exists milestones_goal_fk;
alter table milestones
  add constraint milestones_goal_fk foreign key (goal_id) references goals(id) on delete cascade;

alter table savings_entries drop constraint if exists savings_entries_goal_fk;
alter table savings_entries
  add constraint savings_entries_goal_fk foreign key (goal_id) references savings_goals(id) on delete cascade;

alter table debt_payments drop constraint if exists debt_payments_debt_fk;
alter table debt_payments
  add constraint debt_payments_debt_fk foreign key (debt_id) references debts(id) on delete cascade;

create unique index if not exists accounts_user_plaid on accounts(user_id, plaid_account_id) where plaid_account_id is not null;
create unique index if not exists events_user_external on calendar_events(user_id, external_id) where external_id is not null;
