import { config } from "./config.js?v=2026-12-21";
import { summarize, weekRange, daysBetween, tallestWithin, describe, TEST_EXERCISE, SEASON_WEEKS, exerciseForSet, hasTestFor, testBoard, testExercise, moments, everyoneDays, cheersIn, cheerExercise, listed, BEST_EXERCISE, TARGET_EXERCISE, PUSHUP_EXERCISES } from "./challenge.js?v=2026-12-21";
import { weekly, season } from "./heights.js?v=2026-12-21";
import { whatsNew } from "./whats-new.js?v=2026-12-21";

const $ = (id) => document.getElementById(id);
const NAME_KEY = "pushup-challenge:name";
const DEMO_KEY = "pushup-challenge:demo-entries";
const SEEN_KEY = "pushup-challenge:whats-new-seen";
const REVEAL_KEY = "pushup-challenge:reveal-seen";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const params = new URLSearchParams(location.search);
// Demo mode only: ?today=YYYY-MM-DD shows the page as it will look on that day.
const todayOverride = !config.scriptUrl && ISO_DAY.test(params.get("today") || "") ? params.get("today") : null;

function now() {
  if (!todayOverride) return new Date();
  const [y, m, d] = todayOverride.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Demo mode: the preview script can put a demo-seed.json file next to the page.
// It holds the starting entries, the real start dates and the test people to view the page as.
let demoSeed = null;
if (!config.scriptUrl) {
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

// Data access: the Google Apps Script web app, or this browser in demo mode.
const store = config.scriptUrl
  ? {
      async list() {
        const res = await fetch(config.scriptUrl);
        const body = await res.json();
        if (!body.ok) throw new Error(body.error || "Could not load entries.");
        return body.entries;
      },
      async add(entry) {
        // text/plain keeps the browser from sending a preflight request,
        // which Apps Script does not answer.
        let body;
        try {
          const res = await fetch(config.scriptUrl, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(entry),
          });
          body = await res.json();
        } catch {
          // No readable reply. The entry may still have reached the sheet.
          throw Object.assign(new Error("No reply from the server."), { unconfirmed: true });
        }
        if (!body.ok) throw new Error(body.error || "Could not save.");
      },
    }
  : {
      async list() {
        const stored = storageGet(DEMO_KEY);
        if (stored === null && demoSeed) {
          storageSet(DEMO_KEY, JSON.stringify(demoSeed.entries));
          return demoSeed.entries;
        }
        try { return JSON.parse(stored || "[]"); } catch { return []; }
      },
      async add(entry) {
        const all = await this.list();
        all.push(entry);
        storageSet(DEMO_KEY, JSON.stringify(all));
      },
    };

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

const NEW_NAME = "__new__";
let currentName = storageGet(NAME_KEY) || "";
// The summary from the last successful load, or null.
let summary = null;
// The entries from the last successful load, or null if the last load failed.
let lastEntries = null;
// The entry that the Undo button takes back, or null.
let lastLogged = null;

// The chosen person, spelled as on the board, or null for a new person.
function knownName() {
  if (!summary || !currentName) return null;
  return summary.names.find((n) => n.toLowerCase() === currentName.toLowerCase()) || null;
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isoDaysAgo = (n) => { const d = now(); d.setDate(d.getDate() - n); return localDate(d); };
// A moment shows, and can be cheered, on its day and the 2 days after.
const MOMENT_DAYS = 3;
const momentLabel = (m) => (m.kind === "best" ? "new best" : `${m.kind === "streak5" ? 5 : 3} days in a row`);
function momentText(m, you) {
  const who = you ? "You" : m.name;
  return m.kind === "best" ? `${who} set a new best: ${m.reps}, up ${m.gain}` : `${who} logged ${momentLabel(m)}`;
}
const allCheers = () => (lastEntries ? cheersIn(lastEntries) : []);

// The "On the climb" card: moments from the last 3 days, each with a Cheer button,
// and the days everyone on the board logged. Hidden when there is none.
function renderMoments() {
  const box = $("moments-body");
  box.replaceChildren();
  const today = localDate();
  const from = isoDaysAgo(MOMENT_DAYS - 1);
  const week = summary.weeks.at(-1);
  const names = week ? week.members.map((m) => m.name) : [];
  const list = moments(summary.loggedDays, summary.maxes, from, today).reverse();
  const group = everyoneDays(names, summary.loggedDays, from, today).reverse();
  $("moments").hidden = list.length === 0 && group.length === 0;
  const known = knownName();
  const cheers = allCheers();
  for (const d of group) box.append(el("p", { class: "good" }, d === today ? "Everyone on the board logged today." : `Everyone on the board logged on ${dayDate(d)}.`));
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
        if (await save({ name: known, date: today, reps: 1, exercise: cheerExercise(m) }, button)) $("form-status").textContent = `You cheered ${m.name}.`;
      });
      li.append(button);
    }
    if (by.length) li.append(el("span", { class: "muted by" }, `Cheered by ${listed(by)}`));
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

