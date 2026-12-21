import { test } from "node:test";
import assert from "node:assert/strict";
import { weekOf, weekRange, seasonWeek, targetForWeek, comebackDays, setSize, summarize, multiplierOn, stepsFor, setsPerWeek, tallestWithin, describe, exerciseForSet, hasTestFor, testCountsFrom, testBoard, testExercise, moments, everyoneDays, cheersIn, cheerExercise, TEST_EXERCISE } from "../challenge.js";
import { weekly, season } from "../heights.js";

// Weeks 1 and 2 (Oct 26, Nov 2) are before seasons. Season 1 is weeks 3 to 6
// (Nov 9 to Dec 6). Season 2 starts in week 7 (Dec 7).
const config = {
  startDate: "2026-10-26",
  seasonStart: "2026-11-09",
  weeklyMultiplier: 6.5,
  comebackAfterDays: 3,
  setShare: 0.65,
};
const MAX = "pushups-max";

function member(summary, week, name) {
  return summary.weeks[week - 1].members.find((m) => m.name === name);
}

test("weekOf counts 7-day weeks from the start date", () => {
  assert.equal(weekOf("2026-10-26", "2026-10-26"), 1);
  assert.equal(weekOf("2026-11-01", "2026-10-26"), 1);
  assert.equal(weekOf("2026-11-02", "2026-10-26"), 2);
  assert.equal(weekOf("2026-10-25", "2026-10-26"), 0);
});

test("weekOf is not shifted by a daylight-saving change", () => {
  // US clocks change on 2026-11-01, inside week 1.
  assert.equal(weekOf("2026-11-08", "2026-10-26"), 2);
  assert.equal(weekOf("2026-11-09", "2026-10-26"), 3);
});

test("weekRange gives the first and last day", () => {
  assert.deepEqual(weekRange(2, "2026-10-26"), { from: "2026-11-02", to: "2026-11-08" });
});

test("rule 1: seasons are 4 weeks long from seasonStart", () => {
  assert.equal(seasonWeek(2, config), null);
  assert.deepEqual(seasonWeek(3, config), { season: 1, week: 1 });
  assert.deepEqual(seasonWeek(6, config), { season: 1, week: 4 });
  assert.deepEqual(seasonWeek(7, config), { season: 2, week: 1 });
});

test("rule 1: a daylight-saving change does not move the season week", () => {
  const dst = { ...config, startDate: "2026-10-26", seasonStart: "2026-10-26" };
  assert.deepEqual(seasonWeek(weekOf("2026-11-02", dst.startDate), dst), { season: 1, week: 2 });
});

test("rule 2: a test's reps count toward that week's total", () => {
  const s = summarize([{ name: "Ana", date: "2026-11-10", reps: 20, exercise: MAX }], "2026-11-10", config);
  assert.equal(member(s, 3, "Ana").reps, 20);
});

test("rule 3: no test means no target", () => {
  const s = summarize([{ name: "Ana", date: "2026-11-10", reps: 30, exercise: "pushups" }], "2026-11-10", config);
  const ana = member(s, 3, "Ana");
  assert.equal(ana.target, null);
});

test("rule 3: a test in week 4 changes the target from the test day, like any retest", () => {
  // Week 6 (Nov 30 to Dec 6) is season week 4. Test on Tuesday Dec 1.
  const tests = [{ date: "2026-11-02", reps: 20 }, { date: "2026-12-01", reps: 30 }];
  assert.equal(targetForWeek(tests, "2026-11-30", config), 186); // 1/7 of 130 + 6/7 of 195
  assert.equal(targetForWeek(tests, "2026-12-07", config), 195); // next season, from the second test
});

test("rule 3: a person who tests in week 4 can see next week's target", () => {
  const entries = [{ name: "Ana", date: "2026-12-02", reps: 25, exercise: MAX }]; // week 6, season week 4
  const ana = member(summarize(entries, "2026-12-02", config), 6, "Ana");
  assert.equal(ana.target, 116); // 5 of 7 days at 163 a week
  assert.equal(ana.nextTarget, 163);
});

