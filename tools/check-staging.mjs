// Checks push-staging with the public key, as a browser would (Done means 2 to 5).
// Usage: node --env-file=.env tools/check-staging.mjs
// It makes two test circles and three test people, and deletes them at the end.
import { staging } from "../config.staging.js";
import { supabaseBackend, client } from "../data.js";
import { connect } from "./db.mjs";

const TABLES = ["people", "circles", "memberships", "entries", "cheers"];
const results = [];
const check = (n, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${n}  ${detail}`);
};
const box = () => {
  let t = null;
  return { get: () => t, set: (v) => { t = v; } };
};

// 2. A direct read of each table with the public key gives no rows or an error.
for (const table of TABLES) {
  const res = await fetch(`${staging.supabaseUrl}/rest/v1/${table}?select=*`, { headers: { apikey: staging.supabaseKey } });
  const body = await res.json().catch(() => null);
  const rows = Array.isArray(body) ? body.length : null;
  check(2, !res.ok || rows === 0, `read ${table}: HTTP ${res.status}${rows === null ? `, ${body && body.message}` : `, ${rows} rows`}`);
}

// The helper functions refuse the public key too: only the browser functions answer.
for (const [fn, args] of [["_person", { p_token: "x" }], ["_clean_name", { p_name: "x" }], ["_this_monday", {}]]) {
  const res = await fetch(`${staging.supabaseUrl}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: staging.supabaseKey, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  const body = await res.json().catch(() => null);
  check(2, !res.ok, `call ${fn}: HTTP ${res.status}, ${body && body.message}`);
}

const backend = supabaseBackend(staging);
const keepA = box();
const keepB = box();
const a = client(backend, keepA);
const b = client(backend, keepB);
const c = client(backend, box());
const tag = `check-${Date.now()}`;
const db = await connect();
let circleIds = [];
try {
  // Only a person with can_create can start a circle (0003). A and B get it here.
  for (const keep of [keepA, keepB]) keep.set((await db.query("insert into public.people (can_create) values (true) returning token")).rows[0].token);
  const one = (await a.createCircle(`${tag}-1`, "disc-golf", "Ann")).circle;
  const two = (await b.createCircle(`${tag}-2`, "mountain", "Ben")).circle;
  circleIds = [one.id, two.id];
  await a.join(two.invite_code);
  await c.join(two.invite_code, "Cleo");

  // 0003. A person without can_create, and a call with no token, cannot start a circle.
  const refusal = (p) => p.then(() => "no error", (e) => e.message);
  const byCleo = await refusal(c.createCircle(`${tag}-3`, "mountain", "Cleo"));
  const byNobody = await refusal(client(backend, box()).createCircle(`${tag}-4`, "mountain", "X"));
  check("0003", byCleo === "not_allowed" && byNobody === "not_allowed", `Cleo: ${byCleo}, no token: ${byNobody}`);
  check("0003", (await a.canCreate()) === true && (await c.canCreate()) === false, "can_create_circle: A true, Cleo false");

  // D26. With no token, circle_preview gives the name and the game only, and refuses a wrong code.
  const preview = await client(backend, box()).preview(two.invite_code);
  check("D26", JSON.stringify(preview) === JSON.stringify({ name: `${tag}-2`, game: "mountain" }), `preview: ${JSON.stringify(preview)}`);
  const wrong = await client(backend, box()).preview("not-a-code").then(() => "no error", (e) => e.message);
  check("D26", wrong === "unknown_circle", `wrong code: ${wrong}`);
  const today = new Date().toISOString().slice(0, 10);

  // 3. Person A is in two circles, logs one entry, and it is in the state of each circle.
  await a.log({ date: today, reps: 11, clientId: `${tag}-a` });
  const s1 = await a.circleState(one.invite_code);
  const s2 = await b.circleState(two.invite_code);
  const hasA = (s) => s.entries.some((e) => e.name === "Ann" && e.reps === 11);
  check(3, hasA(s1) && hasA(s2), `entry of Ann in circle 1: ${hasA(s1)}, in circle 2: ${hasA(s2)}`);

  // 4. Circle 1 shows no name and no entry of Cleo, who is only in circle 2.
  await c.log({ date: today, reps: 7, clientId: `${tag}-c` });
  const s1b = await a.circleState(one.invite_code);
  const leak = JSON.stringify(s1b).includes("Cleo") || s1b.entries.some((e) => e.reps === 7);
  check(4, !leak, `circle 1 members: ${JSON.stringify(s1b.members)}, entries: ${s1b.entries.length}`);
  let refused = "";
  try { await c.circleState(one.invite_code); } catch (err) { refused = err.message; }
  check(4, refused === "not_a_member", `Cleo reads circle 1: ${refused || "allowed"}`);

  // 5. Two calls with one client_id store one entry.
  await a.log({ date: today, reps: 5, clientId: `${tag}-twice` });
  await a.log({ date: today, reps: 5, clientId: `${tag}-twice` });
  const { rows } = await db.query("select count(*)::int as n from public.entries where client_id = $1", [`${tag}-twice`]);
  check(5, rows[0].n === 1, `rows with one client_id after two calls: ${rows[0].n}`);
} catch (err) {
  check("-", false, `stopped: ${err.message}`);
} finally {
  // Delete the test people and circles. The cascade deletes their rows.
  const tokens = [a, b, c].map((x) => x.token()).filter(Boolean);
  if (circleIds.length) await db.query("delete from public.circles where id = any($1::uuid[])", [circleIds]);
  if (tokens.length) await db.query("delete from public.people where token = any($1::text[])", [tokens]);
  await db.end();
}
console.log(results.every(Boolean) ? "All checks pass." : "Some checks fail.");
process.exitCode = results.every(Boolean) ? 0 : 1;