// The card for the person: who they are, where they are, and the form to log today.
function renderMe() {
  const today = localDate();
  const known = knownName();
  const head = $("me-head");
  head.replaceChildren();
  $("who").hidden = Boolean(known);
  $("switch-name").hidden = !known;
  $("new-name").required = !known;
  let button = "Log reps";
  $("reps-label").textContent = "Pushups today";

  // A person with no test logs one set of as many pushups as they can. It is their test.
  const testFirst = [
    el("p", {}, "Your first set is your max-reps test: one set of as many good pushups as you can. It sets your weekly target."),
    el("p", { class: "muted" }, "Use the kind of pushup you will train in: wall, box, knee or full."),
  ];

  if (!known) {
    head.append(el("h2", {}, "Start here"), ...testFirst);
    $("reps-label").textContent = "Pushups in one set";
    $("submit").textContent = "Save my test";
    return;
  }

  const days = summary.loggedDays[known] || [];
  const loggedToday = days.includes(today);
  const before = days.filter((d) => d < today).at(-1);
  const back = Boolean(before) && daysBetween(before, today) >= config.comebackAfterDays;
  const week = summary.weeks.at(-1);
  const m = week ? week.members.find((x) => x.name === known) : null;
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
      body.push(...testFirst);
    }
    $("reps-label").textContent = "Pushups in one set";
    button = "Save my test";
  } else {
    title = loggedToday ? `You showed up today, ${known}` : `Hi, ${known}`;
    const reps = m ? m.reps : 0;
    const size = summary.setSizes[known];
    body.push(el("p", { class: "muted" },
      m && m.target !== null ? `${reps.toLocaleString()} of ${m.target.toLocaleString()} reps this week, ${m.steps} of ${m.goal} steps.` : `${reps.toLocaleString()} reps this week.`,
      size ? ` Your sets: about ${size}, one step each.` : ""));
    const testedToday = (summary.maxes[known] || []).some((t) => t.date === today);
    if (now().getDay() === 0 && !testedToday && !(week && week.seasonWeek === SEASON_WEEKS)) {
      body.push(el("p", {}, "It's Sunday, max-reps day. ", el("a", { href: "#test" }, "Do a max-reps test"), " if you want to. It goes on the leaderboard."));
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

  if (back) {
    // The first day back after days off gets a welcome, not a mark on the board.
    head.append(el("div", { class: "welcome" },
      el("h2", {}, `Welcome back, ${known}`),
      el("p", {}, loggedToday ? "You showed up today." : testedThisSeason ? "Any pushups today count." : "Start with your test.")));
    head.append(...body);
  } else {
    head.append(el("h2", {}, title), ...body);
  }
  $("submit").textContent = button;
}

// The name list for a person the page does not know yet.
function renderNameSelect() {
  const select = $("name-select");
  select.replaceChildren(
    el("option", { value: NEW_NAME }, "I'm new"),
    ...summary.names.map((n) => el("option", { value: n }, n)),
  );
  select.value = NEW_NAME;
}

// The mountain: the climber moves up the left side as the group adds steps.
function mountain(week) {
  const f = week.maxSteps ? Math.min(1, week.steps / week.maxSteps) : 0;
  const base = [14, 108];
  const top = [226, 16];
  const at = [base[0] + (top[0] - base[0]) * f, base[1] + (top[1] - base[1]) * f];
  const ns = "http://www.w3.org/2000/svg";
  const node = (tag, attrs) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const svg = node("svg", { viewBox: "0 0 320 120", class: "mountain", role: "img", "aria-label": `The group is at ${week.steps} of ${week.maxSteps} steps to the summit.` });
  svg.append(
    node("polygon", { points: `${base} ${top} 306,108`, class: "rock" }),
    node("line", { x1: top[0], y1: top[1], x2: top[0], y2: top[1] - 12, class: "pole" }),
    node("polygon", { points: `${top[0]},${top[1] - 12} ${top[0] + 12},${top[1] - 8} ${top[0]},${top[1] - 4}`, class: f >= 1 ? "flag reached" : "flag" }),
    node("line", { x1: base[0], y1: base[1], x2: top[0], y2: top[1], class: "trail" }),
    node("line", { x1: base[0], y1: base[1], x2: at[0], y2: at[1], class: "climbed" }),
    node("circle", { cx: at[0], cy: at[1], r: 7, class: "climber" }),
  );
  return svg;
}

// The card for the group: the climb, then one row for each person with the steps they added.
function renderGroup(week) {
  const box = $("group-body");
  box.replaceChildren();
  if (!week || week.members.length === 0) {
    box.append(el("p", { class: "muted" }, "Nobody has logged this week yet."));
    return;
  }
  const summit = week.maxSteps > 0 && week.steps >= week.maxSteps;
  const climb = week.maxSteps > 0 ? `${week.steps} of ${week.maxSteps} steps to the summit.` : `${week.steps} ${week.steps === 1 ? "step" : "steps"} so far.`;
  box.append(
    mountain(week),
    el("p", { class: summit ? "good" : "" }, summit ? `Summit reached: ${week.steps} of ${week.maxSteps} steps.` : climb),
    el("p", { class: "muted" }, `${feetText(week.feet)} climbed this week. One set is one step. One rep is one foot.`),
  );
  const known = knownName();
  const rows = [...week.members].sort((a, b) => (b.name === known) - (a.name === known));
  const list = el("ul", { class: "board" });
  for (const m of rows) {
    const unit = m.steps === 1 ? "step" : "steps";
    // A person with a target shows steps of their goal. Before seasons, a person shows the steps they added.
    // In a season, a person with no goal has not tested this season yet.
    const text = m.goal > 0 ? `${m.steps} of ${m.goal} steps` : week.season !== null ? "Test due" : `${m.steps} ${unit}`;
    const full = m.goal > 0 ? Math.min(1, m.steps / m.goal) : 0;
    list.append(el(
      "li", {},
      el("span", { class: "who" }, m.name, m.name === known ? el("span", { class: "muted you" }, " (you)") : ""),
      el("span", { class: m.goal > 0 && m.steps >= m.goal ? "climbed good" : "climbed" }, text),
      m.goal > 0 ? el("span", { class: "bar", "aria-hidden": "true" }, el("span", { style: `width: ${Math.round(full * 100)}%` })) : "",
    ));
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
  if (!last || (last.members.length === 0 && !seasonEnded) || storageGet(REVEAL_KEY) === String(last.week)) {
    box.hidden = true;
    return;
  }
  const peak = tallestWithin(last.feet, weekly);
  box.replaceChildren(
    el("h2", {}, `Last week: ${feetText(last.feet)}`),
    el("p", {}, ...(peak ? ["Together, you climbed ", ...comparedTo(last.feet, peak), "."] : ["Every foot counts."])),
  );
  if (peak) box.append(el("p", { class: "muted" }, describe(peak)));
  if (seasonEnded) box.append(...seasonLines(lastSeason));
  const close = el("button", { type: "button", class: "secondary" }, "Got it");
  close.addEventListener("click", () => {
    storageSet(REVEAL_KEY, String(last.week));
    box.hidden = true;
  });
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

// The "Past weeks" page: the feet and the mountain of each finished week.
function renderHistory(weeks, seasons) {
  const box = $("history");
  box.replaceChildren();
  const past = weeks.slice(0, -1).reverse();
  if (past.length === 0) {
    box.append(el("p", { class: "muted" }, "Finished weeks show up here."));
    return;
  }
  for (const s of seasons.filter((x) => x && x.complete).reverse()) {
    box.append(...seasonLines(s));
  }
  // Each season gets a heading row, so a week's label is short enough for a narrow phone.
  const rows = [];
  let lastSeason;
  for (const w of past) {
    if (w.season !== null && w.season !== lastSeason) {
      rows.push(el("tr", { class: "group" }, el("th", { colspan: "3", scope: "colgroup" }, `Season ${w.season}`)));
    }
    lastSeason = w.season;
    const peak = tallestWithin(w.feet, weekly);
    const label = w.season === null ? `Week ${w.week}` : `Week ${w.seasonWeek}`;
    rows.push(el(
      "tr", {},
      el("td", {}, label, el("div", { class: "muted nowrap" }, shortRange(w.from, w.to))),
      el("td", { class: "num" }, w.feet.toLocaleString()),
      el("td", {}, ...(peak ? [mountainLink(peak), ` (${peak.feet.toLocaleString()} ft)`, el("div", { class: "muted" }, describe(peak))] : ["–"])),
    ));
  }
  box.append(table([["Week"], ["Feet", "num"], ["Higher than"]], rows));
}

// The "How it works" page: what the challenge is, the first three steps, then the rules.
function renderRules() {
  const perTest = Math.round(20 * config.weeklyMultiplier);
  const perSet = Math.round(20 * config.setShare);
  $("how-intro").textContent = "Everyone does pushups at their own level. Each week, the group climbs a mountain together.";
  const steps = [
    "Choose your name. If you are not on the list, choose \"I'm new\".",
    `Do one set of as many good pushups as you can, and log it. Your first set is your max-reps test. It sets your weekly target. A test of 20 gives ${perTest} a week, for example 3 sets of ${perSet} on 5 days.`,
    "Then log each set you do.",
  ];
  const rules = [
    "Any kind of pushup counts, from wall pushups to one-armed. Use the same kind for your test and your sets.",
    "Only the weekly total counts. If you miss a set, do an extra one on another day.",
    `Most sets are not max sets. An everyday set is about ${Math.round(config.setShare * 100)}% of your test, so you stop with 2 or 3 reps left.`,
    "Weeks run Monday to Sunday. A season is 4 weeks. In week 4, do a new test to set your target for the next season. Without a test from week 4 or later, your first set of the new season is your test.",
    "Sunday is max-reps day. A test goes on the leaderboard on the Max-reps test page. After a test, you choose once: keep your sets, or set new ones from that test.",
    "The test in week 4, and your first test of a season, always set your target. Retest when you move to a harder kind of pushup.",
    "Cheer a friend when they log 3 or 5 days in a row, or set a new best. Each moment shows on the main page for 3 days.",
    "The board shows the steps each person added to the climb. It does not show reps.",
    "The climb: each set at your set size is one step, and reps add up over the week. A target of 3 sets a day for 5 days is 15 steps. Before your test, each day you log is 3 steps. The summit is every target added up, so extra sets cover a friend.",
    "One rep is one foot. On Monday, the page shows how high the group climbed and a mountain of that height. After 4 weeks, it shows a bigger mountain for the season.",
    "Skip two weeks in a row and you leave the climb until you log again. No penalty.",
    "Logged the wrong number? Tap Undo right after you log. For an older mistake, open \"Another day\".",
  ];
  $("first-steps").replaceChildren(...steps.map((t) => el("li", {}, t)));
  $("rules").replaceChildren(...rules.map((t) => el("li", {}, t)));
}

// The latest release note, until this person closes it.
function renderWhatsNew() {
  const box = $("whats-new");
  if (storageGet(SEEN_KEY) === whatsNew.date) {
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

// The test page and the "Another day" page need a person with a name on the board.
function renderPages() {
  const known = knownName();
  for (const id of ["test-form", "day-form"]) $(id).hidden = !known;
  for (const id of ["test-who", "day-who"]) {
    $(id).textContent = known ? `Logging as ${known}.` : "First log a day on the main page, or choose your name there.";
  }
  const last = known ? summary.lastMaxes[known] : null;
  const kind = known ? testExercise(summary.tests[known] || [], localDate(), config) : TEST_EXERCISE;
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
      "tr", r.name === known ? { class: "you" } : {},
      el("td", {}, r.name, r.name === known ? el("span", { class: "muted" }, " (you)") : "", el("div", { class: "muted nowrap" }, prettyDate(r.date))),
      el("td", { class: "num" }, String(r.reps)),
      el("td", { class: r.change > 0 ? "num good" : "num" }, change(r.change)),
    )),
  ));
  box.append(el("p", { class: "muted" }, "Each person tests in their own kind of pushup: wall, box, knee or full. Change is from their test before."));
}

// The second mountain, on the #bridges page. Only the link under the group climb leads to it.
// Its sets do not count on the pushup mountain. One set is one step.
const BRIDGES = "glute-bridges";
const BRIDGES_SUMMIT = 15; // 3 sets a day, 5 days a week
function renderBridges(week) {
  const box = $("bridges-body");
  box.replaceChildren();
  const known = knownName();
  $("bridges-form").hidden = !known;
  $("bridges-who").textContent = known ? `Logging as ${known}.` : "First log a day on the main page, or choose your name there.";
  if (!week || !lastEntries) return;
  // An entry with negative reps takes a set back.
  const sets = new Map();
  for (const e of lastEntries) {
    if (e.exercise !== BRIDGES || e.date < week.from || e.date > week.to) continue;
    const n = String(e.name || "").trim();
    if (n) sets.set(n, (sets.get(n) || 0) + Math.sign(Number(e.reps) || 0));
  }
  const people = [...sets].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const steps = people.reduce((t, [, n]) => t + n, 0);
  box.append(
    mountain({ steps, maxSteps: BRIDGES_SUMMIT }),
    el("p", { class: steps >= BRIDGES_SUMMIT ? "good" : "" }, steps >= BRIDGES_SUMMIT ? `Summit reached: ${steps} of ${BRIDGES_SUMMIT} steps.` : `${steps} of ${BRIDGES_SUMMIT} steps to the summit this week.`),
    el("p", { class: "muted" }, "One set is one step."),
  );
  if (people.length) {
    box.append(el("ul", { class: "board" }, ...people.map(([n, s]) => el("li", {},
      el("span", { class: "who" }, n, n === known ? el("span", { class: "muted you" }, " (you)") : ""),
      el("span", { class: "climbed" }, `${s} ${s === 1 ? "set" : "sets"}`)))));
  }
}

// The pages behind the links: #how, #past, #test, #day and #bridges. Any other address shows the main page.
const PAGES = ["how", "past", "test", "day", "bridges"];
function showPage() {
  const page = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : null;
  $("home").hidden = Boolean(page);
  for (const p of PAGES) $(`page-${p}`).hidden = p !== page;
  if (page) $(`page-${page}`).querySelector("h2").focus();
}

function render() {
  if (!summary) return;
  const current = summary.weeks.at(-1);
  if (current) {
    const which = current.season === null ? `Week ${current.week}` : `Season ${current.season}, week ${current.seasonWeek} of ${SEASON_WEEKS}`;
    $("week-label").textContent = `${which} · ${dayDate(current.from)} to ${dayDate(current.to)}`;
  } else {
    const w1 = weekRange(1, config.startDate);
    $("week-label").textContent = `Starts ${dayDate(w1.from)}`;
  }
  if (!knownName()) renderNameSelect();
  renderMe();
  renderMoments();
  renderGroup(current);
  renderReveal(summary.weeks, summary.seasons);
  renderHistory(summary.weeks, summary.seasons);
  renderPages();
  renderBridges(current);
}

async function refresh() {
  try {
    const entries = await store.list();
    lastEntries = entries;
    const pushups = entries.filter((e) => !e.exercise || PUSHUP_EXERCISES.includes(e.exercise));
    summary = summarize(pushups, localDate(), config);
    $("error").hidden = true;
    render();
  } catch (err) {
    lastEntries = null;
    $("error").textContent = `Could not load the log: ${err.message}`;
    $("error").hidden = false;
  }
}

// After a save with no reply: check whether the entry reached the log anyway.
async function landed(entry) {
  if (!lastEntries) return false;
  const same = (e) => e.name === entry.name && e.date === entry.date && e.reps === entry.reps && (e.exercise || "pushups") === (entry.exercise || "pushups");
  const before = lastEntries.filter(same).length;
  try {
    return (await store.list()).filter(same).length > before;
  } catch {
    return false;
  }
}

// Save one entry and load the log again. Returns true if the entry is in the log.
async function save(entry, button) {
  const status = $("form-status");
  button.disabled = true;
  status.textContent = "Saving…";
  try {
    try {
      await store.add(entry);
    } catch (err) {
      if (!err.unconfirmed || !(await landed(entry))) throw err;
    }
    currentName = entry.name;
    storageSet(NAME_KEY, currentName);
    await refresh();
    return true;
  } catch (err) {
    status.textContent = err.unconfirmed
      ? "Couldn't confirm your reps were saved. Refresh the page and check the board before you log them again."
      : `Not saved: ${err.message}`;
    return false;
  } finally {
    button.disabled = false;
  }
}

// Show the message and put the cursor in the field that has the problem.
function fail(message, id) {
  $("form-status").textContent = message;
  $(id).setAttribute("aria-invalid", "true");
  $(id).focus();
}

// "Logged 13. Undo." The Undo button takes back the entry just logged.
function showLogged(entry) {
  lastLogged = entry;
  const undo = el("button", { type: "button", class: "link" }, "Undo");
  undo.addEventListener("click", async () => {
    if (lastLogged !== entry) return;
    lastLogged = null;
    if (await save({ ...entry, reps: -entry.reps }, undo)) $("form-status").textContent = `Took off ${entry.reps}.`;
  });
  $("form-status").replaceChildren(`Logged ${entry.reps}. `, undo, ".");
}

// The main form: reps for today.
$("log-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const known = knownName();
  const picked = $("new-name").value.trim();
  const reps = Number($("reps").value);
  for (const id of ["new-name", "reps"]) $(id).removeAttribute("aria-invalid");
  if (!known && !picked) return fail("Enter your name.", "new-name");
  // A new name that is already on the board would add reps to that person's row.
  const taken = known ? null : summary && summary.names.find((n) => n.toLowerCase() === picked.toLowerCase());
  if (taken) return fail(`${taken} is already in the challenge. If that's you, pick your name from the list. If not, add your last initial, for example ${taken} R.`, "new-name");
  if (!Number.isInteger(reps) || reps < 1) return fail("Enter a whole number of pushups, 1 or more.", "reps");
  // A person with no test logs their first set as their test.
  const before = known && summary ? summary.lastMaxes[known] : null;
  const entry = { name: known || picked, date: localDate(), reps, exercise: exerciseForSet(known || picked, summary ? summary.tests : {}, localDate(), config) };
  if (!(await save(entry, $("submit")))) return;
  $("reps").value = "";
  $("new-name").value = "";
  if (entry.exercise === TEST_EXERCISE) {
    // A test has no Undo, as on the test page: a negative test entry would not remove it.
    lastLogged = null;
    $("form-status").textContent = testSaved(reps, before, "Your target starts today. Wrong number? Save a new test on the Max-reps test page.");
  } else {
    showLogged(entry);
  }
});

