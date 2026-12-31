import { createServer } from "node:http";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import pg from "pg";

pg.types.setTypeParser(1700, (value) => (value == null ? null : Number(value)));

const PORT = Number(process.env.LIFEHQ_SUPABASE_PORT ?? 54321);
const DB = process.env.LIFEHQ_DB ?? "lifehq_prod";
const SERVICE = process.env.LIFEHQ_SERVICE_KEY ?? "lifehq-service-key";
const FILES = process.env.LIFEHQ_STORAGE_DIR ?? "/tmp/lifehq-storage";
const ROOT = new URL("..", import.meta.url).pathname;

const admin = new pg.Pool({ connectionString: process.env.LIFEHQ_ADMIN_URL ?? "postgresql://lifehq:lifehq@127.0.0.1:5432/postgres" });
const pool = new pg.Pool({ connectionString: process.env.LIFEHQ_DATABASE_URL ?? `postgresql://lifehq:lifehq@127.0.0.1:5432/${DB}` });

const sessions = new Map();
const refresh = new Map();
const otps = new Map();
const recoveries = new Map();
const recoveryByEmail = new Map();
const confirmations = new Map();
const confirmationByEmail = new Map();

function pkceMatches(verifier, challenge, method) {
  if (!verifier || !challenge) return false;
  if (method === "plain") return verifier === challenge;
  return createHash("sha256").update(verifier).digest("base64url") === challenge;
}

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  return prev.length === next.length && timingSafeEqual(prev, next);
}

function b64(value) {
  return Buffer.from(value).toString("base64url");
}

function issue(user) {
  const access = `${b64(JSON.stringify({ alg: "none", typ: "JWT" }))}.${b64(JSON.stringify({ sub: user.id, email: user.email, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }))}.sig`;
  const refreshToken = randomBytes(24).toString("hex");
  sessions.set(access, user);
  refresh.set(refreshToken, user);
  return {
    access_token: access,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: refreshToken,
    user: publicUser(user),
  };
}

function publicUser(user) {
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: user.email_confirmed_at ?? null,
    confirmed_at: user.email_confirmed_at ?? null,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: user.user_metadata ?? {},
    identities: [{
      id: user.id,
      user_id: user.id,
      identity_id: user.id,
      provider: "email",
      identity_data: { email: user.email, sub: user.id, email_verified: Boolean(user.email_confirmed_at) },
    }],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

async function loadUser(where, value) {
  const found = await pool.query(`select id, email, password_hash, email_confirmed_at, user_metadata from auth.users where ${where}`, [value]);
  return found.rows[0] ?? null;
}

async function bootstrap() {
  await admin.query(`select pg_terminate_backend(pid) from pg_stat_activity where datname = $1 and pid <> pg_backend_pid()`, [DB]);
  await admin.query(`drop database if exists ${DB}`);
  await admin.query(`create database ${DB}`);
  const sql = `
    create schema if not exists auth;
    create schema if not exists storage;
    create table auth.users (
      id uuid primary key,
      email text unique,
      password_hash text,
      email_confirmed_at timestamptz,
      user_metadata jsonb default '{}'::jsonb,
      created_at timestamptz default now()
    );
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    create or replace function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
    $$;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
      select string_to_array(name, '/');
    $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    do $$ begin create role anon; exception when duplicate_object then null; end $$;
    grant usage on schema public, auth, storage to authenticated, anon;
  `;
  await pool.query(sql);
  for (const file of ["001_init.sql", "003_safety.sql", "004_life.sql", "005_family.sql", "006_shared_ids.sql", "007_reset_notice.sql", "008_consent.sql", "009_public.sql", "010_welcome.sql"]) {
    await pool.query(readFileSync(join(ROOT, "supabase/migrations", file), "utf8"));
  }
  await pool.query("alter role current_user bypassrls");
  await pool.query(`
    grant select, insert, update, delete on all tables in schema public to authenticated;
    grant execute on function is_lifehq_owner() to authenticated;
    grant execute on function is_lifehq_member() to authenticated;
    grant execute on function is_lifehq_admin() to authenticated;
    grant execute on function lifehq_my_family_id() to authenticated;
    grant execute on function auth.uid() to authenticated;
    grant execute on function auth.jwt() to authenticated;
  `);
  mkdirSync(FILES, { recursive: true });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function send(res, status, body, headers = {}) {
  const payload = body == null ? "" : typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", ...headers });
  res.end(payload);
}

function bearer(req) {
  const header = req.headers.authorization ?? "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
}

function roleOf(req) {
  const token = bearer(req) || req.headers.apikey;
  if (token === SERVICE) return { role: "service", user: null };
  const user = sessions.get(bearer(req));
  if (user) return { role: "authenticated", user };
  return { role: "anon", user: null };
}

async function conflictColumns(table, url) {
  const raw = url.searchParams.get("on_conflict");
  if (raw) return raw.split(",").map((item) => item.trim()).filter(Boolean);
  const result = await pool.query(`
    select a.attname
    from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
    where i.indrelid = $1::regclass and i.indisprimary
    order by array_position(i.indkey, a.attnum)
  `, [table]);
  return result.rows.map((row) => row.attname);
}

function quote(name) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(name)) throw new Error("bad identifier");
  return `"${name}"`;
}

