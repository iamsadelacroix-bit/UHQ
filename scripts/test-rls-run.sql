-- Prove row-level security: only the configured owner can read or write.
grant usage on schema public to authenticated;
grant usage on schema auth to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function is_lifehq_owner() to authenticated;
grant execute on function auth.uid() to authenticated;
grant execute on function auth.jwt() to authenticated;

insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222')
on conflict do nothing;

insert into app_owner (id, email, user_id)
values (1, 'owner@example.com', '11111111-1111-1111-1111-111111111111')
on conflict (id) do update set email = excluded.email, user_id = excluded.user_id;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select set_config('request.jwt.claims', '{"email":"owner@example.com","sub":"11111111-1111-1111-1111-111111111111"}', false);

insert into tasks (id, user_id, title) values ('t1', '11111111-1111-1111-1111-111111111111', 'Owner task');
select 'owner_can_read' as check, count(*) as n from tasks;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select set_config('request.jwt.claims', '{"email":"other@example.com","sub":"22222222-2222-2222-2222-222222222222"}', false);

select 'stranger_can_read' as check, count(*) as n from tasks;

do $$
begin
  insert into tasks (id, user_id, title) values ('t2', '22222222-2222-2222-2222-222222222222', 'Stranger task');
  raise exception 'stranger insert should have failed';
exception
  when insufficient_privilege then
    raise notice 'stranger_insert_blocked';
  when others then
    if sqlerrm like '%row-level security%' or sqlerrm like '%policy%' then
      raise notice 'stranger_insert_blocked';
    else
      raise;
    end if;
end $$;

reset role;
select 'secrets_have_rls' as check, relrowsecurity from pg_class where relname = 'connection_secrets';
select 'secret_policies' as check, count(*) from pg_policies where tablename = 'connection_secrets';