// The test page: one max-reps test, dated today. A season test sets the target. A BEST test
// offers one choice: keep the sets, or set new ones from it. Leaving the page keeps the sets.
$("test-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const reps = Number($("test-reps").value);
  $("test-reps").removeAttribute("aria-invalid");
  if (!Number.isInteger(reps) || reps < 1) return fail("Enter a whole number of pushups, 1 or more.", "test-reps");
  const known = knownName();
  const before = summary ? summary.lastMaxes[known] : null;
  const exercise = testExercise(summary ? summary.tests[known] || [] : [], localDate(), config);
  if (!(await save({ name: known, date: localDate(), reps, exercise }, $("test-submit")))) return;
  $("test-reps").value = "";
  lastLogged = null;
  if (exercise === TEST_EXERCISE) {
    $("form-status").textContent = testSaved(reps, before, "Your target changes from today.");
    location.hash = "";
    return;
  }
  offerChoice(known, reps, before);
});

function offerChoice(name, reps, before) {
  const box = $("test-choice");
  const oldSet = summary.setSizes[name];
  const newSet = Math.max(1, Math.round(reps * config.setShare));
  const keep = el("button", { type: "button", class: "secondary" }, `Keep my sets (about ${oldSet})`);
  const change = el("button", { type: "button" }, `New sets from this test (about ${newSet})`);
  keep.addEventListener("click", () => {
    box.hidden = true;
    $("test-last").hidden = false;
    $("form-status").textContent = `Your sets stay at about ${oldSet}.`;
    location.hash = "";
  });
  change.addEventListener("click", async () => {
    keep.disabled = true;
    if (!(await save({ name, date: localDate(), reps, exercise: TARGET_EXERCISE }, change))) {
      keep.disabled = false;
      return;
    }
    box.hidden = true;
    $("test-last").hidden = false;
    $("form-status").textContent = `Your new sets: about ${newSet}, starting today.`;
    location.hash = "";
  });
  box.replaceChildren(
    el("p", { class: before && reps > before.reps ? "good" : "" }, testSaved(reps, before, "It's on the leaderboard.")),
    el("p", {}, "Choose once. You can't change it later. If you leave this page, your sets stay as they are."),
    el("div", { class: "choice" }, change, keep),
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
  $("test-form").hidden = !knownName();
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
  if (!(await save({ name: knownName(), date, reps, exercise: "pushups" }, $("day-submit")))) return;
  $("day-reps").value = "";
  lastLogged = null;
  if (date < config.startDate) $("form-status").textContent = `Saved, but reps before ${prettyDate(config.startDate)} do not count.`;
  else $("form-status").textContent = reps < 0 ? `Took off ${-reps} for ${prettyDate(date)}.` : `Saved ${reps} for ${prettyDate(date)}.`;
  location.hash = "";
});
// The #bridges page: one set of glute bridges, dated today.
$("bridges-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const reps = Number($("bridges-reps").value);
  const status = $("bridges-status");
  $("bridges-reps").removeAttribute("aria-invalid");
  if (!Number.isInteger(reps) || reps < 1) {
    status.textContent = "Enter a whole number of glute bridges, 1 or more.";
    $("bridges-reps").setAttribute("aria-invalid", "true");
    $("bridges-reps").focus();
    return;
  }
  if (!(await save({ name: knownName(), date: localDate(), reps, exercise: BRIDGES }, $("bridges-submit")))) {
    status.textContent = $("form-status").textContent;
    return;
  }
  $("bridges-reps").value = "";
  $("form-status").textContent = "";
  status.textContent = `Logged a set of ${reps}: 1 step up.`;
});
$("take-off").addEventListener("change", () => {
  $("day-submit").textContent = $("take-off").checked ? "Take off reps" : "Log reps";
});

