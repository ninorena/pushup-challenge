// The challenge rules. Pure functions, no DOM, so they run in the browser and in tests.

const DAY_MS = 24 * 60 * 60 * 1000;
export const SEASON_WEEKS = 4;
export const TEST_EXERCISE = "pushups-max";
// A test that is not the season's test: it counts as reps and goes on the leaderboard,
// and the person chooses once whether it sets new sets (see testExercise).
export const BEST_EXERCISE = "pushups-best";
// Saved when a person chooses new sets from a BEST test, with that test's reps.
// It sets the target like a test and adds no reps.
export const TARGET_EXERCISE = "pushups-target";
// The entries that belong to the pushup climb. An entry with no exercise is pushups.
export const PUSHUP_EXERCISES = ["pushups", TEST_EXERCISE, BEST_EXERCISE, TARGET_EXERCISE];
// A swap: a set of another exercise in place of a pushup set, saved as "swap:<exercise>".
// It counts as 1 set, adds no feet and no reps to the target, and is never a test (D11).
export const SWAP = "swap:";
export const isSwap = (exercise) => String(exercise || "").startsWith(SWAP);
// The climb: one set is one step. A starter day is this many steps: the suggested sets for a day.
// Starters are people from before every first set became a test. Their past weeks keep these steps.
export const STARTER_DAY_STEPS = 3;

