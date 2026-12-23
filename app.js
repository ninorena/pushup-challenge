import { config } from "./config.js?v=2026-12-28";
import { staging } from "./config.staging.js?v=2026-12-28";
import { summarize, weekRange, daysBetween, tallestWithin, describe, TEST_EXERCISE, SEASON_WEEKS, exerciseForSet, hasTestFor, testBoard, testExercise, moments, everyoneDays, listed, BEST_EXERCISE, TARGET_EXERCISE, PUSHUP_EXERCISES, SWAP, isSwap, gameState, cheersIn, setsPerWeek } from "./challenge.js?v=2026-12-28";
import { weekly, season } from "./heights.js?v=2026-12-28";
import { whatsNew, release } from "./whats-new.js?v=2026-12-28";
import { client, memoryBackend, supabaseBackend, newClientId } from "./data.js?v=2026-12-28";

const $ = (id) => document.getElementById(id);
const TOKEN_KEY = "pushup-challenge:token";
const CIRCLE_KEY = "pushup-challenge:circle";
const DEMO_KEY = "pushup-challenge:demo-state";
const SEEN_KEY = "pushup-challenge:whats-new-seen";
const REVEAL_KEY = "pushup-challenge:reveal-seen";
// Before 1.0, the page kept the chosen name here. A visitor who has it used the old page.
const OLD_NAME_KEY = "pushup-challenge:name";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const params = new URLSearchParams(location.search);

// Which data the page uses. The production database only on the live site. ?db=staging
// uses the staging database anywhere. Any other address (a preview on this computer)
// is demo mode, so a preview never writes to the real data.
const PROD_HOSTS = ["ninorena.github.io"];
const onStaging = params.get("db") === "staging";
const db = onStaging ? staging : PROD_HOSTS.includes(location.hostname) ? config : null;
const demo = !db || !db.supabaseUrl;

// Demo mode only: ?today=YYYY-MM-DD shows the page as it will look on that day.
const todayOverride = demo && ISO_DAY.test(params.get("today") || "") ? params.get("today") : null;

function now() {
  if (!todayOverride) return new Date();
  const [y, m, d] = todayOverride.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function localDate(d = now()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function thisMonday() {
  const d = now();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return localDate(d);
}

// "Mon, Oct 19"
function dayDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function prettyDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private window: skip */ }
}

// An address on this site with these search parameters. On staging it keeps ?db=staging.
function siteUrl(search) {
  const p = new URLSearchParams(search);
  if (onStaging) p.set("db", "staging");
  // Demo mode keeps its test dates, so a tester stays on the same day after a join.
  if (demo) for (const k of ["start", "today"]) if (params.get(k)) p.set(k, params.get(k));
  const q = p.toString();
  return `${location.origin}${location.pathname}${q ? `?${q}` : ""}`;
}

// The person's token. It is in localStorage and in the page address (D19): on an iPhone,
// Safari and the Home Screen icon keep separate storage, and the icon opens the address
// that the page had when the person added it.
const keep = {
  get: () => storageGet(TOKEN_KEY),
  set(token) {
    storageSet(TOKEN_KEY, token);
    history.replaceState(null, "", siteUrl({ p: token }) + location.hash);
  },
};
if (params.get("p")) storageSet(TOKEN_KEY, params.get("p"));

// Demo mode: the preview script can put a demo-seed.json file next to the page.
// It holds the starting entries, the real start dates and the test people to view the page as.
let demoSeed = null;
if (demo) {
  try {
    const res = await fetch("demo-seed.json");
    if (res.ok) demoSeed = await res.json();
  } catch { /* no seed file: the demo starts empty */ }
  // With no seed file, the demo starts week 1 and season 1 on this week's Monday, so logging shows results right away.
  // ?start=YYYY-MM-DD moves both to test past weeks.
  const startOverride = params.get("start");
  if (ISO_DAY.test(startOverride || "")) config.startDate = config.seasonStart = startOverride;
  else if (demoSeed) ({ startDate: config.startDate, seasonStart: config.seasonStart } = demoSeed);
  else config.startDate = config.seasonStart = thisMonday();
}

// The demo data: one circle with the people and entries of the seed file.
function seedState(seed) {
  const state = { people: [], circles: [], memberships: [], entries: [], cheers: [] };
  if (!seed) return state;
  const circle = { id: "demo", name: "Demo circle", game: "disc-golf", invite_code: "demo-invite", start_date: config.startDate };
  state.circles.push(circle);
  const ids = new Map();
  const personFor = (name) => {
    const key = name.trim().toLowerCase();
    if (!ids.has(key)) {
      const id = `demo-${ids.size + 1}`;
      ids.set(key, id);
      state.people.push({ id, token: `demo-token-${ids.size}` });
      state.memberships.push({ circle_id: circle.id, person_id: id, name: name.trim(), joined_at: ids.size });
    }
    return ids.get(key);
  };
  seed.entries.forEach((e, i) => {
    if (String(e.exercise || "").startsWith("cheer|")) return;
    state.entries.push({ person_id: personFor(String(e.name)), date: e.date, reps: Number(e.reps), exercise: e.exercise || "pushups", client_id: `seed-${i}` });
  });
  for (const c of cheersIn(seed.entries)) state.cheers.push({ circle_id: circle.id, from_person: personFor(c.by), to_person: personFor(c.to), kind: c.kind, date: c.date });
  return state;
}
function demoState() {
  try {
    const stored = JSON.parse(storageGet(DEMO_KEY) || "null");
    if (stored) return stored;
  } catch { /* a broken copy: start again */ }
  return seedState(demoSeed);
}
const memory = demo ? memoryBackend(demoState(), { onChange: (s) => storageSet(DEMO_KEY, JSON.stringify(s)), today: () => localDate(), anyoneCreates: true }) : null;
const api = client(demo ? memory : supabaseBackend(db), keep);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c ?? "");
  return node;
}

function table(headers, rows) {
  return el(
    "table",
    {},
    el("thead", {}, el("tr", {}, ...headers.map(([text, cls]) => el("th", cls ? { class: cls } : {}, text)))),
    el("tbody", {}, ...rows),
  );
}

// The circles of the person, and the one on the page.
let circles = [];
let circle = null;
// For now only Nick can start a circle (Nick, 2026-12-23). Demo mode lets anyone.
let canCreate = demo;
// The reply of circle_state from the last successful load, or null.
let circleData = null;
// The summary from the last successful load, or null.
let summary = null;
// The entry that the Undo button takes back, or null.
let lastLogged = null;
// The game on the page: { key, controls } or null.
let game = null;
// The disc golf game shows its own scorecard with each player, their sets and medal.
// The page board shows only when that game is not on the page.
const gameShowsPlayers = () => circle.game === "disc-golf" && !(game && game.key.startsWith(`${circle.id}|`) && !game.controls);

