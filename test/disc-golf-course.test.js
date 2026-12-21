import test from "node:test";
import assert from "node:assert/strict";
import {
  BONUS_PAR, DISC_COLORS, buildCourse, describe, discColors, holeAt, holeCount, progress, view,
} from "../games/disc-golf/course.js";
import { AQUATIC_PARK } from "../games/disc-golf/aquatic-park.js";

const GOALS = [1, 8, 9, 17, 18, 35, 36, 75];
const SEED = "c1|2026-12-21";
const HOLES = { 1: 1, 8: 8, 9: 9, 17: 9, 18: 18, 35: 18, 36: 18, 75: 18 };

function state(goalSets, count, over = {}) {
  return {
    circle: { id: "c1", name: "Disc golf friends" },
    week: { from: "2026-12-21", to: "2026-12-27", number: 10 },
    goalSets,
    sets: Array.from({ length: count }, () => ({ person: "Nick", date: "2026-12-21" })),
    players: [{ name: "Nick", sets: count, you: true, medal: null }],
    feet: count * 12,
    ...over,
  };
}

for (const goal of GOALS) {
  test(`D3: a goal of ${goal} sets gives ${HOLES[goal]} holes`, () => {
    const course = buildCourse(goal, SEED);
    assert.equal(course.holes.length, HOLES[goal]);
    assert.equal(holeCount(goal), HOLES[goal]);
    assert.deepEqual(course.holes.map((h) => h.number), course.holes.map((_, i) => i + 1));
  });

  test(`D4: with a goal of ${goal}, the pars add up to the goal and differ by 1 at most`, () => {
    const pars = buildCourse(goal, SEED).holes.map((h) => h.par);
    assert.equal(pars.reduce((a, b) => a + b, 0), goal);
    assert.ok(Math.min(...pars) >= 1);
    assert.ok(Math.max(...pars) - Math.min(...pars) <= 1);
  });

  test(`D4: with a goal of ${goal}, each hole is complete after its par in sets`, () => {
    const course = buildCourse(goal, SEED);
    let count = 0;
    for (const hole of course.holes) {
      for (let thrown = 0; thrown < hole.par; thrown++) {
        const p = progress(course, count + thrown);
        assert.deepEqual(
          [p.hole, p.throwsOnHole, p.par, p.holesDone, p.bonus, p.complete],
          [hole.number, thrown, hole.par, hole.number - 1, false, false],
        );
      }
      count += hole.par;
      assert.equal(progress(course, count).holesDone, hole.number);
    }
    assert.equal(count, goal);
  });

  test(`D5: with a goal of ${goal}, each 2 sets after the goal complete a bonus hole`, () => {
    const course = buildCourse(goal, SEED);
    const total = course.holes.length;
    assert.deepEqual(progress(course, goal), {
      holesDone: total, hole: total + 1, throwsOnHole: 0, par: BONUS_PAR, bonus: true, complete: true,
    });
    for (let extra = 1; extra <= 7; extra++) {
      const p = progress(course, goal + extra);
      assert.equal(p.complete, true);
      assert.equal(p.bonus, true);
      assert.equal(p.par, 2);
      assert.equal(p.holesDone, total + Math.floor(extra / 2));
      assert.equal(p.hole, p.holesDone + 1);
      assert.equal(p.throwsOnHole, extra % 2);
    }
    const bonus = holeAt(course, total + 3);
    assert.equal(bonus.par, 2);
    assert.equal(bonus.bonus, true);
    assert.equal(bonus.number, total + 3);
    assert.deepEqual(bonus, holeAt(course, total + 3));
  });

  test(`D7: with a goal of ${goal}, the same seed gives the same course and a new week gives a new one`, () => {
    assert.deepEqual(buildCourse(goal, SEED), buildCourse(goal, SEED));
    const weeks = ["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18"];
    const other = weeks.map((from) => JSON.stringify(buildCourse(goal, `c1|${from}`).holes));
    const mine = JSON.stringify(buildCourse(goal, SEED).holes);
    assert.ok(other.some((holes) => holes !== mine));
    const circle = JSON.stringify(buildCourse(goal, "c2|2026-12-21").holes);
    const circles = ["c3", "c4", "c5"].map((id) => JSON.stringify(buildCourse(goal, `${id}|2026-12-21`).holes));
    assert.ok([circle, ...circles].some((holes) => holes !== mine));
  });

  test(`a goal of ${goal}: each hole has a length in feet and a bend from -1 to 1`, () => {
    const course = buildCourse(goal, SEED);
    for (const hole of [...course.holes, holeAt(course, course.holes.length + 1)]) {
      assert.ok(Number.isInteger(hole.feet) && hole.feet >= 150 && hole.feet <= 800, `feet ${hole.feet}`);
      assert.ok(hole.bend >= -1 && hole.bend <= 1);
    }
  });
}