function utcDay(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function isoDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function daysBetween(a, b) {
  return Math.round((utcDay(b) - utcDay(a)) / DAY_MS);
}

// Week 1 is the 7 days starting on the challenge start date.
export function weekOf(dateStr, startDate) {
  return Math.floor((utcDay(dateStr) - utcDay(startDate)) / DAY_MS / 7) + 1;
}

export function weekRange(week, startDate) {
  const first = utcDay(startDate) + (week - 1) * 7 * DAY_MS;
  return { from: isoDate(first), to: isoDate(first + 6 * DAY_MS) };
}

// Seasons are 4 weeks long, counted from seasonStart.
// Returns { season, week } with week 1 to 4, or null for a week before seasons began.
export function seasonWeek(week, config) {
  const first = weekOf(config.seasonStart, config.startDate);
  if (week < first) return null;
  const i = week - first;
  return { season: Math.floor(i / SEASON_WEEKS) + 1, week: (i % SEASON_WEEKS) + 1 };
}

// The latest test logged on or before `day`, or null.
function latestTest(tests, day) {
  let latest = null;
  for (const t of tests) {
    if (t.reps > 0 && t.date <= day && (!latest || t.date >= latest.date)) latest = t;
  }
  return latest;
}

// The weekly multiplier on a day: config.weeklyMultiplier, unless an entry in
// config.earlierMultipliers covers that day.
export function multiplierOn(day, config) {
  let best = null;
  for (const m of config.earlierMultipliers || []) {
    if (day <= m.until && (!best || m.until < best.until)) best = m;
  }
  return best ? best.weeklyMultiplier : config.weeklyMultiplier;
}

// A person's target for a week. tests: [{ date, reps }] in the order they were
// logged. Returns null with no test.
// Each day counts 1/7 of the weekly rate from the latest test on or before
// that day. A test on Thursday sets the rate for
// Thursday to Sunday, and the days before keep the old rate. Days before a
// person's first test count 0.
// Week 4 of a season is a normal week. It is when people retest.
export function targetForWeek(tests, weekStart, config) {
  let total = 0;
  let tested = false;
  for (let i = 0; i < 7; i++) {
    const day = isoDate(utcDay(weekStart) + i * DAY_MS);
    const latest = latestTest(tests, day);
    if (!latest) continue;
    tested = true;
    total += (latest.reps * multiplierOn(day, config)) / 7;
  }
  return tested ? Math.max(1, Math.round(total)) : null;
}

// The suggested size of an everyday set: a share of the latest test, so most
// sets stop well short of a max effort. Returns null with no test.
export function setSize(tests, config) {
  let latest = null;
  for (const t of tests) if (t.reps > 0 && (!latest || t.date >= latest.date)) latest = t;
  return latest ? Math.max(1, Math.round(latest.reps * config.setShare)) : null;
}

// The first day a test counts for the season that contains `day`: the first
// day of week 4 of the season before, which is the retest week. Before seasons
// begin, any test counts, so this returns "".
export function testCountsFrom(day, config) {
  const sw = seasonWeek(weekOf(day, config.startDate), config);
  if (!sw) return "";
  const seasonFirstWeek = weekOf(config.seasonStart, config.startDate) + (sw.season - 1) * SEASON_WEEKS;
  return weekRange(seasonFirstWeek - 1, config.startDate).from;
}

// The tests that count for the season of `day`.
function seasonTests(tests, day, config) {
  const from = testCountsFrom(day, config);
  return tests.filter((t) => t.date >= from);
}

// Does the person have a test that counts for the season of `day`?
// tests: [{ date, reps }].
export function hasTestFor(tests, day, config) {
  const from = testCountsFrom(day, config);
  return tests.some((t) => t.reps > 0 && t.date >= from);
}

// The exercise for a set logged on the main page on `day`. A person with no
// test for this season (a new name, a name with no test, or a test from before
// the last retest week) logs a max-reps test: that set sets their target.
// testsByName: name -> [{ date, reps }].
export function exerciseForSet(name, testsByName, day, config) {
  const key = nameKey(name);
  const found = Object.keys(testsByName).find((n) => nameKey(n) === key);
  return found && hasTestFor(testsByName[found], day, config) ? "pushups" : TEST_EXERCISE;
}

function nameKey(name) {
  return name.trim().toLowerCase();
}

// The max-reps board for the season of `day`: each person whose tests count for that
// season, with their latest test and the change from the test before it (null for a
// first test). testsByName: name -> [{ date, reps }]. Highest test first.
export function testBoard(testsByName, day, config) {
  return Object.entries(testsByName)
    .filter(([, tests]) => hasTestFor(tests, day, config))
    .map(([name, tests]) => {
      const byDate = [...tests].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      const last = byDate.at(-1);
      const before = byDate.at(-2);
      return { name, reps: last.reps, date: last.date, change: before ? last.reps - before.reps : null };
    })
    .sort((a, b) => b.reps - a.reps || a.name.localeCompare(b.name));
}

// The exercise for a test saved on the test page on `day`. A person with no test for the
// season, or in retest week (week 4), saves the season's test: it sets the target. Any other
// test is a BEST test, and the person then chooses once whether it sets new sets.
export function testExercise(tests, day, config) {
  if (!hasTestFor(tests, day, config)) return TEST_EXERCISE;
  const sw = seasonWeek(weekOf(day, config.startDate), config);
  return sw && sw.week === SEASON_WEEKS ? TEST_EXERCISE : BEST_EXERCISE;
}

const byDate = (list) => [...list].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

// Moments worth a cheer from `from` to `to`, oldest first:
// { name, kind: "streak3" | "streak5", date } on the day a run of logged days reaches 3 or 5,
// and { name, kind: "best", date, reps, gain } for a test that beats the one before it.
// loggedDays: name -> sorted dates. maxes: name -> [{ date, reps }], the tests on the leaderboard.
export function moments(loggedDays, maxes, from, to) {
  const found = [];
  const inRange = (d) => d >= from && d <= to;
  for (const [name, days] of Object.entries(loggedDays)) {
    let run = 0;
    days.forEach((d, i) => {
      run = i > 0 && daysBetween(days[i - 1], d) === 1 ? run + 1 : 1;
      if ((run === 3 || run === 5) && inRange(d)) found.push({ name, kind: `streak${run}`, date: d });
    });
  }
  for (const [name, tests] of Object.entries(maxes)) {
    const list = byDate(tests);
    list.forEach((t, i) => {
      if (i > 0 && t.reps > list[i - 1].reps && inRange(t.date)) found.push({ name, kind: "best", date: t.date, reps: t.reps, gain: t.reps - list[i - 1].reps });
    });
  }
  return found.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name)));
}