// The person on this device, spelled as in the circle.
const knownName = () => (circleData ? circleData.me : null);

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isoDaysAgo = (n) => { const d = now(); d.setDate(d.getDate() - n); return localDate(d); };
// A moment shows, and can be cheered, on its day and the 2 days after.
const MOMENT_DAYS = 3;
const momentLabel = (m) => (m.kind === "best" ? "new best" : `${m.kind === "streak5" ? 5 : 3} days in a row`);
function momentText(m, you) {
  const who = you ? "You" : m.name;
  return m.kind === "best" ? `${who} set a new max-reps best: ${m.reps}, up ${m.gain}` : `${who} logged ${momentLabel(m)}`;
}
const allCheers = () => (circleData ? circleData.cheers : []);
const medalChip = (medal) => (medal ? el("span", { class: "medal", "data-medal": medal }, medal) : "");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The weeks of the circle: from the week of its start date.
const circleWeeks = () => summary.weeks.filter((w) => w.to >= circle.start_date);
// A hidden medal is named only after someone in the circle gets it.
function shownMedals() {
  const got = new Set(summary.weeks.flatMap((w) => w.members.map((m) => m.medal)));
  return (config.medals || []).filter((m) => !m.hidden || got.has(m.name));
}

// The "On the climb" card: moments from the last 3 days, each with a Cheer button,
// and the days everyone on the board logged. Hidden when there is none.
function renderMoments() {
  const box = $("moments-body");
  box.replaceChildren();
  const today = localDate();
  const from = isoDaysAgo(MOMENT_DAYS - 1);
  const week = summary.weeks.at(-1);
  const names = week ? week.members.map((m) => m.name) : [];
  // Moments from before the circle started are not news to it. Two bests on one day show once,
  // as the higher one, because a cheer is for a kind of moment on a day.
  const seen = new Set();
  const list = moments(summary.loggedDays, summary.maxes, from, today)
    .filter((m) => m.date >= circle.start_date)
    .sort((a, b) => (a.kind === "best" && b.kind === "best" ? b.reps - a.reps : 0))
    .filter((m) => {
      const key = `${m.name.toLowerCase()}|${m.kind}|${m.date}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const group = everyoneDays(names, summary.loggedDays, from, today).reverse();
  $("moments").hidden = list.length === 0 && group.length === 0;
  const known = knownName();
  const cheers = allCheers();
  // "On the climb" is a mountain heading. A disc golf circle gets its own.
  $("moments").querySelector("h2").textContent = circle.game === "disc-golf" ? "On the course" : "On the climb";
  const who = listed(names.map((n) => (known && sameName(n, known) ? "you" : n)));
  for (const d of group) box.append(el("p", { class: "good" }, d === today ? `Everyone with sets this week logged today: ${who}.` : `Everyone with sets this week logged on ${dayDate(d)}: ${who}.`));
  if (list.length === 0) return;
  const ul = el("ul", { class: "board moments" });
  for (const m of list) {
    const mine = known && sameName(known, m.name);
    const by = cheers.filter((c) => sameName(c.to, m.name) && c.kind === m.kind && c.date === m.date).map((c) => c.by);
    const li = el("li", {}, el("span", { class: "who" }, momentText(m, mine)));
    if (known && !mine) {
      const done = by.some((b) => sameName(b, known));
      const button = el("button", { type: "button", class: "secondary cheer", "aria-label": done ? `You cheered ${m.name}` : `Cheer ${m.name}'s ${momentLabel(m)}` }, done ? "Cheered" : "Cheer");
      button.disabled = done;
      button.addEventListener("click", async () => {
        lastLogged = null;
        // The line goes in this card, next to the cheer, not under the log form.
        const status = el("span");
        const ok = await run(() => api.cheer(circle.id, m.name, m.kind, m.date), button, status);
        $("moments-body").prepend(el("p", { class: "muted" }, ok ? `You cheered ${m.name}.` : status.textContent));
      });
      li.append(button);
    }
    if (by.length) li.append(el("span", { class: "muted by" }, `Cheered by ${listed(by.map((b) => (sameName(b, known) ? "you" : b)))}`));
    ul.append(li);
  }
  box.append(ul);
}

// The line after a saved test: a new best when it beats the person's last test.
function testSaved(reps, before, rest) {
  return before && reps > before.reps
    ? `New best: ${reps}, up ${reps - before.reps} from your last test. ${rest}`
    : `Saved your max-reps test: ${reps}. ${rest}`;
}

const feetText = (n) => `${n.toLocaleString()} ${n === 1 ? "foot" : "feet"}`;
// The mountain's name links to its Wikipedia article.
const mountainLink = (item) => el("a", { href: item.source, target: "_blank", rel: "noopener" }, item.name);
const comparedTo = (feet, item) => [`${feet === item.feet ? "as high as" : "higher than"} `, mountainLink(item), ` (${item.feet.toLocaleString()} ft)`];

// The medal line on the card: the medal of the week and the sets to the next one.
function medalLine(m, week) {
  // Medals start in the week of the release: before it, the card names no medal.
  if (!week || week.from < config.medalsFrom) return "";
  const next = shownMedals().find((x) => x.sets > m.steps);
  const toNext = next ? `${plural(next.sets - m.steps, "more set")} to ${next.name} (${next.sets} sets in a week).` : "";
  if (m.medal) return el("p", {}, "This week: ", medalChip(m.medal), ` ${toNext}`);
  return toNext ? el("p", { class: "muted" }, toNext) : "";
}

// Is the log form set to a swap, and for which exercise?
function swapChoice() {
  if ($("swap-choices").hidden) return null;
  const picked = document.querySelector('input[name="swap"]:checked');
  if (!picked) return "";
  return picked.value === "other" ? $("swap-other").value.trim() : picked.value;
}
function setSwapMode(on) {
  $("swap-choices").hidden = !on;
  $("swap-link").hidden = on;
  $("swap-cancel").hidden = !on;
  // The line about the last save belongs to that save, not to the form that opens now.
  if (on) {
    lastLogged = null;
    $("form-status").textContent = "";
  }
  if (!on) {
    for (const r of document.querySelectorAll('input[name="swap"]')) r.checked = false;
    $("swap-other").value = "";
    $("swap-other-label").hidden = true;
  }
  renderMe();
}

