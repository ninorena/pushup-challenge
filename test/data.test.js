import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryBackend, supabaseBackend, client, circleEntries, mondayOf } from "../data.js";

const box = () => {
  let t = null;
  return { get: () => t, set: (v) => { t = v; } };
};
const setup = (today = "2026-12-30") => {
  const backend = memoryBackend({}, { today: () => today, anyoneCreates: true });
  return { backend, person: () => client(backend, box()) };
};

test("mondayOf gives the Monday of the week", () => {
  assert.equal(mondayOf("2026-12-30"), "2026-12-28");
  assert.equal(mondayOf("2026-12-28"), "2026-12-28");
  assert.equal(mondayOf("2027-01-03"), "2026-12-28");
});

test("a person makes a circle, and it starts on the Monday of this week", async () => {
  const { person } = setup();
  const nick = person();
  const r = await nick.createCircle("Family", "mountain", "Nick");
  assert.ok(nick.token());
  assert.equal(r.circle.start_date, "2026-12-28");
  assert.deepEqual((await nick.myCircles()).map((c) => [c.name, c.my_name]), [["Family", "Nick"]]);
});

test("a new person joins with an invite code and a name; a name is unique in a circle in any case", async () => {
  const { person } = setup();
  const nick = person();
  const { circle } = await nick.createCircle("Family", "mountain", "Nick");
  const mike = person();
  await mike.join(circle.invite_code, "Mike");
  assert.ok(mike.token());
  await assert.rejects(person().join(circle.invite_code, "mike"), /name_taken/);
  await assert.rejects(person().join("nope", "Ann"), /unknown_circle/);
});

test("only a person with can_create can create a circle", async () => {
  const backend = memoryBackend({ people: [{ id: "n", token: "nick-token", can_create: true }] }, { today: () => "2026-12-30" });
  const nick = client(backend, { get: () => "nick-token", set: () => {} });
  assert.equal(await nick.canCreate(), true);
  const { circle } = await nick.createCircle("Family", "mountain", "Nick");
  const mike = client(backend, box());
  assert.equal(await mike.canCreate(), false);
  await assert.rejects(mike.createCircle("Mine", "disc-golf", "Mike"), /not_allowed/);
  await mike.join(circle.invite_code, "Mike");
  assert.equal(await mike.canCreate(), false);
  await assert.rejects(mike.createCircle("Mine", "disc-golf", "Mike"), /not_allowed/);
});

test("preview gives only the name and the game of a circle, with no token (D26)", async () => {
  const { person } = setup();
  const nick = person();
  const { circle } = await nick.createCircle("Family", "mountain", "Nick");
  await nick.log({ date: "2026-12-29", reps: 12 });
  const visitor = person();
  assert.deepEqual(await visitor.preview(circle.invite_code), { name: "Family", game: "mountain" });
  assert.equal(visitor.token(), null);
  await assert.rejects(visitor.preview("nope"), /unknown_circle/);
});

test("a known person joins a second circle with one tap and keeps their name", async () => {
  const { person } = setup();
  const nick = person();
  const fam = (await nick.createCircle("Family", "mountain", "Nick")).circle;
  const josh = person();
  const friends = (await josh.createCircle("Friends", "disc-golf", "Josh")).circle;
  const r = await nick.join(friends.invite_code);
  assert.equal(r.name, "Nick");
  assert.deepEqual((await nick.myCircles()).map((c) => c.name), ["Family", "Friends"]);
  // Joining again changes nothing.
  assert.equal((await nick.join(friends.invite_code)).name, "Nick");
  assert.equal((await nick.myCircles()).length, 2);
  assert.ok(fam);
});

test("one entry counts in each circle of the person, and a circle shows no one from outside it", async () => {
  const { person } = setup();
  const nick = person();
  const fam = (await nick.createCircle("Family", "mountain", "Nick")).circle;
  const josh = person();
  const friends = (await josh.createCircle("Friends", "disc-golf", "Josh")).circle;
  await nick.join(friends.invite_code);
  await josh.log({ date: "2026-12-29", reps: 10 });
  await nick.log({ date: "2026-12-29", reps: 12 });
  const famState = await nick.circleState(fam.invite_code);
  const friendsState = await josh.circleState(friends.invite_code);
  assert.deepEqual(famState.entries.map((e) => e.name), ["Nick"]);
  assert.deepEqual(famState.members, ["Nick"]);
  assert.deepEqual(friendsState.entries.map((e) => e.name), ["Josh", "Nick"]);
  await assert.rejects(josh.circleState(fam.invite_code), /not_a_member/);
});

