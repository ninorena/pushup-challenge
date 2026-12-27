import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize, medalFor, gameState, exerciseForSet, TEST_EXERCISE, BEST_EXERCISE } from "../challenge.js";
import { config as live } from "../config.js";

// Season 1 starts on Monday 2026-12-28, so the first test sets a target at once.
const config = { ...live, startDate: "2026-12-28", seasonStart: "2026-12-28", earlierMultipliers: [], medalsFrom: "2026-12-28" };
const week = (entries, today = "2027-01-03") => summarize(entries, today, config).weeks.at(-1);
const member = (w, name) => w.members.find((m) => m.name === name);

const tested = [
  { name: "Nick", date: "2026-12-28", reps: 20, exercise: "pushups-max" },
  { name: "Nick", date: "2026-12-29", reps: 13, exercise: "pushups" },
];

test("D11: one swap adds 1 set, 0 feet and 0 pushup reps, and sets no target", () => {
  const before = week(tested);
  const after = week([...tested, { name: "Nick", date: "2026-12-30", reps: 25, exercise: "swap:Squats" }]);
  assert.equal(member(after, "Nick").steps, member(before, "Nick").steps + 1);
  assert.equal(member(after, "Nick").reps, member(before, "Nick").reps);
  assert.equal(after.feet, before.feet);
  assert.equal(after.groupReps, before.groupReps);
  assert.equal(member(after, "Nick").target, member(before, "Nick").target);
});

test("D11: a person with no test can log a swap; it counts 1 set and sets no target", () => {
  const w = week([{ name: "Ann", date: "2026-12-30", reps: 15, exercise: "swap:Glute bridges" }]);
  const ann = member(w, "Ann");
  assert.equal(ann.target, null);
  assert.equal(ann.goal, 0);
  assert.equal(ann.steps, 1);
  assert.equal(w.feet, 0);
  // The swap is not a test: her next pushup set is still her test.
  const s = summarize([{ name: "Ann", date: "2026-12-30", reps: 15, exercise: "swap:Glute bridges" }], "2026-12-31", config);
  assert.equal(exerciseForSet("Ann", s.tests, "2026-12-31", config), TEST_EXERCISE);
});

test("D11: an undo takes a swap back", () => {
  const w = week([...tested, { name: "Nick", date: "2026-12-30", reps: 25, exercise: "swap:Squats" }, { name: "Nick", date: "2026-12-30", reps: -25, exercise: "swap:Squats" }]);
  assert.equal(member(w, "Nick").steps, member(week(tested), "Nick").steps);
});

test("D11: a day with only a swap is a logged day", () => {
  const s = summarize([...tested, { name: "Nick", date: "2026-12-30", reps: 10, exercise: "swap:Squats" }], "2027-01-03", config);
  assert.deepEqual(s.loggedDays.Nick, ["2026-12-28", "2026-12-29", "2026-12-30"]);
});

test("D12: medals at 4, 5, 10, 15 and 20 sets", () => {
  assert.deepEqual([4, 5, 10, 15, 20].map((n) => medalFor(n, config)), [null, "Bronze", "Silver", "Gold", "Platinum"]);
  assert.equal(medalFor(27, config), "Platinum");
});

test("D12: the week of a person carries their medal, and weeks before medalsFrom carry none", () => {
  const sets = Array.from({ length: 5 }, (_, i) => ({ name: "Ann", date: "2026-12-29", reps: 1, exercise: `swap:Squats` , i }));
  assert.equal(member(week(sets), "Ann").medal, "Bronze");
  assert.equal(member(summarize(sets, "2027-01-03", { ...config, medalsFrom: "2027-01-04" }).weeks.at(-1), "Ann").medal, null);
});

test("D17: goalSets for a circle of 5 people with a target is 75", () => {
  const names = ["Ann", "Ben", "Cleo", "Dan", "Eve"];
  const entries = names.map((name) => ({ name, date: "2026-12-28", reps: 20, exercise: "pushups-max" }));
  const w = week(entries);
  const state = gameState(w, entries, "Ann", { id: "c1", name: "Family" }, config);
  assert.equal(state.goalSets, 75);
  assert.deepEqual(state.players.map((p) => [p.name, p.you]), names.map((n) => [n, n === "Ann"]));
});