function choose(name) {
  currentName = name;
  storageSet(NAME_KEY, name);
  lastLogged = null;
  $("form-status").textContent = "";
  render();
}
$("name-select").addEventListener("change", () => {
  if ($("name-select").value !== NEW_NAME) choose($("name-select").value);
});
$("switch-name").addEventListener("click", () => choose(""));

$("demo-banner").hidden = Boolean(config.scriptUrl);
$("clear-demo").addEventListener("click", () => {
  try { localStorage.removeItem(DEMO_KEY); } catch { /* nothing stored */ }
  $("form-status").textContent = demoSeed ? "Demo entries reset to the starting copy." : "Demo entries cleared.";
  refresh();
});
// With a seed file, the banner gets one button for each test person.
if (demoSeed) {
  const buttons = demoSeed.profiles.map((p) => {
    const button = el("button", { type: "button", class: "secondary", style: "margin: 0 6px 6px 0" }, p.label);
    button.addEventListener("click", () => choose(p.name));
    return button;
  });
  $("demo-banner").append(el("p", {}, "This preview starts from a copy of the real log. View the page as:"), el("p", {}, ...buttons));
}
if (todayOverride) $("demo-banner").append(el("p", {}, `Showing the page as of ${dayDate(todayOverride)}.`));

window.addEventListener("hashchange", showPage);
$("date").value = localDate();
$("date").max = localDate();
renderRules();
renderWhatsNew();
showPage();
refresh();
