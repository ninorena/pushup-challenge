// Copies the history from the Google Sheet to the database, one time (plan item 10).
//
// Usage: node --env-file=.env tools/migrate-sheet.mjs --db staging
//        node --env-file=.env tools/migrate-sheet.mjs --db push
// --db staging uses STAGING_DB_URL, --db push uses PUSH_DB_URL.
//
// It reads the Sheet through scriptUrl (a GET: it never writes to the Sheet).
// It makes the circle "Disc golf friends" (game disc-golf, start 2026-10-19), one
// person and one membership for each name, every entry, and every cheer.
// It stops if the circle is already there, so it cannot run twice.
// Nick made the circle, so he is the one person who can start circles (0003).
//
// Each person's personal link goes to tools/.private/links-<db>.txt, which git ignores.
// The links are secrets: the script never prints them. Send each friend their own link.
import { mkdirSync, writeFileSync } from "node:fs";
import pg from "pg";
import { config } from "../config.js";
import { cheersIn } from "../challenge.js";

const CIRCLE = { name: "Disc golf friends", game: "disc-golf", start: "2026-10-19" };
const SITE = "https://ninorena.github.io/pushup-challenge/";

const which = process.argv[process.argv.indexOf("--db") + 1];
const envName = { staging: "STAGING_DB_URL", push: "PUSH_DB_URL" }[which];
if (!process.argv.includes("--db") || !envName) throw new Error("Give --db staging or --db push.");
if (!process.env[envName]) throw new Error(`${envName} is not set in .env.`);

const res = await fetch(config.scriptUrl);
const body = await res.json();
if (!body.ok) throw new Error(`The Sheet did not answer: ${body.error}`);
const sheet = body.entries;
mkdirSync(new URL("./.cache/", import.meta.url), { recursive: true });
writeFileSync(new URL("./.cache/sheet.json", import.meta.url), JSON.stringify(sheet));
console.log(`Read ${sheet.length} rows from the Sheet (a copy is in tools/.cache/sheet.json).`);

const key = (name) => String(name).trim().toLowerCase();
const isCheer = (e) => String(e.exercise || "").startsWith("cheer|");
// The first spelling of each name, as summarize uses it.
const names = new Map();
for (const e of sheet) {
  const n = String(e.name || "").trim();
  if (n && !names.has(key(n))) names.set(key(n), n);
}

const db = new pg.Client({ connectionString: process.env[envName], ssl: { rejectUnauthorized: false } });
await db.connect();
const skipped = [];
try {
  await db.query("begin");
  const found = await db.query("select 1 from public.circles where name = $1", [CIRCLE.name]);
  if (found.rowCount) throw new Error(`The circle "${CIRCLE.name}" is already in ${which}. Nothing changed.`);

  const people = new Map(); // key -> { id, token, name }
  for (const [k, name] of names) {
    const { rows } = await db.query("insert into public.people default values returning id, token");
    people.set(k, { ...rows[0], name });
  }
  const nick = people.get("nick");
  const { rows: [circle] } = await db.query(
    "insert into public.circles (name, game, start_date, created_by) values ($1, $2, $3, $4) returning id",
    [CIRCLE.name, CIRCLE.game, CIRCLE.start, nick ? nick.id : null],
  );
  for (const p of people.values()) {
    await db.query("insert into public.memberships (circle_id, person_id, name) values ($1, $2, $3)", [circle.id, p.id, p.name]);
  }

  let added = 0;
  for (const [i, e] of sheet.entries()) {
    if (isCheer(e)) continue;
    const p = people.get(key(e.name || ""));
    const reps = Number(e.reps);
    const exercise = String(e.exercise || "pushups").trim() || "pushups";
    if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || !Number.isInteger(reps) || reps === 0 || Math.abs(reps) > 2000 || exercise.length > 60) {
      skipped.push({ row: i, name: e.name, date: e.date, reps: e.reps, exercise: e.exercise });
      continue;
    }
    await db.query(
      "insert into public.entries (person_id, date, reps, exercise, client_id) values ($1, $2, $3, $4, $5)",
      [p.id, e.date, reps, exercise, `sheet-row-${i}`],
    );
    added++;
  }

  let cheers = 0;
  for (const c of cheersIn(sheet)) {
    const from = people.get(key(c.by));
    const to = people.get(key(c.to));
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(c.date)) {
      skipped.push({ cheer: c });
      continue;
    }
    const r = await db.query(
      "insert into public.cheers (circle_id, from_person, to_person, kind, date) values ($1, $2, $3, $4, $5) on conflict do nothing",
      [circle.id, from.id, to.id, c.kind, c.date],
    );
    cheers += r.rowCount;
  }
  if (nick) await db.query("update public.people set can_create = true where id = $1", [nick.id]);
  await db.query("commit");

  const dir = new URL("./.private/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  const suffix = which === "staging" ? "&db=staging" : "";
  const lines = [...people.values()].map((p) => `${p.name}\t${SITE}?p=${p.token}${suffix}`);
  writeFileSync(new URL(`links-${which}.txt`, dir), `${lines.join("\n")}\n`, { mode: 0o600 });

  console.log(`Made the circle "${CIRCLE.name}" in ${which}, starting ${CIRCLE.start}.`);
  console.log(`People: ${people.size} (${[...people.values()].map((p) => p.name).join(", ")}).`);
  console.log(`Entries: ${added}. Cheers: ${cheers}. Cheer rows in the Sheet: ${sheet.filter(isCheer).length}.`);
  console.log(`Skipped: ${skipped.length}${skipped.length ? ` ${JSON.stringify(skipped)}` : ""}.`);
  console.log(`Can start circles: ${nick ? nick.name : "nobody (no Nick in the Sheet)"}.`);
  console.log(`Personal links: tools/.private/links-${which}.txt (not printed).`);
} catch (err) {
  await db.query("rollback");
  console.error(`Not migrated: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.end();
}