// The card for the person: who they are, where they are, and the form to log today.
function renderMe() {
  if (!summary) return;
  const today = localDate();
  const known = knownName();
  const head = $("me-head");
  head.replaceChildren();
  let button = "Log reps";
  $("reps-label").textContent = "Pushups in this set";

  const days = summary.loggedDays[known] || [];
  const loggedToday = days.includes(today);
  const before = days.filter((d) => d < today).at(-1);
  const back = Boolean(before) && daysBetween(before, today) >= config.comebackAfterDays;
  const week = summary.weeks.at(-1);
  const m = week ? week.members.find((x) => sameName(x.name, known)) : null;
  let title;
  const body = [];

  const testedThisSeason = hasTestFor(summary.tests[known] || [], today, config);
  if (!testedThisSeason) {
    title = `Hi, ${known}`;
    if (summary.lastMaxes[known] && week && week.season !== null) {
      body.push(
        el("p", {}, `Season ${week.season} starts with a new max-reps test. Your first set this season is your test: one set of as many good pushups as you can. It sets your weekly target.`),
        el("p", { class: "muted" }, `Your last test: ${summary.lastMaxes[known].reps} on ${prettyDate(summary.lastMaxes[known].date)}.`),
      );
    } else {
      // A person who logged before (a friend from before seasons) has had sets, so this is their next one.
      body.push(
        el("p", {}, `Your ${days.length ? "next" : "first"} set is your max-reps test: one set of as many good pushups as you can. It sets your weekly target.`),
        el("p", { class: "muted" }, "Use the kind of pushup you will train in: wall, box, knee or full."),
      );
    }
    $("reps-label").textContent = "Pushups in one set";
    button = "Save my test";
  } else {
    title = loggedToday ? `You showed up today, ${known}` : `Hi, ${known}`;
    const reps = m ? m.reps : 0;
    const size = summary.setSizes[known];
    // A person who tested before they joined this circle is not on its board until their first set here.
    const goal = m ? m.goal : week ? setsPerWeek(week.from, config) : 0;
    body.push(el("p", { class: "muted" },
      // Sets are the goal. The reps target can be cut for a late start, so the card shows reps without it.
      m && m.target !== null ? `${reps.toLocaleString()} reps and ${m.steps} of ${m.goal} sets this week.` : !m && goal ? `0 of ${goal} sets this week.` : `${reps.toLocaleString()} reps this week.`,
      size ? ` Your sets: about ${size} pushups.` : ""));
    const testedToday = (summary.maxes[known] || []).some((t) => t.date === today);
    if (now().getDay() === 0 && !testedToday && !(week && week.seasonWeek === SEASON_WEEKS)) {
      body.push(el("p", {}, "It's Sunday, max-reps day. ", el("a", { href: "#test" }, "Do a max-reps test"), " if you want to. It goes in the Max reps this season table."));
    }
    const got = week ? allCheers().filter((c) => sameName(c.to, known) && c.date >= week.from) : [];
    const byMoment = new Map();
    for (const c of got) byMoment.set(`${c.kind}|${c.date}`, [...(byMoment.get(`${c.kind}|${c.date}`) || []), c.by]);
    for (const [key, by] of byMoment) body.push(el("p", {}, `${listed(by)} cheered your ${momentLabel({ kind: key.split("|")[0] })}.`));
    if (week && week.seasonWeek === SEASON_WEEKS) {
      body.push(el("p", { class: "muted" }, "Retest week: ", el("a", { href: "#test" }, "do a new max-reps test"), ` this week. You need it to log sets in season ${week.season + 1}.`));
    }
    if (loggedToday) button = "Log another set";
  }
  if (testedThisSeason) body.push(medalLine(m || { steps: 0, medal: null }, week));

  if (back) {
    // The first day back after days off gets a welcome, not a mark on the board.
    head.append(el("div", { class: "welcome" },
      el("h2", {}, `Welcome back, ${known}`),
      el("p", {}, loggedToday ? "You showed up today." : testedThisSeason ? "Log a set when you are ready." : "Start with your test.")));
    head.append(...body);
  } else {
    head.append(el("h2", {}, title), ...body);
  }
  // A swap is never a test, so it has its own label and button.
  const swap = swapChoice();
  if (swap !== null) {
    $("reps-label").textContent = swap ? `${swap} in this set` : "Reps in this set";
    button = "Log the swap";
  }
  $("submit").textContent = button;
}

// The game of the circle (games/CONTRACT.md). A new week or a new circle mounts it again.
let gameRenders = 0;
async function renderGame(week) {
  const render = ++gameRenders;
  // The circle of this render. A switch changes `circle` before the new circle loads.
  const forCircle = circle;
  const state = gameState(week, pushupEntries(), knownName(), forCircle, config);
  let mod;
  try {
    mod = await import(`./games/${forCircle.game}/index.js?v=${release}`);
  } catch {
    mod = null;
  }
  // A newer render started while the game file loaded, for example after a switch to a
  // circle with the other game, or the circle changed and its data is still loading.
  // The newer render draws the page; this one would draw the old circle.
  if (render !== gameRenders || !circle || circle.id !== forCircle.id) return;
  // The describe text always shows. It is also the text for screen readers.
  $("game-text").textContent = mod ? mod.describe(state) : "";
  const key = `${forCircle.id}|${week ? week.week : 0}`;
  if (game && game.key === key && game.controls) {
    game.controls.update(state);
    return;
  }
  if (game && game.controls) game.controls.destroy();
  const box = $("game");
  box.replaceChildren();
  // The box has its height before the game measures it.
  box.classList.add("has-game");
  box.dataset.game = forCircle.game;
  let controls = null;
  try {
    controls = mod ? mod.mount(box, state) : null;
  } catch {
    controls = null;
  }
  // With no game, only the describe text shows.
  if (!controls) {
    box.replaceChildren();
    box.classList.remove("has-game");
  }
  game = { key, controls };
  // With no game on the page, the board takes the place of the scorecard.
  if (!controls && forCircle.game === "disc-golf") renderGroup(week);
}