function parseFilters(url) {
  const clauses = [];
  const values = [];
  for (const [key, raw] of url.searchParams.entries()) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(key)) continue;
    const match = raw.match(/^(eq|neq|in|is)\.(.*)$/);
    if (!match) continue;
    if (match[1] === "eq") {
      values.push(match[2]);
      clauses.push(`${quote(key)} = $${values.length}`);
    } else if (match[1] === "neq") {
      values.push(match[2]);
      clauses.push(`${quote(key)} <> $${values.length}`);
    } else if (match[1] === "is" && match[2] === "null") {
      clauses.push(`${quote(key)} is null`);
    } else if (match[1] === "in") {
      const items = match[2].replace(/^\(|\)$/g, "").split(",").map((item) => item.replace(/^"|"$/g, "")).filter(Boolean);
      const slots = items.map((item) => {
        values.push(item);
        return `$${values.length}`;
      });
      clauses.push(`${quote(key)} in (${slots.join(",") || "null"})`);
    }
  }
  return { clauses, values };
}

async function withRole(auth, fn) {
  const client = await pool.connect();
  try {
    if (auth.role === "authenticated" && auth.user) {
      await client.query("begin");
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [auth.user.id]);
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: auth.user.id, email: auth.user.email, role: "authenticated" })]);
      const result = await fn(client);
      await client.query("commit");
      return result;
    }
    return await fn(client);
  } catch (error) {
    try { await client.query("rollback"); } catch { /* no transaction */ }
    throw error;
  } finally {
    client.release();
  }
}