test("progress: no sets is the first tee, and a count below zero is no sets", () => {
  const course = buildCourse(35, SEED);
  assert.equal(progress(course, 0).hole, 1);
  assert.equal(progress(course, 0).throwsOnHole, 0);
  assert.deepEqual(progress(course, -3), progress(course, 0));
});

test("view: the disc is on the next tee after a hole, and in the last basket at the goal", () => {
  const course = buildCourse(75, SEED);
  const first = course.holes[0];
  assert.deepEqual(view(course, 0), { number: 1, throws: 0, par: first.par, inBasket: false });
  assert.deepEqual(view(course, first.par), { number: 2, throws: 0, par: course.holes[1].par, inBasket: false });
  const last = course.holes[17];
  assert.deepEqual(view(course, 75), { number: 18, throws: last.par, par: last.par, inBasket: true });
  assert.deepEqual(view(course, 76), { number: 19, throws: 1, par: 2, inBasket: false });
  assert.deepEqual(view(course, 77), { number: 20, throws: 0, par: 2, inBasket: false });
});

test("describe: the contract text before, at and after the goal", () => {
  const course = buildCourse(35, SEED);
  const par = course.holes[0].par;
  assert.equal(describe(state(35, 0)), `Hole 1 of 18. ${par} more set${par === 1 ? "" : "s"} to the basket.`);
  assert.match(describe(state(35, 20)), /^Hole \d+ of 18\. [12] more sets? to the basket\.$/);
  assert.equal(describe(state(35, 35)), "All 18 holes are complete. Each extra set plays a bonus hole.");
  assert.equal(describe(state(35, 36)), "All 18 holes are complete. Bonus hole 1: 1 more set to the basket.");
  assert.equal(describe(state(35, 37)), "All 18 holes are complete. Bonus hole 2: 2 more sets to the basket.");
  assert.equal(describe(state(1, 0)), "Hole 1 of 1. 1 more set to the basket.");
  assert.equal(describe(state(1, 1)), "The hole is complete. Each extra set plays a bonus hole.");
});

test("describe: progress comes only from the sets and the goal, not from the feet", () => {
  assert.equal(describe(state(35, 10)), describe(state(35, 10, { feet: 9999 })));
});

test("D8: each thrower keeps one color for the week, and more sets do not change it", () => {
  const sets = ["Josh", "Nick", "Josh", "Mike"].map((person) => ({ person, date: "2026-12-21" }));
  const colors = discColors(sets);
  assert.deepEqual([...colors.keys()], ["Josh", "Nick", "Mike"]);
  assert.equal(new Set(colors.values()).size, 3);
  const later = discColors([...sets, { person: "Kirby" }, { person: "Nick" }]);
  for (const [name, color] of colors) assert.equal(later.get(name), color);
  assert.equal(new Set(DISC_COLORS).size, DISC_COLORS.length);
});

test("the course has the pars and the lengths of Aquatic Park", () => {
  assert.equal(AQUATIC_PARK.holes.length, 18);
  assert.equal(AQUATIC_PARK.holes.reduce((sum, hole) => sum + hole.feet, 0), 5443);
  assert.equal(AQUATIC_PARK.holes.reduce((sum, hole) => sum + hole.par, 0), 54);
  const course = buildCourse(75, SEED);
  assert.deepEqual(course.holes.map((h) => h.feet), AQUATIC_PARK.holes.map((h) => h.feet));
  assert.ok(course.holes.every((h) => h.coursePar === 3));
  assert.deepEqual(course.holes.filter((h) => h.water).map((h) => h.number), [8, 18]);
  assert.deepEqual(buildCourse(12, SEED).holes.map((h) => h.feet), AQUATIC_PARK.holes.slice(0, 9).map((h) => h.feet));
  assert.equal(holeAt(course, 19).feet, 305);
  assert.equal(holeAt(course, 26).water, true);
});

test("D4: the longest holes get the extra sets", () => {
  // 75 sets on 18 holes: 4 each, and 5 on the 3 longest (11 and 16 at 395 ft, 5 at 354 ft).
  const course = buildCourse(75, SEED);
  assert.deepEqual(course.holes.filter((h) => h.par === 5).map((h) => h.number), [5, 11, 16]);
});