// The days from `from` to `to` when every name in `names` logged. Needs 2 or more names.
export function everyoneDays(names, loggedDays, from, to) {
  if (names.length < 2) return [];
  const all = new Set(loggedDays[names[0]] || []);
  return [...all].filter((d) => d >= from && d <= to && names.every((n) => (loggedDays[n] || []).includes(d))).sort();
}

// A cheer is an entry with reps 1 and the exercise "cheer|<name>|<kind>|<date>": the
// person cheered and their moment. Each person cheers a moment once.
export const CHEER = "cheer|";
export const cheerExercise = (m) => `${CHEER}${m.name}|${m.kind}|${m.date}`;
// The cheers in `entries`: [{ by, to, kind, date }], each cheerer once for each moment.
export function cheersIn(entries) {
  const seen = new Map();
  for (const e of entries) {
    const parts = String(e.exercise || "").split("|");
    if (parts[0] !== "cheer" || parts.length !== 4 || !(Number(e.reps) > 0)) continue;
    const by = String(e.name || "").trim();
    const [, to, kind, date] = parts;
    if (!by || nameKey(by) === nameKey(to)) continue;
    const key = [nameKey(by), nameKey(to), kind, date].join("|");
    if (!seen.has(key)) seen.set(key, { by, to, kind, date });
  }
  return [...seen.values()];
}

// The days a person came back: they logged, and their previous logging day was
// at least `afterDays` days before. Their first day ever is not a comeback.
export function comebackDays(days, afterDays) {
  const sorted = [...new Set(days)].sort();
  return sorted.filter((d, i) => i > 0 && daysBetween(sorted[i - 1], d) >= afterDays);
}

// The sets in a weekly target: the weekly multiplier divided by the set share
// (9.75 / 0.65 = 15, which is 3 sets a day for 5 days).
export function setsPerWeek(day, config) {
  return Math.round(multiplierOn(day, config) / config.setShare);
}

// The steps one person adds to the group climb in a week. One set is one step,
// and reps carry over within the week. A person at their target always has
// `goal` steps, also when the rounded set size does not divide the target.
// There is no maximum: a strong week covers a friend.
// With no target (a starter): STARTER_DAY_STEPS for each logged day.
export function stepsFor(reps, target, daysLogged, set, goal) {
  if (target === null) return daysLogged * STARTER_DAY_STEPS;
  if (reps <= 0) return 0;
  return Math.max(set ? Math.floor(reps / set) : 0, Math.floor((reps * goal) / target));
}

// Does a week count sets by the set size of each day? From config.setsByDayFrom (the 1.0 release).
// Earlier weeks keep stepsFor, so the history does not change.
export function countsByDay(weekFrom, config) {
  return Boolean(config.setsByDayFrom) && weekFrom >= config.setsByDayFrom;
}

// The part of a set that one pushup entry adds: its reps divided by the person's set size on
// that day. A max-reps test is one set. So a test late in a week does not make each rep worth
// more, and a new test does not change the sets logged before it.
// tests: the entries that set the set size, [{ date, reps }].
export function setShareOf(entry, tests, config) {
  if (entry.exercise === TEST_EXERCISE || entry.exercise === BEST_EXERCISE) return Math.sign(entry.reps);
  const size = setSize(tests.filter((t) => t.date <= entry.date), config);
  return size ? entry.reps / size : 0;
}
// Whole sets from the sum of the parts. The small number covers rounding (1/3 + 2/3).
const wholeSets = (sum) => Math.max(0, Math.floor(sum + 1e-9));

