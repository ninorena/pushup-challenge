// The rules of the disc golf game. Pure functions: no three.js, no page, no data.
// One set is one throw. The game counts holes completed. The score against par
// comes from the dates and the people of the sets, never from the number of throws.

import { AQUATIC_PARK } from "./aquatic-park.js";

export const BONUS_PAR = 3;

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

// A hole takes its par in sets (Nick, 2026-12-21), and each real hole is a
// par 3. So the goal of the week gives the number of holes: 35 sets is 11 holes.
export function holeCount(goalSets) {
  return Math.max(1, Math.floor(goalSets / 3));
}

// `number` counts the holes of the week. After hole 18 the circle plays the
// course again from hole 1: `courseHole` is the real hole and `round` is the
// time around. `par` is the number of sets that complete the hole. `side` is
// the side of the lagoon: 1 is the right (real holes 1 to 9, which go south)
// and -1 is the left (10 to 18).
function makeHole(number, par) {
  const index = (number - 1) % AQUATIC_PARK.holes.length;
  const real = AQUATIC_PARK.holes[index];
  return {
    number, par, feet: real.feet, courseHole: index + 1, round: Math.floor((number - 1) / 18) + 1,
    pin: real.pin, dogleg: real.dogleg, water: real.water, creek: real.creek, guard: real.guard || null, shoreTrees: real.shoreTrees || null,
    side: index < 9 ? 1 : -1,
    sign: real.sign || null,
  };
}

// The pars add up to goalSets. Each hole is a par 3. The 1 or 2 sets that
// remain make the longest holes of the week a par 4. (A goal below 3 sets is
// one short hole.) The holes are the same each week. The seed stays on the
// course for the scene, which uses it to place the trees of the week.
export function buildCourse(goalSets, seed) {
  const goal = Math.max(1, Math.floor(Number(goalSets) || 1));
  const count = holeCount(goal);
  const holes = [];
  for (let i = 0; i < count; i++) holes.push(makeHole(i + 1, Math.min(3, goal)));
  const longest = [...holes].sort((a, b) => b.feet - a.feet || a.number - b.number);
  for (let i = 0; goal >= 3 && i < goal - 3 * count; i++) longest[i].par = 4;
  return { holes, goalSets: goal, seed: String(seed) };
}

// A hole of the week, or the bonus hole with that number: the next real hole.
export function holeAt(course, number) {
  if (number <= course.holes.length) return course.holes[number - 1];
  return { ...makeHole(number, BONUS_PAR), bonus: true };
}

// Where the circle is after `setCount` sets. `hole` is the hole in play.
// Sets after the last hole play bonus holes of par 3.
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

// The score of each complete hole (Nick, 2026-12-21). More sets are better,
// so a score never comes from the number of throws:
//   "bogey"   the circle completed the hole
//   "par"     all the sets of the hole have the same date
//   "birdie"  the same, and 3 or more different people threw
export function holeScores(course, sets) {
  const scores = [];
  for (let number = 1, start = 0; ; number++) {
    const par = holeAt(course, number).par;
    const thrown = sets.slice(start, start + par);
    if (thrown.length < par) return scores;
    const oneDay = thrown.every((set) => set.date === thrown[0].date);
    const people = new Set(thrown.map((set) => set.person)).size;
    scores.push(!oneDay ? "bogey" : people >= 3 ? "birdie" : "par");
    start += par;
  }
}

// One score for the week against par: "-2", "even" or "+3". A birdie is -1,
// a par is 0 and a bogey is +1.
export function scoreText(scores) {
  const total = scores.reduce((sum, score) => sum + (score === "birdie" ? -1 : score === "bogey" ? 1 : 0), 0);
  return total === 0 ? "even" : total > 0 ? `+${total}` : String(total);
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
  if (count === course.goalSets) return `${all} Extra sets play bonus holes.`;
  return `${all} Bonus hole ${p.hole - total}: ${more}`;
}