test("an everyday set is about 65% of the latest test", () => {
  assert.equal(setSize([{ date: "2026-11-01", reps: 20 }, { date: "2026-11-10", reps: 25 }], config), 16);
  assert.equal(setSize([], config), null);
  const s = summarize([{ name: "Ana", date: "2026-11-10", reps: 20, exercise: MAX }], "2026-11-10", config);
  assert.equal(s.setSizes.Ana, 13);
});

test("the summary gives each person's latest test", () => {
  const entries = [
    { name: "Ana", date: "2026-11-02", reps: 20, exercise: MAX },
    { name: "Ana", date: "2026-11-10", reps: 24, exercise: MAX },
    { name: "Ben", date: "2026-11-10", reps: 30, exercise: "pushups" },
  ];
  const s = summarize(entries, "2026-11-10", config);
  assert.deepEqual(s.lastTests.Ana, { date: "2026-11-10", reps: 24 });
  assert.equal(s.lastTests.Ben, null);
});

test("rule 4: the weekly target is the max times weeklyMultiplier, rounded", () => {
  assert.equal(targetForWeek([{ date: "2026-11-01", reps: 20 }], "2026-11-09", config), 130);
  assert.equal(targetForWeek([{ date: "2026-11-01", reps: 7 }], "2026-11-09", config), 46);
});

test("rule 4: a new multiplier starts on its date, and past weeks keep the old one", () => {
  const c = { ...config, weeklyMultiplier: 9.75, earlierMultipliers: [{ until: "2026-11-15", weeklyMultiplier: 6.5 }] };
  assert.equal(multiplierOn("2026-11-15", c), 6.5);
  assert.equal(multiplierOn("2026-11-16", c), 9.75);
  const tests = [{ date: "2026-11-01", reps: 20 }];
  assert.equal(targetForWeek(tests, "2026-11-09", c), 130); // week before the change
  assert.equal(targetForWeek(tests, "2026-11-16", c), 195); // week of the change
});

test("rule 5: week 4 of a season has a normal target", () => {
  assert.equal(targetForWeek([{ date: "2026-11-01", reps: 20 }], "2026-11-30", config), 130);
});

test("rule 6: a test mid-week changes the target from the test day on", () => {
  // Week 3 is Mon Nov 9 to Sun Nov 15. 130 a week before Thursday, 195 a week from Thursday.
  const tests = [{ date: "2026-11-02", reps: 20 }, { date: "2026-11-12", reps: 30 }];
  assert.equal(targetForWeek(tests, "2026-11-09", config), 167); // 3/7 of 130 + 4/7 of 195
  assert.equal(targetForWeek(tests, "2026-11-16", config), 195); // the full new rate next week
});

test("rule 6: a test on Monday sets the whole week", () => {
  const tests = [{ date: "2026-11-02", reps: 20 }, { date: "2026-11-09", reps: 30 }];
  assert.equal(targetForWeek(tests, "2026-11-09", config), 195);
});

test("rule 6: a lower test lowers the target from the test day on", () => {
  const entries = [
    { name: "Ana", date: "2026-11-05", reps: 20, exercise: MAX }, // before season 1
    { name: "Ana", date: "2026-11-17", reps: 10, exercise: MAX }, // Tue of week 4: moved to a harder form
    { name: "Ana", date: "2026-11-24", reps: 5, exercise: "pushups" }, // week 5
  ];
  const s = summarize(entries, "2026-11-24", config);
  assert.equal(member(s, 4, "Ana").target, 74); // 1/7 of 130 + 6/7 of 65
  assert.equal(member(s, 5, "Ana").target, 65);
});

test("rule 6: a first test mid-week gives a target for the rest of the week", () => {
  const entries = [
    { name: "Ana", date: "2026-11-02", reps: 20, exercise: MAX }, // week 2
    { name: "Ana", date: "2026-11-10", reps: 130 }, // week 3: 100%
    { name: "Ben", date: "2026-11-09", reps: 30 }, // Mon of week 3, before his test
    { name: "Ben", date: "2026-11-12", reps: 14, exercise: MAX }, // Thu: 4/7 of 91 = 52
  ];
  const s = summarize(entries, "2026-11-15", config);
  const ben = member(s, 3, "Ben");
  assert.equal(ben.target, 52);
  assert.equal(ben.reps, 44);
});