async function handleRest(req, res, url) {
  const auth = roleOf(req);
  if (auth.role === "anon") return send(res, 401, { message: "JWT required" });
  const table = url.pathname.split("/")[3];
  if (!table) return send(res, 404, { message: "missing table" });
  const { clauses, values } = parseFilters(url);
  const where = clauses.length ? ` where ${clauses.join(" and ")}` : "";
  const accept = String(req.headers.accept ?? "");
  const range = String(req.headers.range ?? "");
  const prefer = String(req.headers.prefer ?? "");

  if (req.method === "GET") {
    const rows = await withRole(auth, async (client) => {
      let sql = `select * from ${quote(table)}${where}`;
      const order = url.searchParams.get("order");
      if (order) {
        const [column, direction] = order.split(".");
        if (column) sql += ` order by ${quote(column)} ${direction === "desc" ? "desc" : "asc"}`;
      }
      const limitParam = url.searchParams.get("limit");
      const offsetParam = url.searchParams.get("offset");
      if (range) {
        const [from, to] = range.split("-").map(Number);
        sql += ` limit ${Math.max(0, to - from + 1)} offset ${Math.max(0, from)}`;
      } else if (limitParam || offsetParam) {
        const limit = Math.min(1000, Math.max(0, Number(limitParam ?? 1000) || 0));
        const offset = Math.max(0, Number(offsetParam ?? 0) || 0);
        sql += ` limit ${limit} offset ${offset}`;
      } else {
        sql += " limit 1000";
      }
      const result = await client.query(sql, values);
      return result.rows;
    });
    if (accept.includes("object")) {
      if (rows.length !== 1) return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
      return send(res, 200, rows[0]);
    }
    return send(res, 200, rows, range ? { "content-range": `${range}/${rows.length}` } : {});
  }

  const raw = await readBody(req);
  const body = raw.length ? JSON.parse(raw.toString("utf8")) : null;

  if (req.method === "POST") {
    const rows = Array.isArray(body) ? body : [body];
    await withRole(auth, async (client) => {
      for (const row of rows) {
        const keys = Object.keys(row);
        const cols = keys.map(quote).join(",");
        const slots = keys.map((_, index) => `$${index + 1}`).join(",");
        const vals = keys.map((key) => row[key] !== null && typeof row[key] === "object" ? JSON.stringify(row[key]) : row[key]);
        if (prefer.includes("merge-duplicates")) {
          const conflict = await conflictColumns(table, url);
          const updates = keys.filter((key) => !conflict.includes(key)).map((key) => `${quote(key)} = excluded.${quote(key)}`).join(",");
          const target = conflict.map(quote).join(",");
          await client.query(`insert into ${quote(table)} (${cols}) values (${slots}) on conflict (${target}) do update set ${updates}`, vals);
        } else {
          await client.query(`insert into ${quote(table)} (${cols}) values (${slots})`, vals);
        }
      }
    });
    return send(res, 201, prefer.includes("return=representation") ? rows : null);
  }

  if (req.method === "PATCH") {
    const keys = Object.keys(body ?? {});
    const rows = await withRole(auth, async (client) => {
      const sets = keys.map((key, index) => `${quote(key)} = $${index + 1}`);
      const vals = keys.map((key) => body[key] !== null && typeof body[key] === "object" ? JSON.stringify(body[key]) : body[key]);
      const shifted = clauses.map((clause) => clause.replace(/\$(\d+)/g, (_, n) => `$${Number(n) + keys.length}`));
      const filter = shifted.length ? ` where ${shifted.join(" and ")}` : "";
      const result = await client.query(`update ${quote(table)} set ${sets.join(",")}${filter} returning *`, [...vals, ...values]);
      return result.rows;
    });
    if (prefer.includes("return=representation")) {
      if (accept.includes("object")) {
        if (rows.length !== 1) return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
        return send(res, 200, rows[0]);
      }
      return send(res, 200, rows);
    }
    return send(res, 204, null);
  }

  if (req.method === "DELETE") {
    await withRole(auth, async (client) => {
      await client.query(`delete from ${quote(table)}${where}`, values);
    });
    return send(res, 204, null);
  }

  send(res, 405, { message: "method" });
}

