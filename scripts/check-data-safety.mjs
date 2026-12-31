import pg from "pg";

const app = process.env.LIFEHQ_URL ?? "http://127.0.0.1:3010";
const pool = new pg.Pool({ connectionString: process.env.LIFEHQ_DATABASE_URL ?? "postgresql://lifehq:lifehq@127.0.0.1:5432/lifehq_prod" });

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const login = await fetch(`${app}/api/auth/password`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "owner@example.com", password: "owner-pass-123" }),
  signal: AbortSignal.timeout(15000),
});
const cookie = login.headers.getSetCookie?.().join("; ") ?? login.headers.get("set-cookie") ?? "";
if (!login.ok) fail(`login failed ${login.status}`);

const owner = "11111111-1111-1111-1111-111111111111";
await pool.query("delete from tasks where id like 'bulk-%'");
const values = [];
const slots = [];
for (let i = 0; i < 1100; i += 1) {
  slots.push(`($${i * 3 + 1}, $${i * 3 + 2}, $${i * 3 + 3})`);
  values.push(`bulk-${i}`, owner, `Bulk ${i}`);
}
await pool.query(`insert into tasks (id, user_id, title) values ${slots.join(",")}`, values);

const loaded = await fetch(`${app}/api/data`, { headers: { cookie }, signal: AbortSignal.timeout(20000) });
const data = await loaded.json();
if (!loaded.ok) fail(`load failed ${loaded.status}`);
if ((data.tasks ?? []).filter((task) => String(task.id).startsWith("bulk-")).length !== 1100) {
  fail(`expected 1100 bulk tasks, got ${(data.tasks ?? []).length}`);
} else {
  console.log("paged load returned 1100 tasks");
}

await pool.query("insert into tasks (id, user_id, title) values ('other-device', $1, 'From another device')", [owner]);
const patch = await fetch(`${app}/api/data`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", cookie },
  body: JSON.stringify({
    upserts: { tasks: [{ id: "local-edit", title: "Local edit", notes: "", date: null, start: null, end: null, priority_rank: null, done: false, hub_tag: null, repeat_rule: "none", due_date: null, completed_at: null, updated_at: new Date().toISOString() }] },
    deletes: {},
  }),
});
if (!patch.ok) fail(`patch failed ${patch.status}`);
const kept = await pool.query("select count(*)::int as n from tasks where id = 'other-device'");
if (kept.rows[0].n !== 1) fail("patch deleted a row written outside the client snapshot");
else console.log("change-only save kept the other device row");

await pool.query("insert into goals (id, user_id, title, horizon) values ('goal-fk', $1, 'Goal', 'year')", [owner]);
await pool.query("insert into milestones (id, user_id, goal_id, title) values ('mile-fk', $1, 'goal-fk', 'Step')", [owner]);
await pool.query("delete from goals where id = 'goal-fk'");
const child = await pool.query("select count(*)::int as n from milestones where id = 'mile-fk'");
if (child.rows[0].n !== 0) fail("goal delete left its milestone behind");
else console.log("goal delete cascaded to its milestone");

const columns = await pool.query(`
  select table_name, column_name, data_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'tasks'
`);
const title = columns.rows.find((row) => row.column_name === "title");
if (!title || title.data_type !== "text") fail("tasks.title is missing or not text");
else console.log("schema has tasks.title as text");

const put = await fetch(`${app}/api/data`, { method: "PUT", headers: { "Content-Type": "application/json", cookie }, body: "{}" });
if (put.status !== 405) fail(`snapshot PUT should be rejected, got ${put.status}`);
else console.log("snapshot PUT is rejected");

const client = await pool.connect();
try {
  await client.query("begin");
  await client.query("set local role authenticated");
  await client.query("select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true)");
  await client.query(`select set_config('request.jwt.claims', '{"email":"other@example.com","sub":"22222222-2222-2222-2222-222222222222"}', true)`);
  const visible = await client.query("select count(*)::int as n from tasks");
  if (visible.rows[0].n !== 0) fail("stranger could read owner tasks");
  else console.log("stranger cannot read owner tasks");
  await client.query("insert into tasks (id, user_id, title) values ('stranger-task', '22222222-2222-2222-2222-222222222222', 'Own task')");
  const own = await client.query("select count(*)::int as n from tasks where id = 'stranger-task'");
  if (own.rows[0].n !== 1) fail("stranger could not save their own task");
  else console.log("stranger can save their own task");
  let blocked = false;
  try {
    await client.query("insert into tasks (id, user_id, title) values ('stolen-task', '11111111-1111-1111-1111-111111111111', 'Nope')");
  } catch {
    blocked = true;
  }
  if (!blocked) fail("stranger insert into the owner account was allowed");
  else console.log("stranger cannot write the owner account");
  await client.query("rollback");
} finally {
  client.release();
}

const notes = await pool.query("select relrowsecurity from pg_class where relname = 'assistant_notes'");
if (!notes.rows[0]?.relrowsecurity) fail("assistant_notes is missing row level security");
else console.log("assistant_notes has row level security");
const secrets = await pool.query("select count(*)::int as n from pg_policies where tablename = 'connection_secrets'");
if (secrets.rows[0].n !== 0) fail("connection_secrets should have no client policies");
else console.log("connection secrets stay server-only");

await pool.end();
if (!process.exitCode) console.log("data safety checks passed");
