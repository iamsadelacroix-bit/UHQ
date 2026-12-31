-- Welcome email flag and first-run tour support. Apply after 009.

alter table lifehq_members add column if not exists welcomed_at timestamptz;

-- Existing accounts already use Life HQ. Do not send them a first-time welcome.
update lifehq_members
set welcomed_at = coalesce(welcomed_at, created_at, now())
where welcomed_at is null;
