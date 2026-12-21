// The rules of the disc golf game. Pure functions: no three.js, no page, no data.
// One set is one throw. The game counts holes completed, never a score against par.

import { AQUATIC_PARK } from "./aquatic-park.js";

export const BONUS_PAR = 2;

// One color for each thrower. None is green, so each shows on the grass.
export const DISC_COLORS = [
  "#e4572e", "#2f6fde", "#f2c14e", "#8e5bd6",
  "#ee5d9c", "#f7f7f2", "#4cc9f0", "#2b2d42",
];

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// A random number function that gives the same numbers for the same seed.
export function rng(seed) {
  let a = hash(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The seed of a week's course: the circle id plus the first day of the week.
export function seedFor(state) {
  return `${state.circle.id}|${state.week.from}`;
}

// 18 holes from 18 sets, 9 holes from 9 to 17 sets, and below 9 one hole for each set.
export function holeCount(goalSets) {
  if (goalSets >= 18) return 18;
  if (goalSets >= 9) return 9;
  return goalSets;
}

// `par` is the number of sets that complete the hole. `coursePar` and `feet`
// are the par and the length of the real hole. A bonus hole plays the real
// holes again from hole 1. The lagoon is on the right on the way out (holes 1
// to 9) and on the left on the way back.
function makeHole(seed, number, par) {
  const real = AQUATIC_PARK.holes[(number - 1) % AQUATIC_PARK.holes.length];
  const random = rng(`${seed}|hole|${number}`);
  const straight = random() < 0.3;
  const bend = straight ? 0 : Math.round((random() * 2 - 1) * 100) / 100;
  const side = (number - 1) % 18 < 9 ? 1 : -1;
  return { number, par, feet: real.feet, bend, coursePar: real.par, water: Boolean(real.water), side };
}

// The pars add up to goalSets, and no two pars differ by more than 1.
// The longest holes get the extra sets. The holes are the same each week.
// The seed of the week moves each basket: `bend` is -1 (hard left) to 1
// (hard right), and 0 is straight.
export function buildCourse(goalSets, seed) {
  const goal = Math.max(1, Math.floor(Number(goalSets) || 1));
  const count = holeCount(goal);
  const base = Math.floor(goal / count);
  const byLength = AQUATIC_PARK.holes.slice(0, count)
    .map((hole, i) => ({ i, feet: hole.feet }))
    .sort((a, b) => b.feet - a.feet || a.i - b.i);
  const longer = new Set(byLength.slice(0, goal % count).map((hole) => hole.i));
  const holes = [];
  for (let i = 0; i < count; i++) {
    holes.push(makeHole(seed, i + 1, base + (longer.has(i) ? 1 : 0)));
  }
  return { holes, goalSets: goal, seed: String(seed) };
}

// A hole of the course, or the bonus hole with that number.
export function holeAt(course, number) {
  if (number <= course.holes.length) return course.holes[number - 1];
  return { ...makeHole(course.seed, number, BONUS_PAR), bonus: true };
}

// Where the circle is after `setCount` sets. `hole` is the hole in play.
// Sets after the last hole play bonus holes of par 2.
export function progress(course, setCount) {
  const count = Math.max(0, Math.floor(Number(setCount) || 0));
  const total = course.holes.length;
  let left = count;
  let holesDone = 0;
  while (holesDone < total && left >= course.holes[holesDone].par) {
    left -= course.holes[holesDone].par;
    holesDone++;
  }
  if (holesDone === total) {
    holesDone += Math.floor(left / BONUS_PAR);
    left %= BONUS_PAR;
  }
  const bonus = holesDone >= total;
  return {
    holesDone,
    hole: holesDone + 1,
    throwsOnHole: left,
    par: bonus ? BONUS_PAR : course.holes[holesDone].par,
    bonus,
    complete: count >= course.goalSets,
  };
}

// What the scene shows when nothing moves. After a hole is complete, the disc
// is on the next tee. The one exception: at exactly goalSets, the disc stays in
// the last basket, so the circle sees that the week is complete.
export function view(course, setCount) {
  const p = progress(course, setCount);
  const total = course.holes.length;
  if (p.complete && p.holesDone === total && p.throwsOnHole === 0) {
    const par = course.holes[total - 1].par;
    return { number: total, throws: par, par, inBasket: true };
  }
  return { number: p.hole, throws: p.throwsOnHole, par: p.par, inBasket: false };
}

// The color of each thrower, in the order of their first throw this week.
// A person keeps the color for the week, because the list of sets only grows.
export function discColors(sets) {
  const colors = new Map();
  for (const set of sets) {
    if (!colors.has(set.person)) {
      colors.set(set.person, DISC_COLORS[colors.size % DISC_COLORS.length]);
    }
  }
  return colors;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

// The contract text: one or two plain sentences that say where the circle is.
export function describe(state) {
  const course = buildCourse(state.goalSets, seedFor(state));
  const total = course.holes.length;
  const count = state.sets.length;
  const p = progress(course, count);
  const more = `${plural(p.par - p.throwsOnHole, "more set")} to the basket.`;
  if (!p.complete) return `Hole ${p.hole} of ${total}. ${more}`;
  const all = total === 1 ? "The hole is complete." : `All ${total} holes are complete.`;
  if (count === course.goalSets) return `${all} Each extra set plays a bonus hole.`;
  return `${all} Bonus hole ${p.hole - total}: ${more}`;
}
