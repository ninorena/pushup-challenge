// The one interface to the data. Pure ES module: it runs in the browser and in Node.
//
// A backend has one method, rpc(fn, args), with the names and arguments of the
// database functions in supabase/migrations/ (0001 to 0003). There are two backends:
//   - supabaseBackend: the real database, through the Supabase REST API.
//   - memoryBackend: the same rules in JavaScript, for tests and for demo mode.
// client() puts the person's token and the entry ids on top of a backend.
//
// Errors: a refused call throws an Error whose message is a code from the SQL
// ("name_taken", "not_a_member", ...). A call with no readable reply throws an
// Error with `unconfirmed: true`: the call may have reached the database.

import { TEST_EXERCISE, TARGET_EXERCISE } from "./challenge.js?v=2026-12-28";

export const GAMES = ["disc-golf", "mountain"];

// The Supabase REST API. The publishable key goes on the apikey header, not on
// Authorization, because it is not a JWT (Supabase docs, "API keys").
export function supabaseBackend({ supabaseUrl, supabaseKey }, fetchImpl = globalThis.fetch) {
  return {
    async rpc(fn, args) {
      let res;
      let body;
      try {
        res = await fetchImpl(`${supabaseUrl}/rest/v1/rpc/${fn}`, {
          method: "POST",
          headers: { apikey: supabaseKey, "Content-Type": "application/json" },
          body: JSON.stringify(args),
        });
        body = await res.json();
      } catch {
        throw Object.assign(new Error("No reply from the server."), { unconfirmed: true });
      }
      if (!res.ok) throw new Error((body && body.message) || `Error ${res.status}`);
      return body;
    },
  };
}

const randomHex = (bytes) => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
const fail = (code) => { throw new Error(code); };
const lower = (s) => String(s).toLowerCase();

function cleanName(name) {
  const v = String(name ?? "").trim();
  if (v.length < 1 || v.length > 40) fail("bad_name");
  return v;
}

// The Monday of the week of `today` (YYYY-MM-DD).
export function mondayOf(today) {
  const [y, m, d] = today.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

// The same functions as the SQL, on a plain object:
// { people: [], circles: [], memberships: [], entries: [], cheers: [] }.
// `onChange(state)` runs after each write. `today()` gives YYYY-MM-DD.
// As in the SQL, only a person with can_create can create a circle. With
// `anyoneCreates`, anyone can, and a call with no token makes a person (demo mode).
export function memoryBackend(state = {}, { onChange = () => {}, today = () => new Date().toISOString().slice(0, 10), anyoneCreates = false } = {}) {
  for (const k of ["people", "circles", "memberships", "entries", "cheers"]) state[k] ||= [];
  const person = (token) => state.people.find((p) => p.token === token)?.id ?? fail("unknown_person");
  const newPerson = () => {
    const p = { id: randomHex(8), token: randomHex(32) };
    state.people.push(p);
    return p;
  };
  const circlesOf = (personId) => state.memberships
    .filter((m) => m.person_id === personId)
    .map((m) => {
      const c = state.circles.find((x) => x.id === m.circle_id);
      return { id: c.id, name: c.name, game: c.game, invite_code: c.invite_code, start_date: c.start_date, my_name: m.name };
    });
  const circleInfo = (c) => ({ id: c.id, name: c.name, game: c.game, invite_code: c.invite_code, start_date: c.start_date });
  const nameOf = (circleId, personId) => state.memberships.find((m) => m.circle_id === circleId && m.person_id === personId)?.name ?? null;

  const fns = {
    create_circle({ p_token, p_name, p_game, p_my_name }) {
      if (!GAMES.includes(p_game)) fail("bad_game");
      const name = cleanName(p_name);
      const myName = cleanName(p_my_name);
      if (!anyoneCreates && !p_token) fail("not_allowed");
      const p = p_token ? state.people.find((x) => x.id === person(p_token)) : newPerson();
      if (!anyoneCreates && !p.can_create) fail("not_allowed");
      const c = { id: randomHex(8), name, game: p_game, invite_code: randomHex(10), start_date: mondayOf(today()), created_by: p.id };
      state.circles.push(c);
      state.memberships.push({ circle_id: c.id, person_id: p.id, name: myName, joined_at: Date.now() });
      return { token: p.token, circle: circleInfo(c), circles: circlesOf(p.id) };
    },
    join_circle({ p_invite_code, p_name, p_token }) {
      const c = state.circles.find((x) => x.invite_code === p_invite_code) ?? fail("unknown_circle");
      let p;
      if (p_token) {
        p = state.people.find((x) => x.id === person(p_token));
        const already = nameOf(c.id, p.id);
        if (already) return { token: p.token, circle_id: c.id, name: already, circles: circlesOf(p.id) };
      } else {
        p = newPerson();
      }
      let name = String(p_name ?? "").trim();
      if (!name) name = state.memberships.filter((m) => m.person_id === p.id).sort((a, b) => b.joined_at - a.joined_at)[0]?.name ?? "";
      name = cleanName(name);
      if (state.memberships.some((m) => m.circle_id === c.id && lower(m.name) === lower(name))) fail("name_taken");
      state.memberships.push({ circle_id: c.id, person_id: p.id, name, joined_at: Date.now() });
      return { token: p.token, circle_id: c.id, name, circles: circlesOf(p.id) };
    },
    can_create_circle({ p_token }) {
      return anyoneCreates || Boolean(state.people.find((p) => p.token === p_token)?.can_create);
    },
    circle_preview({ p_invite_code }) {
      const c = state.circles.find((x) => x.invite_code === p_invite_code) ?? fail("unknown_circle");
      return { name: c.name, game: c.game };
    },
    my_circles({ p_token }) {
      return circlesOf(person(p_token));
    },
    circle_state({ p_invite_code, p_token }) {
      const me = person(p_token);
      const c = state.circles.find((x) => x.invite_code === p_invite_code) ?? fail("unknown_circle");
      const myName = nameOf(c.id, me) ?? fail("not_a_member");
      const members = state.memberships.filter((m) => m.circle_id === c.id);
      const nameBy = new Map(members.map((m) => [m.person_id, m.name]));
      return {
        circle: circleInfo(c),
        me: myName,
        members: members.map((m) => m.name).sort((a, b) => lower(a).localeCompare(lower(b))),
        entries: state.entries
          .filter((e) => nameBy.has(e.person_id) && (e.date >= c.start_date || e.exercise === TEST_EXERCISE || e.exercise === TARGET_EXERCISE))
          .map((e) => ({ name: nameBy.get(e.person_id), date: e.date, reps: e.reps, exercise: e.exercise })),
        cheers: state.cheers
          .filter((x) => x.circle_id === c.id && nameBy.has(x.from_person) && nameBy.has(x.to_person))
          .map((x) => ({ by: nameBy.get(x.from_person), to: nameBy.get(x.to_person), kind: x.kind, date: x.date })),
      };
    },
    log_entry({ p_token, p_date, p_reps, p_exercise, p_client_id }) {
      const me = person(p_token);
      const exercise = String(p_exercise ?? "pushups").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p_date || "")) fail("bad_date");
      if (!Number.isInteger(p_reps) || p_reps === 0 || p_reps < -2000 || p_reps > 2000) fail("bad_reps");
      if (!exercise || exercise.length > 60 || exercise.startsWith("cheer|")) fail("bad_exercise");
      if (!state.entries.some((e) => e.client_id === p_client_id)) {
        state.entries.push({ person_id: me, date: p_date, reps: p_reps, exercise, client_id: p_client_id });
      }
      return { ok: true };
    },
    cheer({ p_token, p_circle_id, p_to_name, p_kind, p_date }) {
      const me = person(p_token);
      if (!nameOf(p_circle_id, me)) fail("not_a_member");
      const to = state.memberships.find((m) => m.circle_id === p_circle_id && lower(m.name) === lower(String(p_to_name).trim()));
      if (!to || to.person_id === me) fail("unknown_name");
      const dup = state.cheers.some((x) => x.circle_id === p_circle_id && x.from_person === me && x.to_person === to.person_id && x.kind === p_kind && x.date === p_date);
      if (!dup) state.cheers.push({ circle_id: p_circle_id, from_person: me, to_person: to.person_id, kind: p_kind, date: p_date });
      return { ok: true };
    },
  };

  const writes = new Set(["create_circle", "join_circle", "log_entry", "cheer"]);
  return {
    state,
    async rpc(fn, args) {
      if (!fns[fn]) throw new Error(`No function ${fn}`);
      // A copy, so a caller cannot change the stored state through a reply.
      const out = structuredClone(fns[fn](args));
      if (writes.has(fn)) onChange(state);
      return out;
    },
  };
}

