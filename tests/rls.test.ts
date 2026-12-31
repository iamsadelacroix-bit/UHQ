import pg from "pg";
import { describe, expect, it } from "vitest";

const url = process.env.LIFEHQ_DATABASE_URL ?? "postgresql://lifehq:lifehq@127.0.0.1:5432/lifehq_qa";

async function asUser(userId: string, sql: string, values: unknown[] = []) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("begin");
    await client.query("set local role authenticated");
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: "authenticated" })]);
    const result = await client.query(sql, values);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

describe("row level security", () => {
  it("lets a member read only their own tasks", async () => {
    const admin = new pg.Client({ connectionString: url });
    await admin.connect();
    let members = await admin.query("select user_id from lifehq_members where status = 'active' order by created_at");
    if (members.rows.length < 2) {
      const extra = "00000000-0000-4000-8000-000000000002";
      await admin.query("insert into auth.users (id, email) values ($1, $2) on conflict (id) do nothing", [extra, "rls-member@example.com"]);
      await admin.query("insert into lifehq_members (user_id, email, role, status) values ($1, $2, 'member', 'active') on conflict (user_id) do nothing", [extra, "rls-member@example.com"]);
      members = await admin.query("select user_id from lifehq_members where status = 'active' order by created_at");
    }
    await admin.end();
    expect(members.rows.length).toBeGreaterThanOrEqual(2);

    const first = members.rows[0].user_id as string;
    const second = members.rows[1].user_id as string;
    const marker = `rls-${Date.now()}`;
    const writer = new pg.Client({ connectionString: url });
    await writer.connect();
    await writer.query("insert into tasks (id, user_id, title) values ($1, $2, $3)", [marker, first, "Private task"]);
    await writer.end();

    const own = await asUser(first, "select id from tasks where id = $1", [marker]);
    const other = await asUser(second, "select id from tasks where id = $1", [marker]);
    expect(own.rows).toHaveLength(1);
    expect(other.rows).toHaveLength(0);

    await expect(asUser(second, "update tasks set title = 'stolen' where id = $1", [marker])).resolves.toBeTruthy();
    const check = new pg.Client({ connectionString: url });
    await check.connect();
    const row = await check.query("select title from tasks where id = $1", [marker]);
    await check.query("delete from tasks where id = $1", [marker]);
    await check.end();
    expect(row.rows[0]?.title).toBe("Private task");
  });

  it("does not let the admin read a stranger membership row", async () => {
    const admin = new pg.Client({ connectionString: url });
    await admin.connect();
    const owner = await admin.query("select user_id from lifehq_members where role = 'admin' and status = 'active' limit 1");
    const stranger = "00000000-0000-4000-8000-000000000099";
    await admin.query("insert into auth.users (id, email) values ($1, $2) on conflict (id) do nothing", [stranger, "rls-stranger@example.com"]);
    await admin.query("insert into lifehq_members (user_id, email, role, status, family_id) values ($1, $2, 'member', 'active', null) on conflict (user_id) do update set family_id = null", [stranger, "rls-stranger@example.com"]);
    await admin.end();
    expect(owner.rows[0]?.user_id).toBeTruthy();
    const seen = await asUser(owner.rows[0].user_id as string, "select email from lifehq_members where user_id = $1", [stranger]);
    expect(seen.rows).toHaveLength(0);
  });

  it("keeps row level security on every public table", async () => {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    const tables = await client.query(`
      select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity = false
      order by c.relname
    `);
    await client.end();
    expect(tables.rows.map((row) => row.relname)).toEqual([]);
  });
});
