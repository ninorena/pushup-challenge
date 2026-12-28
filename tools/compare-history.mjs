// Checks that the migrated history gives the same weeks as the Sheet (Done means 6).
// Usage: node --env-file=.env tools/compare-history.mjs
// Run tools/migrate-sheet.mjs --db staging first: it saves the Sheet in tools/.cache/sheet.json.
// It reads the staging circle the way the page does: circle_state with a member's
// token and the public key, then the entries through data.js.
import { readFileSync } from "node:fs";
import { config } from "../config.js";
import { staging } from "../config.staging.js";
import { summarize, PUSHUP_EXERCISES, isSwap } from "../challenge.js";
import { client, supabaseBackend } from "../data.js";
import { connect } from "./db.mjs";

const LAST_DAY = "2026-12-20";
const pushups = (entries) => entries.filter((e) => !e.exercise || PUSHUP_EXERCISES.includes(e.exercise) || isSwap(e.exercise));
const sheet = JSON.parse(readFileSync(new URL("./.cache/sheet.json", import.meta.url), "utf8"));

const db = await connect();
const { rows } = await db.query(
  "select p.token, c.invite_code from public.circles c join public.memberships m on m.circle_id = c.id join public.people p on p.id = m.person_id where c.name = 'Disc golf friends' limit 1",
);
const exercises = await db.query("select exercise, count(*)::int as n from public.entries group by exercise order by exercise");
await db.end();
if (!rows.length) throw new Error("No circle \"Disc golf friends\" in staging. Run the migration first.");
console.log(`Entries by exercise in staging: ${exercises.rows.map((r) => `${r.exercise} ${r.n}`).join(", ")}.`);

let token = rows[0].token;
const api = client(supabaseBackend(staging), { get: () => token, set: (t) => { token = t; } });
const state = await api.circleState(rows[0].invite_code);

const a = summarize(pushups(sheet), LAST_DAY, config).weeks;
const b = summarize(pushups(state.entries), LAST_DAY, config).weeks;
const pick = (w) => JSON.stringify({ members: w.members, groupReps: w.groupReps, steps: w.steps, feet: w.feet });
let same = a.length === b.length;
for (let i = 0; i < Math.max(a.length, b.length); i++) {
  const ok = a[i] && b[i] && pick(a[i]) === pick(b[i]);
  same &&= Boolean(ok);
  const w = a[i] || b[i];
  console.log(`${ok ? "SAME" : "DIFF"}  week ${w.week} ${w.from} to ${w.to}: members ${a[i]?.members.length}/${b[i]?.members.length}, groupReps ${a[i]?.groupReps}/${b[i]?.groupReps}, steps ${a[i]?.steps}/${b[i]?.steps}, feet ${a[i]?.feet}/${b[i]?.feet}`);
}
console.log(same ? `All ${a.length} weeks are the same.` : "Some weeks differ.");
process.exitCode = same ? 0 : 1;