test("gameState has one set for each step, oldest first, and each set names a player", () => {
  const entries = [
    ...tested,
    { name: "Nick", date: "2026-12-30", reps: 10, exercise: "swap:Squats" },
    { name: "Ann", date: "2026-12-28", reps: 10, exercise: "pushups-max" },
    { name: "Ann", date: "2026-12-29", reps: 13, exercise: "pushups" },
  ];
  const w = week(entries);
  const state = gameState(w, entries, "Nick", { id: "c1", name: "Friends" }, config);
  assert.equal(state.sets.length, w.steps);
  const names = new Set(state.players.map((p) => p.name));
  assert.ok(state.sets.every((s) => names.has(s.person)));
  assert.deepEqual(state.sets.map((s) => s.date), [...state.sets.map((s) => s.date)].sort());
  for (const p of state.players) assert.equal(state.sets.filter((s) => s.person === p.name).length, p.sets);
  assert.equal(state.feet, w.feet);
  assert.deepEqual(state.week, { from: "2026-12-28", to: "2027-01-03", number: 1 });
});

test("gameState: before anyone has a target, the goal is the sets of one target", () => {
  const entries = [{ name: "Ann", date: "2026-12-29", reps: 9, exercise: "swap:Squats" }];
  const state = gameState(week(entries), entries, "Ann", { id: "c1", name: "Family" }, config);
  assert.equal(state.goalSets, 15);
  assert.equal(state.sets.length, 1);
});

test("Sets come from reps, so 3 sets logged as one entry count as 3", () => {
  const w = week([tested[0], { name: "Nick", date: "2026-12-30", reps: 39, exercise: "pushups" }]);
  const split = week([tested[0], ...[13, 13, 13].map((reps) => ({ name: "Nick", date: "2026-12-30", reps, exercise: "pushups" }))]);
  assert.equal(member(w, "Nick").steps, 4);
  assert.equal(member(split, "Nick").steps, 4);
});

test("Taking off a few reps to fix a number does not take back the whole set", () => {
  const entries = [tested[0], { name: "Nick", date: "2026-12-30", reps: 40, exercise: "pushups" }];
  const fixed = [...entries, { name: "Nick", date: "2026-12-30", reps: -10, exercise: "pushups" }];
  assert.equal(member(week(entries), "Nick").steps, 4);
  assert.equal(member(week(fixed), "Nick").steps, 3);
  assert.equal(gameState(week(fixed), fixed, "Nick", { id: "c", name: "C" }, config).sets.length, 3);
});

test("A test on any day of the week is one set, and a set after it adds one", () => {
  for (const date of ["2026-12-28", "2026-12-30", "2027-01-01", "2027-01-03"]) {
    const entries = [{ name: "Nick", date, reps: 20, exercise: "pushups-max" }, { name: "Nick", date, reps: 13, exercise: "pushups" }];
    const w = week(entries);
    assert.equal(member(week(entries.slice(0, 1)), "Nick").steps, 1, date);
    assert.equal(member(w, "Nick").steps, 2, date);
    assert.equal(member(w, "Nick").medal, null, date);
    assert.equal(gameState(w, entries, "Nick", { id: "c", name: "C" }, config).sets.length, 2, date);
  }
});

test("A new test does not change the sets logged before it, and a leaderboard test is one set", () => {
  const sets = [tested[0], ...["2026-12-29", "2026-12-30", "2026-12-31"].map((date) => ({ name: "Nick", date, reps: 39, exercise: "pushups" }))];
  assert.equal(member(week(sets), "Nick").steps, 10);
  const season = [...sets, { name: "Nick", date: "2027-01-01", reps: 30, exercise: "pushups-max" }];
  assert.equal(member(week(season), "Nick").steps, 11);
  const best = [...sets, { name: "Nick", date: "2027-01-03", reps: 30, exercise: BEST_EXERCISE }];
  assert.equal(member(week(best), "Nick").steps, 11);
  assert.equal(gameState(week(best), best, "Nick", { id: "c", name: "C" }, config).sets.length, 11);
});

test("Weeks before setsByDayFrom keep the old count", () => {
  const late = [{ name: "Nick", date: "2027-01-03", reps: 20, exercise: "pushups-max" }];
  const old = summarize(late, "2027-01-03", { ...config, setsByDayFrom: "2027-01-04" }).weeks.at(-1);
  assert.equal(member(old, "Nick").steps, 10);
});
