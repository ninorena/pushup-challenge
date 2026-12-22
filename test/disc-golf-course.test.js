import test from "node:test";
import assert from "node:assert/strict";
import {
  BONUS_PAR, DISC_COLORS, buildCourse, describe, discColors, holeAt, holeCount, holeScores, progress, scoreText, view,
} from "../games/disc-golf/course.js";
import { AQUATIC_PARK } from "../games/disc-golf/aquatic-park.js";

// The decisions D3, D4, D5 and D7 changed on 2026-12-21 (Nick): a hole takes
// its par in sets, and the course is Aquatic Park each week.
const GOALS = [1, 8, 9, 17, 18, 35, 36, 75];
const SEED = "c1|2026-12-21";
const HOLES = { 1: 1, 8: 2, 9: 3, 17: 5, 18: 6, 35: 11, 36: 12, 75: 25 };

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
  test(`D3: a goal of ${goal} sets gives ${HOLES[goal]} holes, 1 for each 3 sets`, () => {
    const course = buildCourse(goal, SEED);
    assert.equal(course.holes.length, HOLES[goal]);
    assert.equal(holeCount(goal), HOLES[goal]);
    assert.deepEqual(course.holes.map((h) => h.number), course.holes.map((_, i) => i + 1));
  });

  test(`D4: with a goal of ${goal}, the pars add up to the goal, and the holes are par 3 with 2 par 4 at most`, () => {
    const course = buildCourse(goal, SEED);
    const pars = course.holes.map((h) => h.par);
    assert.equal(pars.reduce((a, b) => a + b, 0), goal);
    if (goal < 3) return assert.deepEqual(pars, [goal]);
    assert.ok(pars.every((par) => par === 3 || par === 4));
    const long = course.holes.filter((h) => h.par === 4);
    assert.equal(long.length, goal % 3);
    const shortest = Math.min(...long.map((h) => h.feet));
    assert.ok(course.holes.every((h) => h.par === 4 || h.feet <= shortest));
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

  test(`D5: with a goal of ${goal}, each 3 sets after the goal complete a bonus hole`, () => {
    const course = buildCourse(goal, SEED);
    const total = course.holes.length;
    assert.equal(BONUS_PAR, 3);
    assert.deepEqual(progress(course, goal), {
      holesDone: total, hole: total + 1, throwsOnHole: 0, par: 3, bonus: true, complete: true,
    });
    for (let extra = 1; extra <= 10; extra++) {
      const p = progress(course, goal + extra);
      assert.deepEqual(
        [p.complete, p.bonus, p.par, p.holesDone, p.hole, p.throwsOnHole],
        [true, true, 3, total + Math.floor(extra / 3), total + Math.floor(extra / 3) + 1, extra % 3],
      );
    }
    const bonus = holeAt(course, total + 3);
    assert.deepEqual([bonus.par, bonus.bonus, bonus.number], [3, true, total + 3]);
    assert.equal(bonus.feet, AQUATIC_PARK.holes[(total + 2) % 18].feet);
  });

  test(`D7: with a goal of ${goal}, the holes are the same each week`, () => {
    assert.deepEqual(buildCourse(goal, SEED), buildCourse(goal, SEED));
    assert.deepEqual(buildCourse(goal, "c2|2026-12-28").holes, buildCourse(goal, SEED).holes);
    assert.equal(buildCourse(goal, "c2|2026-12-28").seed, "c2|2026-12-28");
  });
}

test("the course has the pars, the lengths and the shapes of Aquatic Park", () => {
  assert.equal(AQUATIC_PARK.holes.length, 18);
  assert.equal(AQUATIC_PARK.holes.reduce((sum, hole) => sum + hole.feet, 0), 5443);
  assert.equal(AQUATIC_PARK.holes.reduce((sum, hole) => sum + hole.par, 0), 54);
  const course = buildCourse(54, SEED);
  assert.deepEqual(course.holes.map((h) => h.feet), AQUATIC_PARK.holes.map((h) => h.feet));
  assert.ok(course.holes.every((h) => h.par === 3));
  assert.deepEqual(course.holes.filter((h) => h.water === "carry").map((h) => h.number), [8, 10, 18]);
  assert.deepEqual(course.holes.filter((h) => h.dogleg).map((h) => h.number), [1, 3, 4, 5, 12, 15]);
  assert.equal(course.holes[3].pin, "B");
  assert.equal(course.holes[17].guard, "right");
  assert.deepEqual(course.holes.map((h) => h.side), [1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1, -1, -1]);
});

test("after hole 18 the circle plays the course again from hole 1", () => {
  const course = buildCourse(75, SEED);
  const hole = course.holes[19];
  assert.deepEqual([hole.number, hole.courseHole, hole.round, hole.feet], [20, 2, 2, 279]);
  assert.deepEqual([course.holes[6].courseHole, course.holes[6].round], [7, 1]);
});

test("D4: the sets that remain make the longest holes a par 4", () => {
  // 35 sets: 11 holes. Hole 11 (395 ft) and hole 5 (354 ft) are the longest of holes 1 to 11.
  assert.deepEqual(buildCourse(35, SEED).holes.filter((h) => h.par === 4).map((h) => h.number), [5, 11]);
  // 56 sets: 18 holes. Holes 11 and 16 are 395 ft.
  assert.deepEqual(buildCourse(56, SEED).holes.filter((h) => h.par === 4).map((h) => h.number), [11, 16]);
});

test("progress: no sets is the first tee, and a count below zero is no sets", () => {
  const course = buildCourse(35, SEED);
  assert.deepEqual([progress(course, 0).hole, progress(course, 0).throwsOnHole], [1, 0]);
  assert.deepEqual(progress(course, -3), progress(course, 0));
});

test("view: the disc is on the next tee after a hole, and in the last basket at the goal", () => {
  const course = buildCourse(36, SEED);
  assert.deepEqual(view(course, 0), { number: 1, throws: 0, par: 3, inBasket: false });
  assert.deepEqual(view(course, 3), { number: 2, throws: 0, par: 3, inBasket: false });
  assert.deepEqual(view(course, 36), { number: 12, throws: 3, par: 3, inBasket: true });
  assert.deepEqual(view(course, 37), { number: 13, throws: 1, par: 3, inBasket: false });
  assert.deepEqual(view(course, 39), { number: 14, throws: 0, par: 3, inBasket: false });
});

test("describe: the contract text before, at and after the goal", () => {
  assert.equal(describe(state(35, 0)), "Hole 1 of 11. 3 more sets to the basket.");
  assert.equal(describe(state(35, 5)), "Hole 2 of 11. 1 more set to the basket.");
  assert.equal(describe(state(35, 35)), "All 11 holes are complete. Extra sets play bonus holes.");
  assert.equal(describe(state(35, 36)), "All 11 holes are complete. Bonus hole 1: 2 more sets to the basket.");
  assert.equal(describe(state(35, 38)), "All 11 holes are complete. Bonus hole 2: 3 more sets to the basket.");
  assert.equal(describe(state(1, 0)), "Hole 1 of 1. 1 more set to the basket.");
  assert.equal(describe(state(1, 1)), "The hole is complete. Extra sets play bonus holes.");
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

test("scores: a complete hole is a bogey, in one day a par, and in one day by 3 people a birdie", () => {
  const course = buildCourse(36, SEED);
  const set = (person, date) => ({ person, date: `2026-12-${date}` });
  const sets = [
    set("Ana", 21), set("Gus", 21), set("Nick", 21),  // hole 1: one day, 3 people
    set("Ana", 21), set("Ana", 21), set("Gus", 21),   // hole 2: one day, 2 people
    set("Ana", 21), set("Gus", 22), set("Nick", 22),  // hole 3: two days
    set("Nick", 22), set("Nick", 22), set("Nick", 22), // hole 4: one day, 1 person
    set("Ana", 23), set("Gus", 23),                   // hole 5: not complete
  ];
  assert.deepEqual(holeScores(course, sets), ["birdie", "par", "bogey", "par"]);
  assert.deepEqual(holeScores(course, []), []);
  // A par 4: 4 sets in one day from 3 people is a birdie.
  const long = buildCourse(4, SEED);
  assert.deepEqual(holeScores(long, [set("Ana", 21), set("Ana", 21), set("Gus", 21), set("Nick", 21)]), ["birdie"]);
});

test("only some holes have trees on the water side", () => {
  const course = buildCourse(54, SEED);
  assert.deepEqual(course.holes.filter((h) => h.shoreTrees).map((h) => `${h.number} ${h.shoreTrees}`),
    ["5 half", "6 all", "12 all", "13 few", "14 few", "15 few", "16 all", "17 all"]);
});

test("the scorecard shows one score against par", () => {
  assert.equal(scoreText([]), "even");
  assert.equal(scoreText(["birdie", "par", "bogey"]), "even");
  assert.equal(scoreText(["birdie", "birdie", "par"]), "-2");
  assert.equal(scoreText(["bogey", "bogey", "bogey", "par"]), "+3");
});

test("each hole has the data of its tee sign, in each round and as a bonus hole", () => {
  const course = buildCourse(54, SEED);
  assert.equal(course.holes.filter((h) => h.sign).length, 18);
  assert.ok(holeAt(course, 19).sign.path.length > 2);
  // No tree is on the water side of hole 1 (to the right of the fairway, before the basket).
  assert.equal(course.holes[0].sign.trees.filter(([right, along]) => right > 0 && along < 305).length, 0);
});

// The feet of a point to the right of the fairway: the straight line, or the `fairway` points.
function offFairway(sign, right, along) {
  const line = sign.fairway || [];
  for (let i = 1; i < line.length; i++) {
    const [r1, a1] = line[i - 1];
    const [r2, a2] = line[i];
    if (along >= a1 && along <= a2) return right - (r1 + (r2 - r1) * (along - a1) / (a2 - a1));
  }
  return right;
}

// A tree with a fifth item "nick" is one that Nick asked for by name (D18 to
// D25, 2026-12-22). It may be on the water side. The bush of hole 4 (D20) is
// in the fairway on purpose, to block part of a straight throw.
test("the trees of each tee sign obey D12 and keep the fairway clear", () => {
  for (const [index, hole] of AQUATIC_PARK.holes.entries()) {
    const sign = hole.sign;
    const waterSide = sign.waterSide || 1;
    for (const [right, along, size, kind, nick] of sign.trees) {
      const off = offFairway(sign, right, along);
      const where = `hole ${index + 1} tree [${right}, ${along}]`;
      const blocker = index + 1 === 4 && kind === "b" && nick === "nick";
      if (along > 0 && along < hole.feet && !blocker) assert.ok(Math.abs(off) >= 12, `${where} is in the fairway`);
      if (nick === "nick") continue;
      if (off * waterSide <= 0 || along > hole.feet) continue;
      if (hole.guard && size >= 2.5) continue; // the large tree of hole 18
      const half = along <= hole.feet / 2;
      const allowed = hole.shoreTrees === "all" || (["half", "few"].includes(hole.shoreTrees) && half);
      assert.ok(allowed, `${where} is on the water side`);
    }
  }
});