test("rule 6: a test after the week ends does not change it", () => {
  const tests = [{ date: "2026-11-02", reps: 20 }, { date: "2026-11-16", reps: 30 }];
  assert.equal(targetForWeek(tests, "2026-11-09", config), 130);
});

test("rule 7: two empty weeks take a person out until they return, with their old target", () => {
  const entries = [
    { name: "Ana", date: "2026-11-02", reps: 20, exercise: MAX }, // week 2
    { name: "Ben", date: "2026-11-02", reps: 10, exercise: MAX },
    { name: "Ana", date: "2026-11-10", reps: 100 }, // week 3
    { name: "Ana", date: "2026-11-17", reps: 100 }, // week 4
    { name: "Ben", date: "2026-11-24", reps: 50 }, // week 5
  ];
  const s = summarize(entries, "2026-11-24", config);
  const names = (w) => s.weeks[w - 1].members.map((m) => m.name);
  assert.deepEqual(names(3), ["Ana", "Ben"]); // Ben missed one week: still counts
  assert.deepEqual(names(4), ["Ana"]); // missed two: out
  assert.deepEqual(names(5), ["Ana", "Ben"]); // Ben is back
  assert.equal(member(s, 5, "Ben").target, 65); // keeps his old target (max 10)
});

test("rule 8: one set at the set size is one step, and reps carry over in the week", () => {
  // Target 130, sets of 13, 10 sets a week.
  assert.equal(stepsFor(0, 130, 0, 13, 10), 0);
  assert.equal(stepsFor(12, 130, 1, 13, 10), 0);
  assert.equal(stepsFor(13, 130, 1, 13, 10), 1);
  assert.equal(stepsFor(129, 130, 5, 13, 10), 9);
  assert.equal(stepsFor(130, 130, 5, 13, 10), 10);
  assert.equal(stepsFor(400, 130, 5, 13, 10), 30); // no maximum: extra sets cover a friend
  assert.equal(stepsFor(-5, 130, 0, 13, 10), 0);
});

test("rule 8: a person at their target has every step, whatever the set size rounds to", () => {
  // Max 21: target 205, set 14 (rounded up). 15 sets of 14 is 210, but 205 is the target.
  assert.equal(stepsFor(14, 205, 1, 14, 15), 1);
  assert.equal(stepsFor(205, 205, 5, 14, 15), 15);
  // Max 17: target 166, set 11 (rounded down). One logged set is still one step.
  assert.equal(stepsFor(11, 166, 1, 11, 15), 1);
  assert.equal(stepsFor(166, 166, 5, 11, 15), 15);
});

test("rule 8: the sets in a target come from the multiplier and the set share", () => {
  const live = { ...config, weeklyMultiplier: 9.75, earlierMultipliers: [{ until: "2026-11-22", weeklyMultiplier: 6.5 }] };
  assert.equal(setsPerWeek("2026-11-23", live), 15);
  assert.equal(setsPerWeek("2026-11-16", live), 10);
});

test("rule 8: a starter adds three steps for each logged day", () => {
  assert.equal(stepsFor(3, null, 1), 3);
  assert.equal(stepsFor(900, null, 1), 3); // the reps of a starter do not change the steps
  assert.equal(stepsFor(40, null, 7), 21);
});

test("rule 8: a strong week covers another person", () => {
  const entries = [
    { name: "Ana", date: "2026-11-02", reps: 20, exercise: MAX },
    { name: "Ben", date: "2026-11-02", reps: 20, exercise: MAX },
    { name: "Ana", date: "2026-11-10", reps: 195 }, // 150% of 130
    { name: "Ben", date: "2026-11-10", reps: 65 }, // 50% of 130
  ];
  const w3 = summarize(entries, "2026-11-10", config).weeks[2];
  assert.equal(w3.members.find((m) => m.name === "Ana").steps, 15);
  assert.equal(w3.steps, 20);
  assert.equal(w3.maxSteps, 20);
});