async function handleAuth(req, res, url) {
  const raw = await readBody(req);
  const body = raw.length ? JSON.parse(raw.toString("utf8")) : {};
  if (url.pathname === "/auth/v1/signup" && req.method === "POST") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!email.includes("@") || password.length < 8) return send(res, 400, { error: "invalid", error_description: "Email and password are required" });
    const existing = await loadUser("lower(email) = lower($1)", email);
    if (existing) return send(res, 422, { error: "user_already_exists", msg: "User already registered" });
    const id = crypto.randomUUID();
    const metadata = body.data && typeof body.data === "object" ? body.data : {};
    await pool.query(
      "insert into auth.users (id, email, password_hash, email_confirmed_at, user_metadata) values ($1, $2, $3, null, $4::jsonb)",
      [id, email, hashPassword(password), JSON.stringify(metadata)],
    );
    const user = { id, email, user_metadata: metadata, email_confirmed_at: null };
    if (body.code_challenge) {
      const code = randomBytes(16).toString("hex");
      const row = {
        code,
        email,
        user,
        challenge: String(body.code_challenge),
        method: String(body.code_challenge_method ?? "s256"),
        redirectTo: url.searchParams.get("redirect_to") ?? "",
        expires: Date.now() + 60 * 60 * 1000,
      };
      confirmations.set(code, row);
      confirmationByEmail.set(email, row);
    }
    return send(res, 200, { user: publicUser(user), session: null });
  }
  if (url.pathname === "/auth/v1/resend" && req.method === "POST") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const type = String(body.type ?? "signup");
    const found = email ? await loadUser("lower(email) = lower($1)", email) : null;
    const challenge = String(body.code_challenge ?? url.searchParams.get("code_challenge") ?? "");
    if (type === "signup" && found && !found.email_confirmed_at && challenge) {
      const code = randomBytes(16).toString("hex");
      const row = {
        code,
        email,
        user: found,
        challenge,
        method: String(body.code_challenge_method ?? url.searchParams.get("code_challenge_method") ?? "s256"),
        redirectTo: url.searchParams.get("redirect_to") ?? "",
        expires: Date.now() + 60 * 60 * 1000,
      };
      const previous = confirmationByEmail.get(email);
      if (previous) confirmations.delete(previous.code);
      confirmations.set(code, row);
      confirmationByEmail.set(email, row);
    }
    return send(res, 200, {});
  }
  if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
    const user = await loadUser("lower(email) = lower($1)", body.email ?? "");
    if (!user || !checkPassword(body.password ?? "", user.password_hash)) return send(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials" });
    if (!user.email_confirmed_at) return send(res, 400, { error: "email_not_confirmed", error_description: "Email not confirmed" });
    return send(res, 200, issue(user));
  }
  if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "refresh_token") {
    const user = refresh.get(body.refresh_token);
    if (!user) return send(res, 400, { error: "invalid_grant" });
    return send(res, 200, issue(user));
  }
  if (url.pathname === "/auth/v1/user" && req.method === "GET") {
    const user = sessions.get(bearer(req));
    if (!user) return send(res, 401, { message: "invalid claim" });
    return send(res, 200, publicUser(user));
  }
  if (url.pathname === "/auth/v1/user" && (req.method === "PUT" || req.method === "PATCH")) {
    const user = sessions.get(bearer(req));
    if (!user) return send(res, 401, { message: "invalid claim" });
    if (typeof body.password === "string" && body.password) {
      await pool.query("update auth.users set password_hash = $1 where id = $2", [hashPassword(body.password), user.id]);
    }
    const found = await loadUser("id = $1", user.id);
    if (!found) return send(res, 404, { message: "missing" });
    return send(res, 200, publicUser(found));
  }
  if (url.pathname === "/auth/v1/recover" && req.method === "POST") {
    const email = String(body.email ?? "").toLowerCase();
    const found = await loadUser("lower(email) = lower($1)", email);
    if (found && body.code_challenge) {
      const code = randomBytes(16).toString("hex");
      const row = {
        code,
        email,
        user: found,
        challenge: String(body.code_challenge),
        method: String(body.code_challenge_method ?? "s256"),
        redirectTo: url.searchParams.get("redirect_to") ?? "",
        expires: Date.now() + 60 * 60 * 1000,
      };
      recoveries.set(code, row);
      recoveryByEmail.set(email, row);
    }
    return send(res, 200, {});
  }
  if (url.pathname === "/auth/v1/verify" && req.method === "GET") {
    const code = String(url.searchParams.get("token") ?? url.searchParams.get("code") ?? "");
    const row = recoveries.get(code) || confirmations.get(code);
    const redirectTo = url.searchParams.get("redirect_to") || row?.redirectTo || "";
    if (!row || row.expires < Date.now() || !redirectTo) {
      res.writeHead(302, { location: redirectTo || "/" });
      res.end();
      return;
    }
    const next = new URL(redirectTo);
    next.searchParams.set("code", code);
    res.writeHead(302, { location: next.toString() });
    res.end();
    return;
  }
  if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "pkce") {
    const code = String(body.auth_code ?? "");
    const recovery = recoveries.get(code);
    const confirmation = confirmations.get(code);
    const row = recovery || confirmation;
    if (!row || row.expires < Date.now() || !pkceMatches(String(body.code_verifier ?? ""), row.challenge, row.method)) {
      return send(res, 400, { error: "invalid_grant", error_description: "Invalid code" });
    }
    if (recovery) {
      recoveries.delete(code);
      recoveryByEmail.delete(row.email);
    }
    if (confirmation) {
      confirmations.delete(code);
      confirmationByEmail.delete(row.email);
      await pool.query("update auth.users set email_confirmed_at = now() where id = $1", [row.user.id]);
      row.user = await loadUser("id = $1", row.user.id);
    }
    return send(res, 200, issue(row.user));
  }
  if (url.pathname === "/auth/v1/logout") {
    sessions.delete(bearer(req));
    return send(res, 204, null);
  }
  if (url.pathname === "/auth/v1/otp" && req.method === "POST") {
    const code = process.env.LIFEHQ_TEST_OTP ?? String(Math.floor(100000 + Math.random() * 900000));
    const ttl = Number(process.env.LIFEHQ_OTP_TTL_MS ?? 10 * 60 * 1000);
    otps.set(String(body.email ?? "").toLowerCase(), { code, expires: Date.now() + ttl });
    return send(res, 200, {});
  }
  if (url.pathname === "/auth/v1/verify" && req.method === "POST") {
    const email = String(body.email ?? "").toLowerCase();
    const row = otps.get(email);
    if (!row || row.expires < Date.now() || row.code !== String(body.token ?? "")) return send(res, 403, { error: "invalid" });
    const found = await loadUser("lower(email) = lower($1)", email);
    if (!found || !found.email_confirmed_at) return send(res, 403, { error: "invalid" });
    otps.delete(email);
    return send(res, 200, issue(found));
  }
  if (url.pathname === "/test/recovery" && req.method === "POST" && bearer(req) === SERVICE) {
    const email = String(body.email ?? "").toLowerCase();
    const row = recoveryByEmail.get(email);
    if (!row) return send(res, 200, { link: null });
    if (body.expire) row.expires = Date.now() - 1;
    const redirectTo = row.redirectTo || "";
    const link = redirectTo ? `${redirectTo}${redirectTo.includes("?") ? "&" : "?"}code=${row.code}` : null;
    return send(res, 200, { link, code: row.code });
  }
  if (url.pathname === "/test/confirm" && req.method === "POST" && bearer(req) === SERVICE) {
    const email = String(body.email ?? "").toLowerCase();
    const row = confirmationByEmail.get(email);
    if (!row) return send(res, 200, { link: null });
    if (body.expire) row.expires = Date.now() - 1;
    const redirectTo = row.redirectTo || "";
    const link = redirectTo ? `${redirectTo}${redirectTo.includes("?") ? "&" : "?"}code=${row.code}` : null;
    return send(res, 200, { link, code: row.code });
  }
  if (url.pathname === "/test/otp" && req.method === "POST" && bearer(req) === SERVICE) {
    const email = String(body.email ?? "").toLowerCase();
    const row = otps.get(email);
    if (body.expire && row) row.expires = Date.now() - 1;
    return send(res, 200, { code: row?.code ?? null });
  }
  if (url.pathname === "/auth/v1/admin/users" && bearer(req) === SERVICE) {
    if (req.method === "GET") {
      const users = await pool.query("select id, email, email_confirmed_at, user_metadata from auth.users order by created_at");
      return send(res, 200, { users: users.rows.map((user) => publicUser(user)) });
    }
    if (req.method === "POST") {
      const id = crypto.randomUUID();
      const confirmed = body.email_confirm ? new Date().toISOString() : null;
      await pool.query("insert into auth.users (id, email, password_hash, email_confirmed_at) values ($1, $2, $3, $4)", [id, body.email, hashPassword(body.password ?? randomBytes(12).toString("hex")), confirmed]);
      return send(res, 200, publicUser({ id, email: body.email, email_confirmed_at: confirmed }));
    }
  }
  if (url.pathname.startsWith("/auth/v1/admin/users/") && bearer(req) === SERVICE) {
    const id = url.pathname.split("/").pop();
    if (req.method === "GET") {
      const found = await loadUser("id = $1", id);
      if (!found) return send(res, 404, { message: "missing" });
      return send(res, 200, publicUser(found));
    }
    if (req.method === "PUT" || req.method === "PATCH") {
      if (body.password) await pool.query("update auth.users set password_hash = $1 where id = $2", [hashPassword(body.password), id]);
      const found = await loadUser("id = $1", id);
      if (!found) return send(res, 404, { message: "missing" });
      return send(res, 200, publicUser(found));
    }
    if (req.method === "DELETE") {
      await pool.query("delete from auth.users where id = $1", [id]);
      return send(res, 200, {});
    }
  }
  send(res, 404, { message: "auth route missing" });
}