// The card for the group: the game, then one row for each person with their sets and medal.
function renderGroup(week) {
  const box = $("group-body");
  box.replaceChildren();
  if (!week || week.members.length === 0) {
    box.append(el("p", { class: "muted" }, "Nobody has logged this week yet."));
    return;
  }
  if (gameShowsPlayers()) return;
  // Feet are for the mountain game. A disc golf circle with no game on the page gets the list only.
  if (circle.game !== "disc-golf") box.append(el("p", { class: "muted" }, `${feetText(week.feet)} climbed this week. One set is one step. One rep is one foot.`));
  const known = knownName();
  const rows = [...week.members].sort((a, b) => sameName(b.name, known) - sameName(a.name, known));
  const list = el("ul", { class: "board" });
  for (const m of rows) {
    // A person with a target shows sets of their goal. In a season, a person with no goal has not tested this season yet.
    const text = m.goal > 0 ? `${m.steps} of ${m.goal} sets` : week.season !== null && m.steps === 0 ? "Test due" : plural(m.steps, "set");
    const full = m.goal > 0 ? Math.min(1, m.steps / m.goal) : 0;
    list.append(el(
      "li", {},
      el("span", { class: "who" }, m.name, sameName(m.name, known) ? el("span", { class: "muted you" }, " (you)") : "", medalChip(m.medal)),
      el("span", { class: m.goal > 0 && m.steps >= m.goal ? "climbed good" : "climbed" }, text),
      m.goal > 0 ? el("span", { class: "bar", "aria-hidden": "true" }, el("span", { style: `width: ${Math.round(full * 100)}%` })) : "",
    ));
  }
  // Members with no sets this week are on the list too, so nobody wonders where they went.
  const quiet = (circleData ? circleData.members : []).filter((n) => !week.members.some((m) => sameName(m.name, n)));
  for (const n of quiet) {
    list.append(el("li", {}, el("span", { class: "who" }, n, sameName(n, known) ? el("span", { class: "muted you" }, " (you)") : ""), el("span", { class: "climbed muted" }, "No sets yet")));
  }
  box.append(list);
}

// The mountain of last week, and the mountain of a season that just ended, until the person closes the card.
function renderReveal(weeks, seasons) {
  const box = $("reveal");
  const last = weeks.at(-2);
  const lastSeason = last && last.season !== null ? seasons[last.season - 1] : null;
  // A season that just ended shows its mountain, also if nobody logged in its last week.
  const seasonEnded = Boolean(lastSeason) && lastSeason.complete && last.seasonWeek === SEASON_WEEKS && lastSeason.feet > 0;
  const seenKey = `${REVEAL_KEY}:${circle.id}`;
  if (!last || (last.members.length === 0 && !seasonEnded) || storageGet(seenKey) === String(last.week)) {
    box.hidden = true;
    return;
  }
  const close = el("button", { type: "button", class: "secondary" }, "Got it");
  close.addEventListener("click", () => {
    storageSet(seenKey, String(last.week));
    box.hidden = true;
  });
  // A disc golf circle gets its sets and medals. The mountain heights are for the mountain game.
  if (circle.game === "disc-golf") {
    if (last.members.length === 0) {
      box.hidden = true;
      return;
    }
    box.replaceChildren(
      el("h2", {}, `Last week, together: ${plural(last.steps, "set")}`),
      last.from >= config.medalsFrom ? el("p", {}, medalsText(last) || "No medals last week.") : "",
      close,
    );
    box.hidden = false;
    return;
  }
  const peak = tallestWithin(last.feet, weekly);
  box.replaceChildren(
    el("h2", {}, `Last week: ${feetText(last.feet)}`),
    el("p", {}, ...(peak ? ["Together, you climbed ", ...comparedTo(last.feet, peak), "."] : ["Every foot counts."])),
  );
  if (peak) box.append(el("p", { class: "muted" }, describe(peak)));
  if (seasonEnded) box.append(...seasonLines(lastSeason));
  box.append(close);
  box.hidden = false;
}

// "Nov 23–29" within one month, "Oct 26–Nov 1" across two.
function shortRange(from, to) {
  const a = prettyDate(from);
  const b = prettyDate(to);
  return from.slice(0, 7) === to.slice(0, 7) ? `${a}–${Number(to.slice(8))}` : `${a}–${b}`;
}

// The feet of a finished season, its mountain, and the mountain's description.
function seasonLines(s) {
  const peak = tallestWithin(s.feet, season);
  const lines = [el("p", {}, el("strong", {}, `Season ${s.season}: ${feetText(s.feet)}.`), ...(peak ? [" That is ", ...comparedTo(s.feet, peak), "."] : []))];
  if (peak) lines.push(el("p", { class: "muted" }, describe(peak)));
  return lines;
}

// "Gold: Nick. Bronze: Josh and Ann." for a past week, or "".
function medalsText(week) {
  const parts = [];
  for (const medal of [...(config.medals || [])].reverse()) {
    const names = week.members.filter((m) => m.medal === medal.name).map((m) => m.name);
    if (names.length) parts.push(`${medal.name}: ${listed(names)}.`);
  }
  return parts.join(" ");
}

// The "Past weeks" page: the feet and the mountain of each finished week, and its medals.
function renderHistory(weeks, seasons) {
  const box = $("history");
  box.replaceChildren();
  const past = weeks.slice(0, -1).reverse();
  if (past.length === 0) {
    box.append(el("p", { class: "muted" }, "Finished weeks show up here."));
    return;
  }
  // A disc golf circle gets the sets and medals of each week, with no mountains.
  const discGolf = circle.game === "disc-golf";
  if (!discGolf) {
    for (const s of seasons.filter((x) => x && x.complete).reverse()) {
      box.append(...seasonLines(s));
    }
  }
  // Each season gets a heading row, so a week's label is short enough for a narrow phone.
  const rows = [];
  let lastSeason;
  for (const w of past) {
    // The weeks before season 1 get a heading too, so they do not read as part of the season above them.
    if (w.season !== lastSeason) {
      rows.push(el("tr", { class: "group" }, el("th", { colspan: "3", scope: "colgroup" }, w.season === null ? "Before seasons" : `Season ${w.season}`)));
    }
    lastSeason = w.season;
    const peak = tallestWithin(w.feet, weekly);
    const label = w.season === null ? `Week ${w.week}` : `Week ${w.seasonWeek}`;
    const medals = medalsText(w);
    if (discGolf) {
      rows.push(el(
        "tr", {},
        el("td", {}, label, el("div", { class: "muted nowrap" }, shortRange(w.from, w.to))),
        el("td", { class: "num" }, String(w.steps)),
        el("td", {}, medals || "–"),
      ));
      continue;
    }
    rows.push(el(
      "tr", {},
      el("td", {}, label, el("div", { class: "muted nowrap" }, shortRange(w.from, w.to))),
      el("td", { class: "num" }, w.feet.toLocaleString()),
      el("td", {}, ...(peak ? [mountainLink(peak), ` (${peak.feet.toLocaleString()} ft)`, el("div", { class: "muted" }, describe(peak))] : ["–"]), medals ? el("div", {}, medals) : ""),
    ));
  }
  box.append(discGolf ? table([["Week"], ["Sets", "num"], ["Medals"]], rows) : table([["Week"], ["Feet", "num"], ["Higher than"]], rows));
  // A "–" before medals existed is not a week with no medal.
  if (discGolf && past.at(-1).from < config.medalsFrom) box.append(el("p", { class: "muted" }, `Medals start in the week of ${prettyDate(config.medalsFrom)}.`));
}