test("rule 8: a starter adds steps to the climb and no height to the mountain", () => {
  const entries = [
    { name: "Ana", date: "2026-11-02", reps: 20, exercise: MAX },
    { name: "Ana", date: "2026-11-10", reps: 130 },
    { name: "Ben", date: "2026-11-10", reps: 5 }, // no test yet
    { name: "Ben", date: "2026-11-11", reps: 1 },
  ];
  const w3 = summarize(entries, "2026-11-11", config).weeks[2];
  assert.equal(w3.steps, 16);
  assert.equal(w3.maxSteps, 10);
});

test("rule 12: each person has one mark for each day of the week, Monday first", () => {
  const entries = [
    { name: "Ana", date: "2026-11-09", reps: 10 },
    { name: "Ana", date: "2026-11-11", reps: 10 },
    { name: "Ana", date: "2026-11-11", reps: 5 },
  ];
  const ana = member(summarize(entries, "2026-11-15", config), 3, "Ana");
  assert.deepEqual(ana.days, [true, false, true, false, false, false, false]);
});

test("rule 12: an undo takes the day back", () => {
  const entries = [
    { name: "Ana", date: "2026-11-09", reps: 10 },
    { name: "Ana", date: "2026-11-10", reps: 6 },
    { name: "Ana", date: "2026-11-10", reps: -6 },
  ];
  const s = summarize(entries, "2026-11-10", config);
  assert.deepEqual(s.loggedDays.Ana, ["2026-11-09"]);
  assert.equal(member(s, 3, "Ana").steps, 3);
});

test("rule 13: one rep is one foot, and a season adds up its weeks", () => {
  const entries = [
    { name: "Ana", date: "2026-10-27", reps: 500 }, // week 1, before seasons
    { name: "Ana", date: "2026-11-10", reps: 300 }, // season 1, week 1
    { name: "Ben", date: "2026-11-17", reps: 200 }, // season 1, week 2
    { name: "Ana", date: "2026-12-01", reps: 100 }, // season 1, week 4
  ];
  const during = summarize(entries, "2026-12-06", config);
  assert.equal(during.weeks[2].feet, 300);
  assert.deepEqual(during.seasons, [{ season: 1, feet: 600, complete: false }]);
  const after = summarize(entries, "2026-12-07", config);
  assert.deepEqual(after.seasons, [
    { season: 1, feet: 600, complete: true },
    { season: 2, feet: 0, complete: false },
  ]);
});

test("rule 13: the mountain is the tallest one that is not taller than the feet", () => {
  const list = [{ name: "low", feet: 20 }, { name: "high", feet: 1000 }, { name: "mid", feet: 300 }];
  assert.equal(tallestWithin(999, list).name, "mid");
  assert.equal(tallestWithin(1000, list).name, "high");
  assert.equal(tallestWithin(19, list), null);
});

test("rule 13: a mountain's description says its country and its range", () => {
  assert.equal(describe({ name: "Ben Nevis", country: ["United Kingdom"] }), "Ben Nevis is in the United Kingdom.");
  assert.equal(describe({ name: "Mount Hood", country: ["United States"], range: "Cascade Range" }), "Mount Hood is in the United States. It is part of the Cascade Range.");
  assert.equal(describe({ name: "Monte X", country: ["Italy"], range: "Apennines" }), "Monte X is in Italy. It is part of the Apennines.");
  assert.equal(describe({ name: "Monte Hacho", country: ["Spain"], range: "Rif" }), "Monte Hacho is in Spain. It is part of the Rif.");
  assert.equal(describe({ name: "Hill X", country: ["Greece"], range: "Corfu" }), "Hill X is in Greece. It is part of Corfu.");
  assert.equal(describe({ name: "Hill Y", country: ["Australia"], range: "Christmas Island" }), "Hill Y is in Australia. It is part of Christmas Island.");
  assert.equal(describe({ name: "Mont Blanc", country: ["France", "Italy"] }), "Mont Blanc is on the border of France and Italy.");
  assert.equal(describe({ name: "Peak X", country: ["Austria", "Germany", "Switzerland"] }), "Peak X is on the border of Austria, Germany and Switzerland.");
});