async function handleStorageList(req, res, url) {
  const auth = roleOf(req);
  if (auth.role === "anon") return send(res, 401, { message: "unauthorized" });
  const bucket = url.pathname.split("/").pop();
  const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
  const prefix = String(body.prefix ?? "");
  if (auth.role !== "service" && prefix && !prefix.startsWith(auth.user?.id ?? "missing")) {
    return send(res, 403, { message: "forbidden" });
  }
  const folder = join(FILES, bucket ?? "", prefix);
  if (!existsSync(folder)) return send(res, 200, []);
  const names = readdirSync(folder).filter((name) => {
    const objectPath = prefix ? `${prefix.replace(/\/$/, "")}/${name}` : name;
    return auth.role === "service" || objectPath.startsWith(`${auth.user?.id}/`);
  });
  return send(res, 200, names.map((name) => ({ name })));
}

async function handleStorage(req, res, url) {
  const auth = roleOf(req);
  if (auth.role === "anon") return send(res, 401, { message: "unauthorized" });
  const parts = url.pathname.replace("/storage/v1/object/", "").split("/");
  if (parts[0] === "authenticated") parts.shift();
  const bucket = parts.shift();
  const objectPath = parts.join("/");
  if (auth.role !== "service" && !objectPath.startsWith(`${auth.user?.id}/`)) {
    return send(res, 403, { message: "forbidden" });
  }
  const file = join(FILES, bucket, objectPath);
  if (req.method === "POST") {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, await readBody(req));
    return send(res, 200, { Key: `${bucket}/${objectPath}` });
  }
  if (req.method === "GET") {
    if (!existsSync(file)) return send(res, 404, { message: "not found" });
    return send(res, 200, readFileSync(file), { "content-type": "application/octet-stream" });
  }
  if (req.method === "DELETE") {
    const parsed = JSON.parse((await readBody(req)).toString("utf8") || "{}");
    const prefixes = Array.isArray(parsed) ? parsed : (parsed.prefixes ?? []);
    for (const prefix of prefixes) {
      if (auth.role !== "service" && !String(prefix).startsWith(`${auth.user?.id}/`)) {
        return send(res, 403, { message: "forbidden" });
      }
      const target = join(FILES, bucket, prefix);
      if (existsSync(target)) unlinkSync(target);
    }
    return send(res, 200, []);
  }
  send(res, 405, { message: "storage" });
}