test("two saves with one client id store one entry", async () => {
  const { backend, person } = setup();
  const nick = person();
  await nick.createCircle("Family", "mountain", "Nick");
  await nick.log({ date: "2026-12-29", reps: 12, clientId: "c-same-id-1" });
  await nick.log({ date: "2026-12-29", reps: 12, clientId: "c-same-id-1" });
  assert.equal(backend.state.entries.length, 1);
});

test("log_entry keeps the limits of the Sheet script", async () => {
  const { person } = setup();
  const nick = person();
  await nick.createCircle("Family", "mountain", "Nick");
  await assert.rejects(nick.log({ date: "2026-12-29", reps: 0 }), /bad_reps/);
  await assert.rejects(nick.log({ date: "2026-12-29", reps: 2001 }), /bad_reps/);
  await assert.rejects(nick.log({ date: "29-12-2026", reps: 5 }), /bad_date/);
  await assert.rejects(nick.log({ date: "2026-12-29", reps: 1, exercise: "cheer|Josh|best|2026-12-29" }), /bad_exercise/);
  await assert.rejects(client(memoryBackend({}), box()).log({ date: "2026-12-29", reps: 5 }), /unknown_person/);
});

test("a circle shows entries from its start date, and earlier tests as targets (D9, D21)", async () => {
  const backend = memoryBackend({}, { today: () => "2026-12-30", anyoneCreates: true });
  const nick = client(backend, box());
  const fam = (await nick.createCircle("Family", "mountain", "Nick")).circle;
  await nick.log({ date: "2026-12-21", reps: 30, exercise: "pushups-max" });
  await nick.log({ date: "2026-12-22", reps: 20 });
  await nick.log({ date: "2026-12-28", reps: 19 });
  const s = await nick.circleState(fam.invite_code);
  assert.deepEqual(s.entries, [
    { name: "Nick", date: "2026-12-21", reps: 30, exercise: "pushups-target" },
    { name: "Nick", date: "2026-12-28", reps: 19, exercise: "pushups" },
  ]);
});

test("circleEntries leaves tests on or after the start date alone", () => {
  const e = [{ name: "A", date: "2026-12-28", reps: 9, exercise: "pushups-max" }];
  assert.deepEqual(circleEntries(e, "2026-12-28"), e);
});

test("cheers stay in their circle, once for each moment, and never to yourself", async () => {
  const { person } = setup();
  const nick = person();
  const fam = (await nick.createCircle("Family", "mountain", "Nick")).circle;
  const mike = person();
  await mike.join(fam.invite_code, "Mike");
  await mike.cheer(fam.id, "nick", "streak3", "2026-12-29");
  await mike.cheer(fam.id, "Nick", "streak3", "2026-12-29");
  await assert.rejects(nick.cheer(fam.id, "Nick", "best", "2026-12-29"), /unknown_name/);
  const s = await nick.circleState(fam.invite_code);
  assert.deepEqual(s.cheers, [{ by: "Mike", to: "Nick", kind: "streak3", date: "2026-12-29" }]);
});

test("the Supabase backend posts to /rest/v1/rpc with the key on the apikey header", async () => {
  const calls = [];
  const fake = async (url, opts) => {
    calls.push({ url, opts });
    return { ok: true, json: async () => [{ id: "x" }] };
  };
  const b = supabaseBackend({ supabaseUrl: "https://abc.supabase.co", supabaseKey: "sb_publishable_test" }, fake);
  await b.rpc("my_circles", { p_token: "t" });
  assert.equal(calls[0].url, "https://abc.supabase.co/rest/v1/rpc/my_circles");
  assert.equal(calls[0].opts.headers.apikey, "sb_publishable_test");
  assert.equal(calls[0].opts.headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(calls[0].opts.body), { p_token: "t" });
});

test("the Supabase backend gives the SQL error code, and marks a lost reply as unconfirmed", async () => {
  const refused = supabaseBackend({ supabaseUrl: "u", supabaseKey: "k" }, async () => ({ ok: false, status: 400, json: async () => ({ message: "name_taken" }) }));
  await assert.rejects(refused.rpc("join_circle", {}), /name_taken/);
  const lost = supabaseBackend({ supabaseUrl: "u", supabaseKey: "k" }, async () => { throw new TypeError("network"); });
  await assert.rejects(lost.rpc("log_entry", {}), (err) => err.unconfirmed === true);
});
