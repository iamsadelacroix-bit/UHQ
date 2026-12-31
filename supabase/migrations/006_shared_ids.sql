-- Record ids are unique inside one account, not across the whole project.
-- Apply after 005_family.sql.

do $$
declare
  r record;
begin
  for r in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where contype = 'f'
      and confrelid in (
        'public.goals'::regclass,
        'public.savings_goals'::regclass,
        'public.debts'::regclass,
        'public.routines'::regclass,
        'public.routine_items'::regclass,
        'public.vision_boards'::regclass
      )
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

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
    execute format('alter table %I drop constraint if exists %I', t, t || '_pkey');
    execute format('alter table %I add primary key (user_id, id)', t);
  end loop;
end $$;

alter table milestones
  add constraint milestones_goal_fk foreign key (user_id, goal_id) references goals(user_id, id) on delete cascade;
alter table savings_entries
  add constraint savings_entries_goal_fk foreign key (user_id, goal_id) references savings_goals(user_id, id) on delete cascade;
alter table debt_payments
  add constraint debt_payments_debt_fk foreign key (user_id, debt_id) references debts(user_id, id) on delete cascade;
alter table routine_items
  add constraint routine_items_routine_fk foreign key (user_id, routine_id) references routines(user_id, id) on delete cascade;
alter table routine_checks
  add constraint routine_checks_routine_fk foreign key (user_id, routine_id) references routines(user_id, id) on delete cascade;
alter table routine_checks
  add constraint routine_checks_item_fk foreign key (user_id, item_id) references routine_items(user_id, id) on delete cascade;
alter table vision_items
  add constraint vision_items_board_fk foreign key (user_id, board_id) references vision_boards(user_id, id) on delete cascade;
