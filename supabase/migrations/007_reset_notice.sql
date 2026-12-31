-- Tell a member when an admin-issued reset code was used on their account.
alter table lifehq_members add column if not exists password_reset_at timestamptz;
alter table lifehq_members add column if not exists password_reset_seen_at timestamptz;
