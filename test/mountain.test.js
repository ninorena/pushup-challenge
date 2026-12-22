import { test } from "node:test";
import assert from "node:assert/strict";
import { describe, mount } from "../games/mountain/index.js";

const state = (done, goal) => ({ goalSets: goal, sets: Array.from({ length: done }, () => ({ person: "A", date: "2026-12-28" })) });

test("the mountain describes progress from sets and goalSets only", () => {
  assert.equal(describe(state(4, 15)), "4 of 15 sets to the summit. 11 more sets to go.");
  assert.equal(describe(state(14, 15)), "14 of 15 sets to the summit. 1 more set to go.");
  assert.equal(describe(state(15, 15)), "Summit reached: 15 of 15 sets.");
  assert.equal(describe(state(17, 15)), "Summit reached, and 2 sets past it.");
});

test("mount returns null where there is no page to draw on", () => {
  assert.equal(mount(null, state(1, 15)), null);
});