// The "How it works" page: what the challenge is, the first three steps, then the rules.
function renderRules() {
  const perTest = Math.round(20 * config.weeklyMultiplier);
  const perSet = Math.round(20 * config.setShare);
  const medals = (config.medals || []).filter((m) => !m.hidden);
  $("how-intro").textContent = "Everyone does pushups at their own level. Each week, your circle plays a game together. Each set you log moves the game.";
  const steps = [
    "Open the invite link that someone in your circle sent you, and type your name.",
    `Do one set of as many good pushups as you can, and log it. Your first set is your max-reps test. It sets your weekly target. A test of 20 gives ${perTest} a week, for example 3 sets of ${perSet} on 5 days.`,
    "Then log each set you do.",
  ];
  const rules = [
    "Any kind of pushup counts, from wall pushups to one-armed. Use the same kind for your test and your sets.",
    "You can be in more than one circle. Each set you log counts in every circle you are in.",
    "Only the weekly total counts. If you miss a set, do an extra one on another day.",
    `Most sets are not max sets. An everyday set is about ${Math.round(config.setShare * 100)}% of your test, so you stop with 2 or 3 reps left.`,
    "Pushups not feeling good? Log a set of something else, for example squats. It counts as one set and adds no pushup reps.",
    "Weeks run Monday to Sunday. A season is 4 weeks. In week 4, do a new test to set your target for the next season. Without a test from week 4 or later, your first set of the new season is your test.",
    "Sunday is max-reps day. A test goes in the Max reps this season table on the Max-reps test page. After a test, you choose once: keep your sets, or set new ones from that test.",
    "The test in week 4, and your first test of a season, always set your target. Retest when you move to a harder kind of pushup.",
    `Medals: ${medals.map((m) => `${m.sets} sets in a week is ${m.name.toLowerCase()}`).join(", ")}.`,
    "Cheer a friend when they log 3 or 5 days in a row, or set a new best. Each moment shows on the main page for 3 days.",
    "The board shows the sets each person added. It does not show reps.",
    "Each time you log a set, it is one set in the game, whatever the number of reps. A target of 3 sets a day for 5 days is 15 sets. The goal of the circle is every target added up, so extra sets cover a friend.",
    // Only the game of the circle on the page. The page does not name the other game.
    ...(circle && circle.game === "disc-golf" ? ["Each set is one throw, and the circle plays the course together."] : []),
    ...(circle && circle.game === "mountain" ? ["One rep is one foot. On Monday, the page shows how high the circle climbed and a mountain of that height. After 4 weeks, it shows a bigger mountain for the season."] : []),
    "Skip two weeks in a row and you leave the board until you log again. No penalty.",
    "Logged the wrong number? Tap Undo right after you log. For an older mistake, open \"Another day\".",
  ];
  $("first-steps").replaceChildren(...steps.map((t) => el("li", {}, t)));
  $("rules").replaceChildren(...rules.map((t) => el("li", {}, t)));
}

// The latest release note, until this person closes it.
function renderWhatsNew() {
  const box = $("whats-new");
  // The note is for the friends from before the release: a circle that started on or after it is new.
  if (storageGet(SEEN_KEY) === whatsNew.date || !circle || circle.start_date >= whatsNew.date) {
    box.hidden = true;
    return;
  }
  box.replaceChildren(
    el("p", { class: "update-tag" }, `Update ${whatsNew.number} · ${dayDate(whatsNew.date)}`),
    el("h2", {}, whatsNew.title || "What's new"),
    ...whatsNew.paragraphs.map((t) => el("p", {}, t)),
    whatsNew.items.length ? el("ul", {}, ...whatsNew.items.map((t) => el("li", {}, t))) : "",
    // Optional: headed lists, for a release with more than one change.
    ...(whatsNew.sections || []).flatMap((s) => [el("h3", {}, s.heading), el("ul", {}, ...s.items.map((t) => el("li", {}, t)))]),
    el("button", { type: "button", id: "close-whats-new", class: whatsNew.button ? "" : "secondary" }, whatsNew.button || "Got it"),
  );
  box.hidden = false;
  $("close-whats-new").addEventListener("click", () => {
    storageSet(SEEN_KEY, whatsNew.date);
    box.hidden = true;
  });
}

// The test page and the "Another day" page.
function renderPages() {
  const known = knownName();
  for (const id of ["test-who", "day-who"]) $(id).textContent = `Logging as ${known}.`;
  const last = summary.lastMaxes[known];
  const kind = testExercise(summary.tests[known] || [], localDate(), config);
  $("test-last").textContent = `${last ? `Last test: ${last.reps} on ${prettyDate(last.date)}.` : "No test yet."} ${kind === BEST_EXERCISE ? "After you save, you choose once: keep your sets, or set new ones from this test." : "This test sets your target, starting today."}`;
  renderTestBoard(known);
  $("take-off").checked = false;
  $("day-submit").textContent = "Log reps";
}

// The max-reps board on the test page: everyone's latest test this season, highest first.
function renderTestBoard(known) {
  const box = $("test-board");
  const rows = testBoard(summary.maxes, localDate(), config);
  box.replaceChildren(el("h3", {}, "Max reps this season"));
  if (rows.length === 0) {
    box.append(el("p", { class: "muted" }, "Nobody has tested this season yet."));
    return;
  }
  const change = (c) => (c === null ? "First test" : c > 0 ? `+${c}` : c === 0 ? "Same" : `${c}`);
  box.append(table(
    [["Name"], ["Max", "num"], ["Change", "num"]],
    rows.map((r) => el(
      "tr", sameName(r.name, known) ? { class: "you" } : {},
      el("td", {}, r.name, sameName(r.name, known) ? el("span", { class: "muted" }, " (you)") : "", el("div", { class: "muted nowrap" }, prettyDate(r.date))),
      el("td", { class: "num" }, String(r.reps)),
      el("td", { class: r.change > 0 ? "num good" : "num" }, change(r.change)),
    )),
  ));
  box.append(el("p", { class: "muted" }, "Each person tests in their own kind of pushup: wall, box, knee or full. Change is from their test before."));
}