// The entries of a circle in the shape that summarize reads: { name, date, reps, exercise }.
// A test from before the start of the circle sets the target and adds no reps (D21),
// so it becomes a target entry.
export function circleEntries(entries, startDate) {
  return entries.map((e) => (e.date < startDate && e.exercise === TEST_EXERCISE ? { ...e, exercise: TARGET_EXERCISE } : e));
}

// An id for one entry, made in the browser. A second save with the same id adds nothing (D13).
export const newClientId = () => `c-${randomHex(12)}`;

// The person's view of the data. `keep` stores the token: { get(), set(token) }.
export function client(backend, keep) {
  const call = (fn, args) => backend.rpc(fn, args);
  const remember = (reply) => {
    if (reply.token) keep.set(reply.token);
    return reply;
  };
  return {
    token: () => keep.get() || null,
    async myCircles() {
      return keep.get() ? call("my_circles", { p_token: keep.get() }) : [];
    },
    async createCircle(name, game, myName) {
      return remember(await call("create_circle", { p_token: keep.get() || null, p_name: name, p_game: game, p_my_name: myName }));
    },
    // Whether this person can create a circle. With no token, false.
    async canCreate() {
      return keep.get() ? call("can_create_circle", { p_token: keep.get() }) : false;
    },
    // The name and the game of a circle, for the join page (D26). Needs no token.
    async preview(inviteCode) {
      return call("circle_preview", { p_invite_code: inviteCode });
    },
    async join(inviteCode, name) {
      return remember(await call("join_circle", { p_invite_code: inviteCode, p_name: name ?? null, p_token: keep.get() || null }));
    },
    async circleState(inviteCode) {
      const s = await call("circle_state", { p_invite_code: inviteCode, p_token: keep.get() });
      return { ...s, entries: circleEntries(s.entries, s.circle.start_date) };
    },
    // entry: { date, reps, exercise, clientId? }. Give the same clientId to try a save again.
    async log(entry) {
      return call("log_entry", { p_token: keep.get(), p_date: entry.date, p_reps: entry.reps, p_exercise: entry.exercise || "pushups", p_client_id: entry.clientId || newClientId() });
    },
    async cheer(circleId, toName, kind, date) {
      return call("cheer", { p_token: keep.get(), p_circle_id: circleId, p_to_name: toName, p_kind: kind, p_date: date });
    },
  };
}