// The tallest item in `list` ([{ name, feet }]) that is not taller than `feet`, or null.
export function tallestWithin(feet, list) {
  let best = null;
  for (const item of list) {
    if (item.feet <= feet && (!best || item.feet > best.feet)) best = item;
  }
  return best;
}

// Names that read with "the" in front: "in the United States", "part of the Cascade Range".
const THE_COUNTRY = /^United |Republic|Islands$|^(Netherlands|Philippines|Isle of Man|Bahamas|Gambia|Maldives)$/;
// A range reads with "the", except an island, a region or one peak that Wikidata gives as the range.
const THE_RANGE = { test: (name) => !/ Island$|^(Annapurna|Babeldaob|Bláfjöll|Coloane|Corfu|Curaçao|Higashiyama|Rumija|Saint Barthélemy|Saint Martin|Saxon Switzerland|Snowdonia|Søhøjlandet|Torfajökull|Trotternish)$/.test(name) };
const withThe = (name, rule) => (rule.test(name) ? `the ${name}` : name);
export const listed = (names) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// One or two sentences from the country and range of a mountain ({ name, country: [..], range? }).
export function describe(item) {
  const countries = item.country.map((c) => withThe(c, THE_COUNTRY));
  const place = countries.length > 1 ? `is on the border of ${listed(countries)}` : `is in ${countries[0]}`;
  const where = `${item.name} ${place}.`;
  return item.range ? `${where} It is part of ${withThe(item.range, THE_RANGE)}.` : where;
}