// The circle menu: the circles to switch to. The other flows are links to pages.
function renderMenu() {
  $("circle-button").hidden = !circle;
  // With no circle there is no week to show, so "Loading…" goes.
  $("week-label").hidden = !circle;
  if (!circle) return;
  $("circle-button").textContent = circle.name;
  const list = $("circle-list");
  list.replaceChildren();
  list.hidden = circles.length < 2;
  for (const c of circles) {
    const b = el("button", { type: "button", ...(c.id === circle.id ? { "aria-current": "true" } : {}) }, c.name);
    b.addEventListener("click", () => {
      closeMenu();
      if (c.id !== circle.id) switchTo(c.id);
    });
    list.append(el("li", {}, b));
  }
  $("invite-circle").textContent = `"${circle.name}"`;
  const link = siteUrl({ c: circle.invite_code });
  $("invite-text").value = `Join my pushup circle "${circle.name}" on ${config.appName}. Open this link and type your name: ${link}`;
  $("device-link").value = siteUrl({ p: api.token() });
}
function closeMenu() {
  $("circle-menu").hidden = true;
  $("circle-button").setAttribute("aria-expanded", "false");
}

// The pages behind the links. Any other address shows the main page.
const PAGES = ["how", "past", "test", "day", "invite", "new", "device"];
// The pages a person can open with no circle yet.
const OPEN_PAGES = ["new"];
function showPage() {
  closeMenu();
  let page = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : null;
  const joining = !$("page-join").hidden;
  if (!circle && !OPEN_PAGES.includes(page)) page = null;
  if (page === "new" && !canCreate) page = null;
  $("menu-new").hidden = !canCreate;
  $("welcome-new").hidden = !canCreate;
  $("home").hidden = Boolean(page) || !circle;
  $("page-welcome").hidden = Boolean(page) || Boolean(circle) || joining;
  for (const p of PAGES) $(`page-${p}`).hidden = p !== page;
  if (page === "new") $("new-my-name").value ||= knownName() || (circles[0] && circles[0].my_name) || "";
  // A "Copied" line is for the tap that made it, not for the next visit to the page.
  for (const id of ["invite-status", "device-status"]) $(id).textContent = "";
  if (page) $(`page-${page}`).querySelector("h2").focus();
}

// The entries that summarize reads: pushups and swaps. Other exercises stay out.
const pushupEntries = () => (circleData ? circleData.entries.filter((e) => !e.exercise || PUSHUP_EXERCISES.includes(e.exercise) || isSwap(e.exercise)) : []);

function render() {
  renderMenu();
  renderWhatsNew();
  if (!summary) return;
  const weeks = circleWeeks();
  const current = summary.weeks.at(-1);
  if (current) {
    // A season is the person's training cycle, not the circle's, so the header shows only the week (Nick, 2026-12-22).
    // The person's card says when it is retest week.
    $("week-label").textContent = `This week: ${shortRange(current.from, current.to)}`;
  } else {
    const w1 = weekRange(1, config.startDate);
    $("week-label").textContent = `Starts ${dayDate(w1.from)}`;
  }
  // Feet are for the mountain game. A disc golf circle gets its own words (D23).
  $("swap-note").textContent = circle && circle.game === "disc-golf"
    ? "A swap counts as one set, so it is one throw."
    : "A swap counts as one set, so it is one step. It adds no feet.";
  renderRules();
  renderMe();
  renderMoments();
  renderGroup(current);
  renderGame(current);
  renderReveal(weeks, summary.seasons);
  renderHistory(weeks, summary.seasons);
  renderPages();
}

const MESSAGES = {
  name_taken: "That name is already in this circle. If it's you, open your personal link. If not, add your last initial, for example Mike R.",
  bad_name: "Enter a name of 1 to 40 characters.",
  unknown_circle: "This invite link does not work. Ask for a new one.",
  not_allowed: "You can't start a circle yet.",
  unknown_person: "This device has an old link. Open your personal link again.",
  not_a_member: "You are not in this circle.",
  bad_reps: "Enter a whole number, 1 or more.",
  bad_date: "Pick a day that is not in the future.",
};
const message = (err) => MESSAGES[err.message] || err.message;

// Load the circles of the person and the state of the circle on the page.
async function refresh() {
  try {
    if (!api.token()) {
      circles = [];
      circle = null;
    } else {
      circles = await api.myCircles();
      if (!demo) canCreate = await api.canCreate().catch(() => false);
      const want = storageGet(CIRCLE_KEY);
      circle = circles.find((c) => c.id === want) || circles[0] || null;
    }
    if (circle) {
      circleData = await api.circleState(circle.invite_code);
      summary = summarize(pushupEntries(), localDate(), config);
    } else {
      circleData = null;
      summary = null;
    }
    $("error").hidden = true;
    showPage();
    render();
  } catch (err) {
    $("error").textContent = `Could not load: ${message(err)}`;
    $("error").hidden = false;
  }
}

async function switchTo(id) {
  storageSet(CIRCLE_KEY, id);
  lastLogged = null;
  $("form-status").textContent = "";
  if (game && game.controls) game.controls.destroy();
  game = null;
  $("game").replaceChildren();
  await refresh();
}

// Run one write and load again. Returns true if it is saved.
async function run(write, button, status = $("form-status")) {
  button.disabled = true;
  status.textContent = "Saving…";
  try {
    await write();
    await refresh();
    return true;
  } catch (err) {
    status.textContent = err.unconfirmed
      ? "No connection. Your set may not be saved. Tap the button again: it won't count twice."
      : `Not saved: ${message(err)}`;
    return false;
  } finally {
    button.disabled = false;
  }
}

// The entry of the last save that got no reply. Saving the same entry again reuses
// its client id, so the database stores it once (D13).
let pending = null;
function withClientId(entry) {
  const key = JSON.stringify([entry.date, entry.reps, entry.exercise]);
  if (!pending || pending.key !== key) pending = { key, clientId: newClientId() };
  return { ...entry, clientId: pending.clientId };
}
async function save(entry, button) {
  const withId = withClientId(entry);
  const ok = await run(() => api.log(withId), button);
  if (ok) pending = null;
  return ok;
}

// Show the message and put the cursor in the field that has the problem.
function fail(text, id) {
  $("form-status").textContent = text;
  $(id).setAttribute("aria-invalid", "true");
  $(id).focus();
}

// "Logged 13. Undo." The Undo button takes back the entry just logged.
function showLogged(entry, text) {
  lastLogged = entry;
  const undo = el("button", { type: "button", class: "link" }, "Undo");
  undo.addEventListener("click", async () => {
    if (lastLogged !== entry) return;
    lastLogged = null;
    if (await save({ ...entry, reps: -entry.reps }, undo)) $("form-status").textContent = isSwap(entry.exercise) ? "Took the swap back." : `Took off ${entry.reps}.`;
  });
  $("form-status").replaceChildren(`${text} `, undo, ".");
}

