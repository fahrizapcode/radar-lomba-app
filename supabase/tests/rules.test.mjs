// Runs the Supabase migrations in an in-memory Postgres (PGlite) with small
// stand-ins for Supabase's auth and storage schemas, then checks every rule
// as different signed-in users. No Supabase project or Docker needed.
// Run: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../migrations", import.meta.url));
const db = new PGlite();

await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);
try { await db.exec("create publication supabase_realtime"); } catch (e) { console.log("(no publication:", e.message, ")"); }

for (const f of readdirSync(dir).sort()) {
  try { await db.exec(readFileSync(`${dir}/${f}`, "utf8")); } catch (e) { console.log("MIGRATION ERROR", f, e.message); process.exit(1); }
  console.log("applied", f);
}

let pass = 0, fail = 0;
const ok = (cond, label) => { if (cond) pass++; else { fail++; console.log("FAIL:", label); } };

async function as(uid, sql, params = []) {
  await db.exec(uid ? `set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);` : "reset role; select set_config('request.jwt.claim.sub', '', false);");
  try {
    const r = await db.query(sql, params);
    return { rows: r.rows, affected: r.affectedRows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec("reset role;");
  }
}
const root = (sql, p) => as(null, sql, p);

const meta = (name, hours, extra = {}) => JSON.stringify({ full_name: name, avatar_id: 2, major: "Informatics", campus: "UIN", entry_year: 2023, skills: ["Design", "Writing"], bio: "hi", commitment_hours_per_week: hours, commitment_goal: "finalist", data_consent: true, whatsapp: "081234567890", instagram: name.toLowerCase(), ...extra });
const users = {};
for (const [k, h] of [["A", 20], ["B", 20], ["C", 3], ["D", 20], ["F", 20]]) {
  const r = await root("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [`${k}@x.id`, meta(k, h)]);
  users[k] = r.rows[0].id;
}
const E = (await root("insert into auth.users (email) values ('admin@x.id') returning id")).rows[0].id;
ok((await root("select count(*)::int n from profiles")).rows[0].n === 5, "trigger creates 5 profiles, admin without metadata gets none");
await root("insert into profiles (id, full_name, role) values ($1, 'Admin', 'admin')", [E]);
const { A, B, C, D, F } = users;

ok((await root("select count(*)::int n from competitions")).rows[0].n === 29, "29 competitions seeded");
await root("insert into competitions (id, name, category, link, registration_deadline, min_team_size, max_team_size) values ('c-test', 'Test Comp', 'Tech', 'https://x.id', now() + interval '30 days', 1, 3), ('c-two', 'Second Comp', 'Tech', 'https://x.id', now() + interval '30 days', 1, 4)");

// Create a team
let r = await as(A, "select create_team('c-test', 'Ombak', 1, array['Software dev'], array['Design'], 5, 'finalist', 'desc', '', array['Why?']) id");
ok(!r.error, "A creates team " + r.error);
const T = r.rows?.[0]?.id;
r = await as(A, "select create_team('c-test', 'Ombak 2', 1, '{}', '{}', 5, 'finalist')");
ok(/already in Ombak/.test(r.error ?? ""), "one team per competition on create: " + r.error);

// Direct writes are blocked
r = await as(B, "insert into team_members (team_id, profile_id, competition_id) values ($1, $2, 'c-test')", [T, B]);
ok(/row-level security/.test(r.error ?? ""), "direct member insert blocked: " + r.error);
r = await as(B, "insert into requests (team_id, from_id, to_id, type) values ($1, $2, $3, 'join')", [T, B, A]);
ok(/row-level security/.test(r.error ?? ""), "direct request insert blocked");
r = await as(B, "update teams set title = 'hacked' where id = $1", [T]);
ok(r.affected === 0, "non-owner cannot edit team");

// Contacts hidden before joining
r = await as(B, "select * from profile_contacts where profile_id = $1", [A]);
ok(r.rows.length === 0, "B cannot see A's contacts before joining");
r = await as(B, "select * from profile_contacts where profile_id = $1", [B]);
ok(r.rows.length === 1, "B sees own contacts");

// Invite B
r = await as(A, "select send_invite($1, $2, array['Design'], 'hi') id", [T, B]);
ok(!r.error, "invite B " + r.error);
const inv = r.rows?.[0]?.id;
r = await as(A, "select send_invite($1, $2, array['Design'], 'hi')", [T, B]);
ok(/already sent/.test(r.error ?? ""), "duplicate invite blocked");
r = await as(C, "select * from requests");
ok(r.rows.length === 0, "C cannot read others' requests");
r = await as(B, "select respond_request($1, true, '{}') res", [inv]);
ok(/Answer the team/.test(r.error ?? ""), "must answer questions: " + r.error);
r = await as(A, "select respond_request($1, true, array['x']) res", [inv]);
ok(/not found/.test(r.error ?? ""), "sender cannot answer own invite");
r = await as(B, "select respond_request($1, true, array['Because']) res", [inv]);
ok(r.rows?.[0]?.res?.ok === true, "B accepts " + JSON.stringify(r));
r = await as(B, "select * from profile_contacts where profile_id = $1", [A]);
ok(r.rows.length === 1, "B sees A's contacts as teammate");
r = await as(A, "select * from notices where to_id = $1 and kind = 'accepted'", [A]);
ok(r.rows.length === 1, "A notified of acceptance");

// Hours across teams
r = await as(C, "select send_join($1, array['Design'], '', array['x'])", [T]);
ok(/h\/week free/.test(r.error ?? ""), "C lacks hours: " + r.error);
r = await as(D, "select send_join($1, array['Design'], '', '{}')", [T]);
ok(/Answer the team/.test(r.error ?? ""), "join needs answers");
r = await as(D, "select send_join($1, array['Design'], '', array['ok']) id", [T]);
ok(!r.error, "D sends join " + r.error);
const join = r.rows?.[0]?.id;
// D also has a pending request in another competition's team and the same competition's other team
r = await as(F, "select create_team('c-two', 'Karang', 2, '{}', array['Design'], 18, 'win') id");
const T2 = r.rows?.[0]?.id;
r = await as(A, "select respond_request($1, true, '{}') res", [join]);
ok(r.rows?.[0]?.res?.ok === true, "A accepts D " + JSON.stringify(r));
r = await root("select status from teams where id = $1", [T]);
ok(r.rows[0].status === "full", "team full at max size (3)");
r = await root("select count(*)::int n from notices where kind = 'full'");
ok(r.rows[0].n === 3, "all members told team is full");
r = await as(F, "select send_invite($1, $2, array['Design'])", [T2, D]);
ok(/h\/week free/.test(r.error ?? ""), "D has 15 free < 18 needed in other comp: " + r.error);

// Full team rejects
const G = (await root("insert into auth.users (email, raw_user_meta_data) values ('g@x.id', $1) returning id", [meta("G", 20)])).rows[0].id;
r = await as(G, "select send_join($1, array['Design'], '', array['x'])", [T]);
ok(/not taking new members/.test(r.error ?? ""), "full team rejects join");
r = await as(A, "update teams set status = 'open' where id = $1 returning status", [T]);
ok(r.rows?.[0]?.status === "full", "owner cannot reopen a full team past max");

// Kick
r = await as(B, "select kick_member($1, $2)", [T, D]);
ok(/Only the team owner/.test(r.error ?? ""), "non-owner cannot kick");
r = await as(A, "select kick_member($1, $2)", [T, D]);
ok(!r.error, "owner kicks D " + r.error);
r = await root("select status from teams where id = $1", [T]);
ok(r.rows[0].status === "open", "team re-opens after kick");
r = await as(A, "update teams set status = 'full' where id = $1", [T]);
ok(/full on its own/.test(r.error ?? ""), "owner cannot set full manually");
r = await as(D, "select send_join($1, array['Design'], '', array['x'])", [T]);
ok(/removed you/.test(r.error ?? ""), "kicked person cannot request again");
r = await as(A, "select send_invite($1, $2, array['Design'])", [T, D]);
ok(/removed/.test(r.error ?? ""), "kicked person cannot be invited");
r = await as(D, "select * from profile_contacts where profile_id = $1", [A]);
ok(r.rows.length === 0, "kicked person loses contact access");

// Profile guard
r = await as(B, "update profiles set role = 'admin' where id = $1 returning role", [B]);
ok(r.rows?.[0]?.role === "student", "cannot self-promote to admin");
r = await as(B, "update profiles set commitment_hours_per_week = 2 where id = $1", [B]);
ok(/already use/.test(r.error ?? ""), "cannot drop hours below used");
r = await as(B, "update profiles set full_name = 'Bee' where id = $1", [A]);
ok(r.affected === 0, "cannot edit someone else's profile");

// Deadline
await root("update competitions set registration_deadline = now() - interval '1 hour' where id = 'c-test'");
r = await as(A, "select send_invite($1, $2, array['Design'])", [T, G]);
ok(/closed/.test(r.error ?? ""), "no invites after deadline: " + r.error);
r = await as(G, "select send_join($1, array['Design'], '', array['x'])", [T]);
ok(/closed/.test(r.error ?? ""), "no joins after deadline");
await root("update competitions set registration_deadline = now() + interval '30 days' where id = 'c-test'");
// Pending invite answered after deadline
r = await as(A, "select send_invite($1, $2, array['Design']) id", [T, G]);
const late = r.rows?.[0]?.id;
await root("update competitions set registration_deadline = now() - interval '1 hour' where id = 'c-test'");
r = await as(G, "select respond_request($1, true, array['x']) res", [late]);
ok(r.rows?.[0]?.res?.ok === false && /closed/.test(r.rows[0].res.error), "accept after deadline fails and records decline");
r = await root("select status from requests where id = $1", [late]);
ok(r.rows[0].status === "declined", "late invite marked declined");
await root("update competitions set registration_deadline = now() + interval '30 days' where id = 'c-test'");

// Competitions
r = await as(B, "insert into competitions (name, category, link, registration_deadline, min_team_size, max_team_size, hidden, student_added) values ('My Comp', 'Design', 'https://y.id', now() + interval '5 days', 1, 2, true, false) returning id, student_added, hidden, added_by");
ok(r.rows?.[0]?.student_added === true && r.rows[0].hidden === false && r.rows[0].added_by === B, "student-added flags forced " + JSON.stringify(r));
const SC = r.rows?.[0]?.id;
r = await as(C, "update competitions set name = 'Hijack' where id = $1", [SC]);
ok(r.affected === 0, "other student cannot edit student-added comp");
r = await as(B, "update competitions set name = 'My Comp 2', hidden = true where id = $1 returning name, hidden", [SC]);
ok(r.rows?.[0]?.name === "My Comp 2" && r.rows[0].hidden === false, "author edits, cannot hide");
r = await as(B, "update competitions set name = 'xx official' where id = 'c-test'");
ok(r.affected === 0, "student cannot edit official comp");
r = await as(E, "update competitions set hidden = true where id = $1 returning hidden", [SC]);
ok(r.rows?.[0]?.hidden === true, "admin hides comp");
r = await as(E, "insert into competitions (name, category, link, registration_deadline, min_team_size, max_team_size) values ('Official X', 'Tech', 'https://z.id', now() + interval '5 days', 1, 2) returning student_added");
ok(r.rows?.[0]?.student_added === false, "admin adds official comp");
r = await as(E, "select create_team('c-test', 'Adm', 1, '{}', '{}', 1, 'win')");
ok(/Admin/.test(r.error ?? ""), "admin cannot create teams");
r = await as(B, "select create_team($1, 'Mine', 1, '{}', '{}', 1, 'win')", [SC]);
r = await as(B, "delete from competitions where id = $1", [SC]);
ok(r.affected === 0, "student cannot delete own comp with teams");
r = await as(E, "delete from competitions where id = $1", [SC]);
ok(r.affected === 1, "admin deletes comp with teams");

// Leave: owner hands over, last one out deletes the team
r = await as(A, "select leave_team($1)", [T]);
ok(!r.error, "A leaves " + r.error);
r = await root("select owner_id from teams where id = $1", [T]);
ok(r.rows[0].owner_id === B, "ownership passes to B");
r = await as(B, "select leave_team($1)", [T]);
r = await root("select count(*)::int n from teams where id = $1", [T]);
ok(r.rows[0].n === 0, "empty team deleted");

// Saved, notices, dismiss
r = await as(C, "insert into saved (profile_id, competition_id) values ($1, 'c-test')", [C]);
ok(!r.error, "save comp");
r = await as(C, "insert into saved (profile_id, competition_id) values ($1, 'c-test')", [D]);
ok(/row-level security/.test(r.error ?? ""), "cannot save for others");
r = await as(B, "select dismiss_request($1)", [inv]);
r = await root("select dismissed_by from requests where id = $1", [inv]);
ok(r.rows.length === 0 || r.rows[0].dismissed_by.includes(B), "dismiss works");

// Delete account
r = await as(F, "select delete_my_account()");
ok(!r.error, "F deletes account " + r.error);
r = await root("select (select count(*)::int from teams where id = $1) t, (select count(*)::int from auth.users where id = $2) u", [T2, F]);
ok(r.rows[0].t === 0 && r.rows[0].u === 0, "account and solo team removed");

// Anonymous
r = await as(null, "select 1");
await db.exec("set role anon;");
try {
  const x = await db.query("select count(*)::int n from competitions");
  ok(x.rows[0].n > 0, "anon can read competitions");
  const y = await db.query("select count(*)::int n from profiles").catch((e) => ({ rows: [{ n: -1 }], e }));
  ok(y.rows[0].n <= 0, "anon cannot read profiles");
} finally {
  await db.exec("reset role;");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