// entries: [{ name, date: "YYYY-MM-DD", reps, exercise }]
// Returns one row per week from week 1 to the week that contains `today`.
export function summarize(entries, today, config) {
  const { startDate } = config;
  const currentWeek = weekOf(today, startDate);
  const people = new Map(); // key -> { name, weeks: Map(week -> reps), tests, days }

  for (const e of entries) {
    const name = String(e.name || "").trim();
    const reps = Number(e.reps);
    if (!name || !Number.isFinite(reps) || !e.date) continue;
    const week = weekOf(e.date, startDate);
    if (week < 1 || week > currentWeek) continue;
    const key = nameKey(name);
    if (!people.has(key)) people.set(key, { name, weeks: new Map(), tests: [], maxes: [], pushups: [], dayTotals: new Map(), swaps: new Map(), swapDays: new Map() });
    const p = people.get(key);
    if (isSwap(e.exercise)) {
      // A swap shows the person in the week with no reps. A negative entry takes a swap back.
      p.weeks.set(week, p.weeks.get(week) || 0);
      p.swaps.set(week, (p.swaps.get(week) || 0) + Math.sign(reps));
      p.swapDays.set(e.date, (p.swapDays.get(e.date) || 0) + Math.sign(reps));
      continue;
    }
    if (e.exercise === TEST_EXERCISE || e.exercise === TARGET_EXERCISE) p.tests.push({ date: e.date, reps });
    if (e.exercise === TEST_EXERCISE || e.exercise === BEST_EXERCISE) p.maxes.push({ date: e.date, reps });
    // Choosing new sets adds a target and no reps.
    if (e.exercise === TARGET_EXERCISE) continue;
    p.weeks.set(week, (p.weeks.get(week) || 0) + reps);
    p.pushups.push({ date: e.date, reps, exercise: e.exercise });
    p.dayTotals.set(e.date, (p.dayTotals.get(e.date) || 0) + reps);
  }

  for (const p of people.values()) {
    p.firstWeek = Math.min(...p.weeks.keys());
    // A logged day is a day with more than 0 reps in total, so an undo takes the day back.
    p.pushupDays = [...p.dayTotals].filter(([, total]) => total > 0).map(([day]) => day);
    // A day with a swap is a logged day too: the person showed up.
    p.days = [...new Set([...p.pushupDays, ...[...p.swapDays].filter(([, n]) => n > 0).map(([day]) => day)])].sort();
    p.comebacks = comebackDays(p.days, config.comebackAfterDays);
  }

  const weeks = [];
  for (let w = 1; w <= currentWeek; w++) {
    const range = weekRange(w, startDate);
    const sw = seasonWeek(w, config);
    const nextFrom = weekRange(w + 1, startDate).from;
    const nextSw = seasonWeek(w + 1, config);
    const members = [];
    for (const p of people.values()) {
      if (w < p.firstWeek) continue;
      // A person counts while they keep showing up: they logged this week or
      // last week. Two empty weeks in a row take them out until they log again.
      if (!p.weeks.has(w) && !p.weeks.has(w - 1)) continue;
      const reps = p.weeks.get(w) || 0;
      // Only a test that counts for the season sets a target, so a person shows no bar until they test.
      const target = sw ? targetForWeek(seasonTests(p.tests, range.from, config), range.from, config) : null;
      const goal = target === null ? 0 : setsPerWeek(range.from, config);
      const set = target === null ? null : setSize(p.tests.filter((t) => t.date <= range.to), config);
      // One entry for each day, Monday to Sunday: did the person log that day?
      const days = Array.from({ length: 7 }, (_, i) => p.days.includes(isoDate(utcDay(range.from) + i * DAY_MS)));
      const pushupDays = p.pushupDays.filter((d) => d >= range.from && d <= range.to).length;
      const swaps = Math.max(0, p.swaps.get(w) || 0);
      const pushupSets = target !== null && countsByDay(range.from, config)
        ? wholeSets(p.pushups.filter((e) => e.date >= range.from && e.date <= range.to).reduce((s, e) => s + setShareOf(e, p.tests, config), 0))
        : stepsFor(reps, target, pushupDays, set, goal);
      const steps = pushupSets + swaps;
      members.push({
        name: p.name,
        reps,
        target,
        days,
        set,
        swaps,
        steps,
        goal,
        // The medal of the week (D12), from the first week of medals.
        medal: config.medalsFrom && range.from >= config.medalsFrom ? medalFor(steps, config) : null,
        // What the target will be next week, so a person who just tested can see it.
        nextTarget: nextSw ? targetForWeek(seasonTests(p.tests, nextFrom, config), nextFrom, config) : null,
        comebacks: p.comebacks.filter((d) => d >= range.from && d <= range.to),
      });
    }
    members.sort((a, b) => a.name.localeCompare(b.name));
    const groupReps = members.reduce((s, m) => s + m.reps, 0);
    weeks.push({
      week: w,
      ...range,
      season: sw ? sw.season : null,
      seasonWeek: sw ? sw.week : null,
      members,
      groupReps,
      // The climb: the summit is the sets of every person with a target.
      // A starter adds steps and no height.
      steps: members.reduce((s, m) => s + m.steps, 0),
      maxSteps: members.reduce((s, m) => s + m.goal, 0),
      // One rep is one foot.
      feet: Math.max(0, groupReps),
    });
  }

  // The feet of each season: the sum of its weeks. `complete` after its last week ends.
  const seasons = [];
  for (const w of weeks) {
    if (w.season === null) continue;
    if (!seasons[w.season - 1]) seasons[w.season - 1] = { season: w.season, feet: 0, complete: false };
    seasons[w.season - 1].feet += w.feet;
    if (w.seasonWeek === SEASON_WEEKS && w.week < currentWeek) seasons[w.season - 1].complete = true;
  }

  const setSizes = Object.fromEntries([...people.values()].map((p) => [p.name, setSize(p.tests, config)]));
  // Each person's latest test, { date, reps }, or null with no test.
  const lastTests = Object.fromEntries([...people.values()].map((p) => [p.name, latestTest(p.tests, "9999-12-31")]));
  // Each person's tests on the leaderboard (season tests and BEST tests), and the latest one.
  const maxes = Object.fromEntries([...people.values()].map((p) => [p.name, p.maxes]));
  const lastMaxes = Object.fromEntries([...people.values()].map((p) => [p.name, latestTest(p.maxes, "9999-12-31")]));
  // Each person's logged days, oldest first.
  const loggedDays = Object.fromEntries([...people.values()].map((p) => [p.name, p.days]));
  // Each person's tests, { date, reps }.
  const tests = Object.fromEntries([...people.values()].map((p) => [p.name, p.tests]));
  return { currentWeek, weeks, seasons, tests, names: [...people.values()].map((p) => p.name).sort(), setSizes, lastTests, maxes, lastMaxes, loggedDays };
}