// The main form: reps for today, or a swap.
$("log-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const known = knownName();
  const reps = Number($("reps").value);
  $("reps").removeAttribute("aria-invalid");
  const swap = swapChoice();
  if (swap === "") {
    const other = document.querySelector('input[name="swap"][value="other"]').checked;
    return fail(other ? "Type the exercise in the box, or tap Back to pushups." : "Pick what you did instead, or tap Back to pushups.", other ? "swap-other" : "swap-choices");
  }
  if (!Number.isInteger(reps) || reps < 1) return fail("Enter a whole number, 1 or more.", "reps");
  if (swap !== null) {
    // A swap counts as one set and is never a test (D11).
    const entry = { date: localDate(), reps, exercise: `${SWAP}${swap}` };
    if (!(await save(entry, $("submit")))) return;
    $("reps").value = "";
    setSwapMode(false);
    showLogged(entry, `Logged ${reps} ${swap.toLowerCase()}. It counts as 1 set.`);
    return;
  }
  // A person with no test logs their first set as their test.
  const before = summary.lastMaxes[known] || null;
  const entry = { date: localDate(), reps, exercise: exerciseForSet(known, summary.tests, localDate(), config) };
  if (!(await save(entry, $("submit")))) return;
  $("reps").value = "";
  if (entry.exercise === TEST_EXERCISE) {
    // A test has no Undo, as on the test page: a negative test entry would not remove it.
    lastLogged = null;
    $("form-status").textContent = testSaved(reps, before, "Your target starts today. Wrong number? Save a new test on the Max-reps test page.");
  } else {
    showLogged(entry, `Logged ${reps}.`);
  }
});

$("swap-link").addEventListener("click", () => {
  setSwapMode(true);
  document.querySelector('input[name="swap"]').focus();
});
$("swap-cancel").addEventListener("click", () => setSwapMode(false));
for (const r of document.querySelectorAll('input[name="swap"]')) {
  r.addEventListener("change", () => {
    $("swap-other-label").hidden = r.value !== "other" || !r.checked;
    if (r.value === "other" && r.checked) $("swap-other").focus();
    renderMe();
  });
}
$("swap-other").addEventListener("input", renderMe);

// The test page: one max-reps test, dated today. A season test sets the target. A BEST test
// offers one choice: keep the sets, or set new ones from it. Leaving the page keeps the sets.
$("test-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const reps = Number($("test-reps").value);
  $("test-reps").removeAttribute("aria-invalid");
  if (!Number.isInteger(reps) || reps < 1) return fail("Enter a whole number of pushups, 1 or more.", "test-reps");
  const known = knownName();
  const before = summary.lastMaxes[known] || null;
  const exercise = testExercise(summary.tests[known] || [], localDate(), config);
  if (!(await save({ date: localDate(), reps, exercise }, $("test-submit")))) return;
  $("test-reps").value = "";
  lastLogged = null;
  if (exercise === TEST_EXERCISE) {
    $("form-status").textContent = testSaved(reps, before, before ? "Your target changes from today." : "Your target starts today.");
    location.hash = "";
    return;
  }
  offerChoice(known, reps, before);
});

function offerChoice(name, reps, before) {
  const box = $("test-choice");
  const oldSet = summary.setSizes[name];
  const newSet = Math.max(1, Math.round(reps * config.setShare));
  const keepSets = el("button", { type: "button", class: "secondary" }, `Keep my sets (about ${oldSet})`);
  const change = el("button", { type: "button" }, `New sets from this test (about ${newSet})`);
  keepSets.addEventListener("click", () => {
    box.hidden = true;
    $("test-form").hidden = false;
    $("test-last").hidden = false;
    $("form-status").textContent = `Your sets stay at about ${oldSet}.`;
    location.hash = "";
  });
  change.addEventListener("click", async () => {
    keepSets.disabled = true;
    if (!(await save({ date: localDate(), reps, exercise: TARGET_EXERCISE }, change))) {
      keepSets.disabled = false;
      return;
    }
    box.hidden = true;
    $("test-form").hidden = false;
    $("test-last").hidden = false;
    $("form-status").textContent = `Your new sets: about ${newSet}, starting today.`;
    location.hash = "";
  });
  box.replaceChildren(
    el("p", { class: before && reps > before.reps ? "good" : "" }, testSaved(reps, before, "It is in the Max reps this season table.")),
    el("p", {}, "Choose once. You can't change it later. If you leave this page, your sets stay as they are."),
    el("div", { class: "choice" }, change, keepSets),
  );
  $("test-form").hidden = true;
  $("test-last").hidden = true;
  box.hidden = false;
}

// Leaving the test page skips the choice.
window.addEventListener("hashchange", () => {
  if ($("test-choice").hidden) return;
  $("test-choice").hidden = true;
  $("test-last").hidden = false;
  $("test-form").hidden = false;
});

// The "Another day" page: reps for an earlier day, or reps to take off.
$("day-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const typed = Number($("day-reps").value);
  const date = $("date").value;
  for (const id of ["day-reps", "date"]) $(id).removeAttribute("aria-invalid");
  if (!Number.isInteger(typed) || typed < 1) return fail("Enter a whole number of pushups, 1 or more.", "day-reps");
  if (!date) return fail("Pick a day.", "date");
  if (date > localDate()) return fail("That day is in the future.", "date");
  // Phone number pads have no minus key, so the checkbox makes the number negative.
  const reps = $("take-off").checked ? -typed : typed;
  if (reps > 0 && !hasTestFor(summary.tests[knownName()] || [], date, config)) return fail("Log your max-reps test for that season first, on the main page or the Max-reps test page.", "day-reps");
  if (!(await save({ date, reps, exercise: "pushups" }, $("day-submit")))) return;
  $("day-reps").value = "";
  lastLogged = null;
  if (date < circle.start_date) $("form-status").textContent = `Saved, but this circle shows sets from ${prettyDate(circle.start_date)}.`;
  else $("form-status").textContent = reps < 0 ? `Took off ${-reps} for ${prettyDate(date)}.` : `Saved ${reps} for ${prettyDate(date)}.`;
  location.hash = "";
});
$("take-off").addEventListener("change", () => {
  $("day-submit").textContent = $("take-off").checked ? "Take off reps" : "Log reps";
});