test("rule 13: each mountain has a country and a Wikipedia link, and no weekly name repeats", () => {
  for (const m of [...weekly, ...season]) {
    assert.ok(m.country.length > 0, `${m.name} has a country`);
    assert.match(m.source, /^https:\/\/en\.wikipedia\.org\/wiki\//, `${m.name} links to Wikipedia`);
  }
  assert.equal(new Set(weekly.map((m) => m.name)).size, weekly.length);
});

test("rule 9: a comeback is a logging day 3 or more days after the last one", () => {
  assert.deepEqual(comebackDays(["2026-11-10", "2026-11-12", "2026-11-15"], 3), ["2026-11-15"]);
  assert.deepEqual(comebackDays(["2026-11-10"], 3), []); // the first day is not a comeback
  assert.deepEqual(comebackDays(["2026-11-10", "2026-11-10", "2026-11-11"], 3), []);
});

test("rule 9: summarize lists a person's comeback days in each week", () => {
  const entries = [
    { name: "Ana", date: "2026-11-09", reps: 10 },
    { name: "Ana", date: "2026-11-13", reps: 10 },
  ];
  assert.deepEqual(member(summarize(entries, "2026-11-13", config), 3, "Ana").comebacks, ["2026-11-13"]);
});

test("rule 11: weeks before seasonStart show reps with no target", () => {
  const entries = [
    { name: "Ana", date: "2026-10-27", reps: 100 },
    { name: "Ana", date: "2026-10-28", reps: 20, exercise: MAX },
  ];
  const s = summarize(entries, "2026-10-28", config);
  const ana = member(s, 1, "Ana");
  assert.equal(ana.reps, 120);
  assert.equal(ana.target, null);
  assert.equal(s.weeks[0].season, null);
});

test("names match regardless of case and spaces", () => {
  const entries = [
    { name: "ana", date: "2026-10-27", reps: 40 },
    { name: " Ana ", date: "2026-10-28", reps: 60 },
  ];
  const s = summarize(entries, "2026-10-28", config);
  assert.deepEqual(s.names, ["ana"]);
  assert.equal(s.weeks[0].groupReps, 100);
});

test("negative entries correct a mistake", () => {
  const entries = [
    { name: "Ana", date: "2026-10-27", reps: 1000 },
    { name: "Ana", date: "2026-10-27", reps: -900 },
  ];
  assert.equal(summarize(entries, "2026-10-27", config).weeks[0].groupReps, 100);
});

test("entries before the start or after today are ignored", () => {
  const entries = [
    { name: "Ana", date: "2026-10-20", reps: 500 },
    { name: "Ana", date: "2026-10-27", reps: 100 },
    { name: "Ana", date: "2026-12-01", reps: 500 },
  ];
  const s = summarize(entries, "2026-10-28", config);
  assert.equal(s.weeks.length, 1);
  assert.equal(s.weeks[0].groupReps, 100);
});

test("before the start date there are no weeks", () => {
  assert.deepEqual(summarize([], "2026-10-20", config).weeks, []);
});

test("a person with no test logs their first set as their test", () => {
  const tests = { Nick: [{ date: "2026-10-28", reps: 20 }], Shane: [] };
  assert.equal(exerciseForSet("Nick", tests, "2026-11-02", config), "pushups"); // before seasons, any test counts
  assert.equal(exerciseForSet("nick", tests, "2026-11-02", config), "pushups"); // names match in any case
  assert.equal(exerciseForSet("Shane", tests, "2026-11-02", config), TEST_EXERCISE); // on the board, no test
  assert.equal(exerciseForSet("Dana", tests, "2026-11-02", config), TEST_EXERCISE); // a new name
});

// In the test config, season 1 is Nov 9 to Dec 6, its week 4 is Nov 30 to Dec 6, and season 2 starts Dec 7.
test("a test counts for a season from week 4 of the season before", () => {
  assert.equal(testCountsFrom("2026-11-02", config), ""); // before seasons
  assert.equal(testCountsFrom("2026-11-20", config), "2026-11-02"); // season 1: the week before it
  assert.equal(testCountsFrom("2026-12-07", config), "2026-11-30"); // season 2: week 4 of season 1
  assert.equal(testCountsFrom("2027-01-03", config), "2026-11-30"); // still season 2
});

test("a new season needs a test from the retest week or later", () => {
  const old = [{ date: "2026-11-10", reps: 20 }];
  assert.equal(hasTestFor(old, "2026-12-05", config), true); // season 1
  assert.equal(hasTestFor(old, "2026-12-07", config), false); // season 2, test from week 1 of season 1
  assert.equal(hasTestFor([...old, { date: "2026-12-02", reps: 22 }], "2026-12-07", config), true); // retest week counts
  assert.equal(hasTestFor([...old, { date: "2026-12-08", reps: 22 }], "2026-12-08", config), true); // a test in season 2
  assert.equal(hasTestFor([{ date: "2026-12-02", reps: 0 }], "2026-12-07", config), false); // a 0 is not a test
  assert.equal(exerciseForSet("Nick", { Nick: old }, "2026-12-07", config), TEST_EXERCISE);
});

test("a first set logged as a test sets the target from that day", () => {
  const entries = [{ name: "Dana", date: "2026-11-12", reps: 20, exercise: TEST_EXERCISE }];
  const s = summarize(entries, "2026-11-15", config);
  const m = s.weeks.at(-1).members.find((x) => x.name === "Dana");
  assert.equal(m.reps, 20); // the test counts toward the week
  assert.equal(m.target, targetForWeek([{ date: "2026-11-12", reps: 20 }], "2026-11-09", config));
  assert.ok(m.goal > 0); // so the board shows a bar
});

test("in a new season, a person has no target until they test", () => {
  const entries = [
    { name: "Nick", date: "2026-11-10", reps: 20, exercise: TEST_EXERCISE },
    { name: "Nick", date: "2026-12-07", reps: 10, exercise: "pushups" },
    { name: "Mike", date: "2026-11-10", reps: 20, exercise: TEST_EXERCISE },
    { name: "Mike", date: "2026-12-02", reps: 22, exercise: TEST_EXERCISE },
  ];
  const s = summarize(entries, "2026-12-08", config);
  const week = s.weeks.at(-1);
  const nick = week.members.find((x) => x.name === "Nick");
  assert.equal(nick.target, null); // his test is from before the retest week
  assert.equal(nick.goal, 0); // so no bar, and no share of the summit
  assert.ok(week.members.find((x) => x.name === "Mike").goal > 0); // a retest-week test counts
  assert.ok(s.weeks[2].members.find((x) => x.name === "Nick").goal > 0); // season 1 (week of Nov 9) keeps his target
});

test("the max-reps board lists this season's latest tests, highest first, with the change", () => {
  // Season 2 starts Dec 7; tests from week 4 of season 1 (Nov 30 on) count for it.
  const tests = {
    Ana: [{ date: "2026-11-10", reps: 25 }, { date: "2026-12-01", reps: 32 }],
    Bo: [{ date: "2026-12-08", reps: 15 }],
    Cy: [{ date: "2026-11-12", reps: 40 }], // season 1 only: not on the board
    Di: [{ date: "2026-11-10", reps: 32 }, { date: "2026-12-09", reps: 30 }],
  };
  assert.deepEqual(testBoard(tests, "2026-12-10", config), [
    { name: "Ana", reps: 32, date: "2026-12-01", change: 7 },
    { name: "Di", reps: 30, date: "2026-12-09", change: -2 },
    { name: "Bo", reps: 15, date: "2026-12-08", change: null },
  ]);
});

// Season 2 is weeks 7 to 10: Dec 7 to Jan 3. Week 10 (Dec 28) is its retest week.
test("a test is the season's test with no season test or in week 4, and a BEST test otherwise", () => {
  const tests = [{ date: "2026-12-07", reps: 20 }];
  assert.equal(testExercise([], "2026-12-13", config), MAX);
  assert.equal(testExercise(tests, "2026-12-13", config), "pushups-best");
  assert.equal(testExercise(tests, "2026-12-30", config), MAX);
});

test("a BEST test is on the leaderboard and counts as reps, but does not change the target", () => {
  const entries = [
    { name: "Ana", date: "2026-12-07", reps: 20, exercise: MAX },
    { name: "Ana", date: "2026-12-13", reps: 26, exercise: "pushups-best" },
  ];
  const s = summarize(entries, "2026-12-14", config);
  assert.equal(member(s, 7, "Ana").reps, 46);
  assert.deepEqual(s.lastMaxes.Ana, { date: "2026-12-13", reps: 26 });
  assert.equal(member(s, 8, "Ana").target, Math.round(20 * 6.5));
  assert.deepEqual(testBoard(s.maxes, "2026-12-14", config), [{ name: "Ana", reps: 26, date: "2026-12-13", change: 6 }]);
});

test("choosing new sets sets the target from that day and adds no reps", () => {
  const entries = [
    { name: "Ana", date: "2026-12-07", reps: 20, exercise: MAX },
    { name: "Ana", date: "2026-12-13", reps: 26, exercise: "pushups-best" },
    { name: "Ana", date: "2026-12-13", reps: 26, exercise: "pushups-target" },
  ];
  const s = summarize(entries, "2026-12-14", config);
  assert.equal(member(s, 7, "Ana").reps, 46);
  assert.equal(member(s, 8, "Ana").target, Math.round(26 * 6.5));
  assert.equal(s.maxes.Ana.length, 2); // the target entry is not a second test on the leaderboard
});

test("moments: a run of logged days reaching 3 and 5, and a new best", () => {
  const days = { Ana: ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"], Bo: ["2026-12-01", "2026-12-02", "2026-12-04"] };
  const maxes = { Bo: [{ date: "2026-12-04", reps: 15 }, { date: "2026-11-20", reps: 12 }] };
  assert.deepEqual(moments(days, maxes, "2026-12-01", "2026-12-07"), [
    { name: "Ana", kind: "streak3", date: "2026-12-03" },
    { name: "Bo", kind: "best", date: "2026-12-04", reps: 15, gain: 3 },
    { name: "Ana", kind: "streak5", date: "2026-12-05" },
  ]);
  assert.deepEqual(moments(days, maxes, "2026-12-04", "2026-12-07").map((m) => m.kind), ["best", "streak5"]);
});

test("everyone logged: the days every name logged, with 2 or more names", () => {
  const days = { Ana: ["2026-12-01", "2026-12-02"], Bo: ["2026-12-02", "2026-12-03"] };
  assert.deepEqual(everyoneDays(["Ana", "Bo"], days, "2026-12-01", "2026-12-07"), ["2026-12-02"]);
  assert.deepEqual(everyoneDays(["Ana"], days, "2026-12-01", "2026-12-07"), []);
});

test("cheers: each person cheers a moment once, never their own", () => {
  const m = { name: "Mike", kind: "best", date: "2026-12-14" };
  assert.equal(cheerExercise(m), "cheer|Mike|best|2026-12-14");
  const entries = [
    { name: "Josh", date: "2026-12-15", reps: 1, exercise: cheerExercise(m) },
    { name: "josh", date: "2026-12-16", reps: 1, exercise: cheerExercise(m) },
    { name: "Mike", date: "2026-12-15", reps: 1, exercise: cheerExercise(m) },
    { name: "Kirby", date: "2026-12-15", reps: 1, exercise: "cheer:Mike" },
  ];
  assert.deepEqual(cheersIn(entries), [{ by: "Josh", to: "Mike", kind: "best", date: "2026-12-14" }]);
});
