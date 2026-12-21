// The disc golf game. It obeys games/CONTRACT.md: it only draws the numbers
// that the app gives it. The rules are in course.js. The 3D part is in scene.js.
import { AQUATIC_PARK } from "./aquatic-park.js";
import { buildCourse, describe, discColors, holeAt, holeScores, progress, scoreText, seedFor, view } from "./course.js";
import { createScene } from "./scene.js";

export { describe };

const CSS = `
.dg{display:flex;flex-direction:column;height:100%;min-height:240px;font:14px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif}
.dg-stage{position:relative;flex:1 1 auto;min-height:140px;overflow:hidden;border-radius:10px;background:#dfe7ee}
.dg-auto .dg-stage{aspect-ratio:4/5;max-height:70vh}
.dg-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.dg-sign,.dg-done,.dg-thrower,.dg-gold{position:absolute;padding:4px 9px;border-radius:7px;font-weight:700;color:#1d1d1b;background:rgba(255,255,255,.92)}
.dg-sign{left:8px;top:8px}
.dg-done{left:8px;top:42px;background:#f2c14e}
.dg-thrower{left:50%;bottom:10px;transform:translateX(-50%);white-space:nowrap;display:flex;align-items:center;gap:6px}
.dg-gold{left:50%;top:38%;transform:translate(-50%,-50%);padding:10px 18px;border-radius:12px;font-size:22px;white-space:nowrap;color:#1d1d1b;background:#f2c14e;box-shadow:0 0 0 6px rgba(242,193,78,.35),0 6px 24px rgba(0,0,0,.25);animation:dg-pop .5s ease-out}
@keyframes dg-pop{from{transform:translate(-50%,-50%) scale(.4);opacity:0}}
.dg-map{position:absolute;right:8px;top:8px;width:54px;height:150px;border-radius:7px;background:rgba(255,255,255,.88)}
.dg-card{flex:0 1 auto;max-height:45%;overflow:auto;padding:8px 2px 0}
.dg-holes{margin:0;font-weight:700}
.dg-score{margin:0}
.dg-players{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:3px 14px;margin:4px 0 0;padding:0;list-style:none}
.dg-players li{display:flex;align-items:center;gap:6px;min-width:0}
.dg-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dg-you .dg-name{font-weight:700}
.dg-dot{flex:none;width:11px;height:11px;border-radius:50%;border:1px solid currentColor}
.dg-medal{flex:none;padding:0 6px;border:1px solid currentColor;border-radius:9px;font-size:11px}
.dg-medal[data-medal="Bronze"]{background:#c98a54;color:#1d1d1b;border-color:#c98a54}
.dg-medal[data-medal="Silver"]{background:#c9ced3;color:#1d1d1b;border-color:#c9ced3}
.dg-medal[data-medal="Gold"]{background:#f2c14e;color:#1d1d1b;border-color:#f2c14e}
.dg-medal[data-medal="Platinum"]{background:#e9f1f4;color:#1d1d1b;border-color:#8fb3c2}
.dg-sets{flex:none;margin-left:auto;font-variant-numeric:tabular-nums}
.dg [hidden]{display:none}
`;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attributes) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