// A person who joins or starts a circle in this release is new: the release note is for the friends from before.
function skipWhatsNew() {
  storageSet(SEEN_KEY, whatsNew.date);
  $("whats-new").hidden = true;
}

// The join page: an invite link is the site address plus ?c=<invite_code>.
const inviteCode = params.get("c");
const JOIN_GAME = {
  "disc-golf": "This circle plays disc golf: each set you log is a throw.",
  mountain: "This circle climbs a mountain: each set you log is a step to the summit.",
};
// The join page names the circle and its game before the person joins (D26).
// With no reply, the page keeps its general words and the person can still join.
async function namePreview() {
  try {
    const { name, game } = await api.preview(inviteCode);
    $("join-title").textContent = `You're invited to ${name}`;
    if (JOIN_GAME[game]) {
      $("join-game").textContent = JOIN_GAME[game];
      $("join-game").hidden = false;
    }
  } catch (err) {
    if (err.message !== "unknown_circle") return;
    $("join-title").textContent = "This invite link does not work";
    $("join-intro").textContent = "Ask the person who sent it for a new invite link.";
    $("join-form").hidden = true;
  }
}
async function showJoin() {
  if (!inviteCode) return false;
  if (api.token()) {
    try {
      const mine = await api.myCircles();
      const found = mine.find((c) => c.invite_code === inviteCode);
      if (found) {
        // Already in it: show it, and drop the code from the address.
        storageSet(CIRCLE_KEY, found.id);
        keep.set(api.token());
        return false;
      }
      // A known person joins with one tap: the name of their newest circle is filled in.
      const name = mine.length ? mine.at(-1).my_name : "";
      $("join-name").value = name;
      if (name) $("join-intro").textContent = `Join as ${name}, or change the name for this circle. Your sets count in every circle you are in.`;
    } catch { /* an old token: join as a new person */ }
  }
  await namePreview();
  $("page-join").hidden = false;
  $("page-welcome").hidden = true;
  $("week-label").hidden = true;
  return true;
}
$("join-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = $("join-status");
  const name = $("join-name").value.trim();
  $("join-name").removeAttribute("aria-invalid");
  if (!name) {
    status.textContent = "Enter your name.";
    $("join-name").setAttribute("aria-invalid", "true");
    $("join-name").focus();
    return;
  }
  $("join-submit").disabled = true;
  status.textContent = "Joining…";
  try {
    let reply;
    try {
      reply = await api.join(inviteCode, name);
    } catch (err) {
      // An old token on this device: join as a new person.
      if (err.message !== "unknown_person") throw err;
      storageSet(TOKEN_KEY, "");
      reply = await api.join(inviteCode, name);
    }
    storageSet(CIRCLE_KEY, reply.circle_id);
    skipWhatsNew();
    $("page-join").hidden = true;
    status.textContent = "";
    await refresh();
  } catch (err) {
    status.textContent = message(err);
    $("join-name").setAttribute("aria-invalid", "true");
  } finally {
    $("join-submit").disabled = false;
  }
});

// The new circle form.
$("new-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = $("new-status");
  const name = $("new-circle-name").value.trim();
  const myName = $("new-my-name").value.trim();
  const picked = document.querySelector('input[name="game"]:checked').value;
  if (!name || !myName) {
    status.textContent = "Enter a name for the circle and your name.";
    return;
  }
  $("new-submit").disabled = true;
  status.textContent = "Starting…";
  try {
    const reply = await api.createCircle(name, picked, myName);
    storageSet(CIRCLE_KEY, reply.circle.id);
    skipWhatsNew();
    $("new-circle-name").value = "";
    status.textContent = "";
    $("page-join").hidden = true;
    await refresh();
    location.hash = "#invite";
  } catch (err) {
    status.textContent = `Not started: ${message(err)}`;
  } finally {
    $("new-submit").disabled = false;
  }
});

// Copy a text, or select it so the person can copy it.
async function copy(textarea, status, done) {
  try {
    await navigator.clipboard.writeText(textarea.value);
    status.textContent = done;
  } catch {
    textarea.focus();
    textarea.select();
    status.textContent = "Selected. Copy it with your device's Copy command.";
  }
}
$("invite-copy").addEventListener("click", () => copy($("invite-text"), $("invite-status"), "Copied. Paste it into a text."));
$("device-copy").addEventListener("click", () => copy($("device-link"), $("device-status"), "Copied. Open it on the other device."));

$("circle-button").addEventListener("click", () => {
  const open = $("circle-menu").hidden;
  $("circle-menu").hidden = !open;
  $("circle-button").setAttribute("aria-expanded", String(open));
});

$("demo-banner").hidden = !demo;
$("clear-demo").addEventListener("click", () => {
  try { localStorage.removeItem(DEMO_KEY); } catch { /* nothing stored */ }
  location.reload();
});
// With a seed file, the banner gets one button for each test person.
if (demo && demoSeed) {
  const people = memory.state.memberships;
  const buttons = (demoSeed.profiles || []).map((p) => {
    const button = el("button", { type: "button", class: "secondary", style: "margin: 0 6px 6px 0" }, p.label);
    button.addEventListener("click", () => {
      const m = people.find((x) => sameName(x.name, p.name));
      const person = m && memory.state.people.find((x) => x.id === m.person_id);
      if (!person) {
        $("form-status").textContent = `${p.name} has no entries in the demo.`;
        return;
      }
      keep.set(person.token);
      storageSet(CIRCLE_KEY, "demo");
      lastLogged = null;
      $("form-status").textContent = "";
      refresh();
    });
    return button;
  });
  $("demo-banner").append(el("p", {}, "This preview starts from a copy of the real log. View the page as:"), el("p", {}, ...buttons));
}
if (todayOverride) $("demo-banner").append(el("p", {}, `Showing the page as of ${dayDate(todayOverride)}.`));

// A visitor who used the page before 1.0 has an old name and no token.
$("welcome-moved").hidden = Boolean(api.token()) || !storageGet(OLD_NAME_KEY);
// That visitor needs their personal link, not an invite, so the invite line goes.
$("welcome-join").hidden = !$("welcome-moved").hidden;

// A token from storage goes into the address too (D19), so a Home Screen icon added now opens with it.
if (!demo && api.token() && !params.get("p") && !params.get("c")) keep.set(api.token());

document.title = config.appName;
$("app-name").textContent = config.appName;
window.addEventListener("hashchange", showPage);
// The page is for an earlier day, so it starts at yesterday.
$("date").value = isoDaysAgo(1);
$("date").max = localDate();
renderRules();
renderWhatsNew();
if (!(await showJoin())) {
  showPage();
  refresh();
} else {
  showPage();
}