// The medal for the sets of one person in one week, or null (D12). config.medals is
// [{ name, sets, hidden? }] from the lowest to the highest.
export function medalFor(sets, config) {
  let best = null;
  for (const m of config.medals || []) if (sets >= m.sets) best = m.name;
  return best;
}

// The state that a game gets (games/CONTRACT.md) for one week of summarize.
// entries: the entries of the circle that summarize read. me: the name of the person
// on this device. circle: { id, name }.
// goalSets is the sets of every person with a target (D17). Before anyone has a target,
// it is the sets of one target, so the first set does not finish the week.
export function gameState(week, entries, me, circle, config) {
  const members = week ? week.members : [];
  const sets = [];
  for (const m of members) {
    // Walk the person's entries of the week in order, and add or take back the sets
    // that each entry makes. At the end the person has m.steps sets.
    const mine = entries
      .map((e, i) => ({ ...e, i }))
      .filter((e) => nameKey(String(e.name || "")) === nameKey(m.name) && e.date >= week.from && e.date <= week.to)
      .filter((e) => isSwap(e.exercise) || (PUSHUP_EXERCISES.includes(e.exercise || "pushups") && e.exercise !== TARGET_EXERCISE))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i));
    const byDay = m.target !== null && countsByDay(week.from, config);
    const tests = entries
      .filter((e) => nameKey(String(e.name || "")) === nameKey(m.name) && (e.exercise === TEST_EXERCISE || e.exercise === TARGET_EXERCISE))
      .map((e) => ({ date: e.date, reps: Number(e.reps) }));
    let shares = 0;
    let reps = 0;
    let swaps = 0;
    const dayTotals = new Map();
    const list = [];
    for (const e of mine) {
      const n = Number(e.reps) || 0;
      if (isSwap(e.exercise)) swaps += Math.sign(n);
      else {
        reps += n;
        shares += setShareOf({ ...e, reps: n }, tests, config);
        dayTotals.set(e.date, (dayTotals.get(e.date) || 0) + n);
      }
      const days = [...dayTotals.values()].filter((t) => t > 0).length;
      const count = Math.max(0, (byDay ? wholeSets(shares) : stepsFor(reps, m.target, days, m.set, m.goal)) + Math.max(0, swaps));
      while (list.length < count) list.push({ person: m.name, date: e.date });
      list.length = Math.min(list.length, count);
    }
    list.length = Math.min(list.length, m.steps);
    while (list.length < m.steps) list.push({ person: m.name, date: week.to });
    sets.push(...list.map((x, k) => ({ ...x, k })));
  }
  sets.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.k - b.k));
  const goalSets = week && week.maxSteps > 0 ? week.maxSteps : setsPerWeek(week ? week.from : "9999-12-31", config);
  return {
    circle: { id: circle.id, name: circle.name },
    week: week ? { from: week.from, to: week.to, number: week.week } : null,
    goalSets: Math.max(1, goalSets),
    sets: sets.map(({ person, date }) => ({ person, date })),
    players: members.map((m) => ({ name: m.name, sets: m.steps, you: Boolean(me) && nameKey(m.name) === nameKey(me), medal: m.medal || null })),
    feet: week ? week.feet : 0,
  };
}