// A small top view of the 18 real holes, with north at the top and the lagoon
// on the west side. Returns the drawing and one group for each hole.
function buildMap() {
  const W = 54;
  const H = 150;
  const east = (lon) => lon * 87890;   // metres for each degree at this latitude
  const south = (lat) => -lat * 111320;
  const ends = AQUATIC_PARK.holes.map((hole) => [east(hole.tee[1]), south(hole.tee[0]), east(hole.basket[1]), south(hole.basket[0])]);
  const xs = ends.flatMap((e) => [e[0], e[2]]);
  const ys = ends.flatMap((e) => [e[1], e[3]]);
  const scale = Math.min((W - 14) / (Math.max(...xs) - Math.min(...xs)), (H - 14) / (Math.max(...ys) - Math.min(...ys)));
  const left = (W - (Math.max(...xs) - Math.min(...xs)) * scale) / 2 + 3;
  const x = (value) => (left + (value - Math.min(...xs)) * scale).toFixed(1);
  const y = (value) => (7 + (value - Math.min(...ys)) * scale).toFixed(1);
  const root = svg("svg", { class: "dg-map", viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" });
  // The lagoon is to the west of holes 1 to 9.
  const shore = ends.slice(0, 9).map((e) => `L${x(e[0]) - 6},${y(e[1])} L${x(e[2]) - 6},${y(e[3])}`).join(" ");
  root.append(svg("path", { d: `M0,0 L${x(ends[0][0]) - 6},0 ${shore} L${x(ends[8][2]) - 6},${H} L0,${H} Z`, fill: "#a9c8d6" }));
  const holes = ends.map((e) => {
    const group = svg("g", { "stroke-linecap": "round" });
    group.append(
      svg("line", { x1: x(e[0]), y1: y(e[1]), x2: x(e[2]), y2: y(e[3]) }),
      svg("circle", { cx: x(e[2]), cy: y(e[3]), r: 1.7, stroke: "none" }),
    );
    root.append(group);
    return group;
  });
  return { root, holes };
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ease = (k) => 1 - (1 - k) ** 1.7;

// Draws the game in `container`. Returns null, and adds nothing, when the
// device cannot draw WebGL.
export function mount(container, state) {
  const scene = createScene();
  if (!scene) return null;

  const root = el("div", container.clientHeight ? "dg" : "dg dg-auto");
  const stage = el("div", "dg-stage");
  const sign = el("div", "dg-sign");
  const done = el("div", "dg-done", "Week complete");
  const gold = el("div", "dg-gold", "Week complete");
  const map = buildMap();
  const thrower = el("div", "dg-thrower");
  const card = el("div", "dg-card");
  const holesLine = el("p", "dg-holes");
  const scoreLine = el("p", "dg-score");
  const list = el("ul", "dg-players");
  scene.dom.setAttribute("aria-hidden", "true");
  thrower.hidden = true;
  gold.hidden = true;
  stage.append(scene.dom, sign, done, map.root, thrower, gold);
  card.append(holesLine, scoreLine, list);
  root.append(el("style", "", CSS), stage, card);
  container.append(root);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = state;
  let course = buildCourse(state.goalSets, seedFor(state));
  let colors = discColors(state.sets);
  let shown = 0;    // the number of sets that the scene shows now
  let target = 0;   // the number of sets that the scene moves to
  let steps = [];   // the animation steps that wait
  let step = null;  // the animation step that runs
  let elapsed = 0;
  let raf = 0;
  let last = 0;
  let destroyed = false;

  const colorOf = (count) => (count > 0 ? colors.get(current.sets[count - 1].person) : "#f7f7f2");

  function refreshText() {
    const total = course.holes.length;
    const hole = holeAt(course, scene.holeNumber);
    const name = `${hole.bonus ? "Bonus · " : ""}Hole ${hole.number}`;
    const again = hole.round > 1 ? ` (course hole ${hole.courseHole})` : "";
    sign.textContent = `${name}${again} · par ${hole.par} · ${hole.feet} ft`;
    const p = progress(course, shown);
    const bonusDone = Math.max(0, p.holesDone - total);
    holesLine.textContent = `${Math.min(p.holesDone, total)} of ${plural(total, "hole")} complete`
      + (bonusDone ? ` · ${plural(bonusDone, "bonus hole")}` : "");
    const scores = holeScores(course, current.sets.slice(0, shown));
    scoreLine.textContent = scores.length ? `Score: ${scoreText(scores)}` : "";
    done.hidden = !p.complete;

    // The course map: a completed hole is clear, the hole in play is orange,
    // and each hole that the circle has not reached is in fog.
    const now = (scene.holeNumber - 1) % map.holes.length;
    map.holes.forEach((group, i) => {
      const state = i === now ? "now" : i < p.holesDone ? "done" : "fog";
      const color = { now: "#e4572e", done: "#2f6b3a", fog: "#5d6b73" }[state];
      group.setAttribute("stroke", color);
      group.setAttribute("fill", color);
      group.setAttribute("stroke-width", state === "now" ? 2.6 : 1.6);
      group.setAttribute("opacity", state === "fog" ? 0.3 : 1);
    });

    // A set that has not flown yet is not on the scorecard yet.
    const waiting = new Map();
    for (const set of current.sets.slice(shown)) waiting.set(set.person, (waiting.get(set.person) || 0) + 1);
    list.replaceChildren(...current.players.map((player) => {
      const row = el("li", player.you ? "dg-you" : "");
      const dot = el("span", "dg-dot");
      if (colors.has(player.name)) dot.style.background = colors.get(player.name);
      row.append(dot, el("span", "dg-name", player.you ? `${player.name} (you)` : player.name));
      if (player.medal) {
        const medal = el("span", "dg-medal", player.medal);
        medal.dataset.medal = player.medal;
        row.append(medal);
      }
      row.append(el("span", "dg-sets", String(Math.max(0, player.sets - (waiting.get(player.name) || 0)))));
      return row;
    }));
  }

  function showThrower(name, color) {
    const dot = el("span", "dg-dot");
    dot.style.background = color;
    thrower.replaceChildren(dot, el("span", "", `${name} throws`));
    thrower.hidden = false;
  }

  function setBusy(busy) {
    root.dataset.animating = String(busy);
  }

  // Shows `count` sets with no animation.
  function snap(count) {
    cancelAnimationFrame(raf);
    raf = 0;
    steps = [];
    step = null;
    shown = target = count;
    const v = view(course, count);
    if (scene.holeNumber !== v.number) scene.setHole(holeAt(course, v.number), course.seed);
    scene.setFog(0);
    scene.place(scene.lie(v.throws, v.par), colorOf(count));
    thrower.hidden = true;
    gold.hidden = true;
    scene.burst(1);
    refreshText();
    setBusy(false);
    scene.render();
  }

  // The fog covers the hole, the next hole is built, and the fog clears.
  function moveTo(number) {
    return [
      { dur: 450, run: (k) => scene.setFog(k) },
      {
        dur: 0,
        end() {
          scene.setHole(holeAt(course, number), course.seed);
          scene.place(scene.lie(0, 1), colorOf(shown));
          refreshText();
        },
      },
      { dur: 700, run: (k) => scene.setFog(1 - k) },
    ];
  }

  // The steps for the next set: one throw, and a move when the hole is complete.
  function planThrow() {
    const index = shown;
    const p = progress(course, index);
    const person = current.sets[index].person;
    const color = colors.get(person);
    const into = p.throwsOnHole + 1 === p.par;
    let from;
    let to;
    if (scene.holeNumber !== p.hole) steps.push(...moveTo(p.hole));
    steps.push({
      dur: into ? 1500 : 1250,
      start() {
        from = scene.lie(p.throwsOnHole, p.par);
        to = scene.lie(p.throwsOnHole + 1, p.par);
        showThrower(person, color);
      },
      run: (k) => scene.fly(from, to, ease(k), color, into),
      end() {
        shown = index + 1;
        thrower.hidden = true;
        refreshText();
      },
    });
    if (into) steps.push({ dur: 550 });
    // The moment when the last hole of the week is complete: a gold sign and gold sparks.
    if (index + 1 === course.goalSets) {
      steps.push({
        dur: 2200,
        start() { gold.hidden = false; },
        run: (k) => scene.burst(k),
        end() { gold.hidden = true; scene.burst(1); },
      });
    }
    steps.push({
      dur: 0,
      end() {
        const v = view(course, shown);
        if (v.number !== scene.holeNumber) steps.unshift(...moveTo(v.number));
      },
    });
  }

  function nextStep() {
    while (!steps.length && shown < target) planThrow();
    step = steps.shift() || null;
    elapsed = 0;
    step?.start?.();
    return Boolean(step);
  }

  function frame(now) {
    let time = Math.min(64, now - last);
    last = now;
    while (step || nextStep()) {
      const use = Math.min(step.dur - elapsed, time);
      elapsed += use;
      time -= use;
      step.run?.(step.dur ? elapsed / step.dur : 1);
      if (elapsed < step.dur) break;
      step.end?.();
      step = null;
    }
    scene.render();
    const busy = Boolean(step) || steps.length > 0 || shown < target;
    raf = busy ? requestAnimationFrame(frame) : 0;
    if (!busy) setBusy(false);
  }

  // Frames run only while something moves, and never in a hidden tab.
  function run() {
    if (raf || destroyed || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (step || steps.length || shown < target) {
      run();
    }
  }

  function resize() {
    map.root.style.display = stage.clientHeight < 250 || stage.clientWidth < 250 ? "none" : "";
    scene.setSize(stage.clientWidth, stage.clientHeight);
    if (!raf) scene.render();
  }

  const observer = new ResizeObserver(resize);
  document.addEventListener("visibilitychange", onVisibility);
  scene.setSize(stage.clientWidth, stage.clientHeight);
  snap(state.sets.length);
  observer.observe(stage);

  return {
    // Draws the new state. Animates only the sets that are new.
    update(next) {
      if (destroyed) return;
      const sameCourse = seedFor(next) === course.seed && next.goalSets === course.goalSets;
      const count = next.sets.length;
      current = next;
      colors = discColors(next.sets);
      if (!sameCourse) course = buildCourse(next.goalSets, seedFor(next));
      if (!sameCourse || count < target || motion.matches) {
        if (!sameCourse) scene.holeNumber = 0;
        snap(count);
        return;
      }
      // More than 3 new sets: only the last 3 fly. The others show at once.
      if (count - shown > 3) snap(count - 3);
      target = count;
      refreshText();
      if (shown < target) {
        setBusy(true);
        run();
      }
    },

    // Stops all timers and removes everything from `container`.
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      scene.dispose();
      container.replaceChildren();
    },
  };
}