await bootstrap();

const ownerEmail = process.env.OWNER_EMAIL ?? "owner@example.com";
const ownerPassword = process.env.OWNER_PASSWORD ?? "owner-pass-123";
const strangerEmail = process.env.STRANGER_EMAIL ?? "other@example.com";
const strangerPassword = process.env.STRANGER_PASSWORD ?? "other-pass-123";
const ownerId = "11111111-1111-1111-1111-111111111111";
const strangerId = "22222222-2222-2222-2222-222222222222";
await pool.query("insert into auth.users (id, email, password_hash, email_confirmed_at) values ($1,$2,$3,now()), ($4,$5,$6,now())", [
  ownerId, ownerEmail, hashPassword(ownerPassword),
  strangerId, strangerEmail, hashPassword(strangerPassword),
]);
await pool.query("insert into app_owner (id, email, user_id) values (1, $1, $2) on conflict (id) do update set email = excluded.email, user_id = excluded.user_id", [ownerEmail, ownerId]);
await pool.query("insert into lifehq_members (user_id, email, role, status) values ($1, $2, 'admin', 'active') on conflict (user_id) do update set role = 'admin', status = 'active'", [ownerId, ownerEmail]);
await pool.query("insert into lifehq_members (user_id, email, role, status, family_id) values ($1, $2, 'member', 'active', null) on conflict (user_id) do nothing", [strangerId, strangerEmail]);
const family = await pool.query("insert into lifehq_families (created_by) values ($1) returning id", [ownerId]);
await pool.query("update lifehq_members set family_id = $1 where user_id = $2", [family.rows[0].id, ownerId]);
await pool.query("insert into storage.buckets (id, name, public) values ('documents', 'documents', false) on conflict do nothing");

createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") return send(res, 204, null);
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
    if (url.pathname === "/health") return send(res, 200, { ok: true });
    if (url.pathname.startsWith("/auth/v1/") || url.pathname === "/test/otp" || url.pathname === "/test/recovery" || url.pathname === "/test/confirm") return await handleAuth(req, res, url);
    if (url.pathname.startsWith("/rest/v1/")) return await handleRest(req, res, url);
    if (url.pathname.startsWith("/storage/v1/object/list/")) return await handleStorageList(req, res, url);
    if (url.pathname.startsWith("/storage/v1/object/")) return await handleStorage(req, res, url);
    send(res, 404, { message: "not found" });
  } catch (error) {
    send(res, 500, { message: error instanceof Error ? error.message : "error" });
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`local supabase listening on ${PORT}`);
});
