// The mountain game. It obeys games/CONTRACT.md: it only draws the numbers that
// the app gives it. The climber moves up the left side, one step for each set.
// Made from the `mountain` function that app.js had before 1.0.

const NS = "http://www.w3.org/2000/svg";
const BASE = [14, 108];
const TOP = [226, 16];

const CSS = `
.mt{position:relative;min-height:240px;display:flex;flex-direction:column;justify-content:center}
.mt svg{width:100%;height:auto;max-height:100%}
.mt .rock{fill:var(--bar,#e4e1da)}
.mt .trail{stroke:var(--muted,#77746d);stroke-width:2;stroke-dasharray:2 6;stroke-linecap:round}
.mt .climbed{stroke:var(--accent,#2f6fb2);stroke-width:4;stroke-linecap:round}
.mt .climber{fill:var(--accent,#2f6fb2);stroke:var(--card,#fff);stroke-width:3}
.mt .pole{stroke:var(--muted,#77746d);stroke-width:2}
.mt .flag{fill:var(--muted,#77746d)}
.mt .flag.reached{fill:var(--good,#2f7d4f)}
.mt .extra{font:700 14px system-ui,sans-serif;fill:var(--good,#2f7d4f)}
.mt-move .climber,.mt-move .climbed{transition:transform .6s ease-out,x2 .6s ease-out,y2 .6s ease-out}
@media (prefers-reduced-motion: reduce){.mt-move .climber,.mt-move .climbed{transition:none}}
`;

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function node(tag, attrs) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

// Where the climber is, as a share of the trail from 0 to 1.
const share = (state) => Math.min(1, state.sets.length / state.goalSets);

export function describe(state) {
  const done = state.sets.length;
  const goal = state.goalSets;
  if (done >= goal) {
    const extra = done - goal;
    return extra > 0 ? `Summit reached, and ${plural(extra, "set")} past it.` : `Summit reached: ${done} of ${goal} sets.`;
  }
  return `${done} of ${goal} sets to the summit. ${plural(goal - done, "more set")} to go.`;
}

export function mount(container, state) {
  if (!container || typeof document === "undefined") return null;
  const root = document.createElement("div");
  root.className = "mt";
  const style = document.createElement("style");
  style.textContent = CSS;
  const svg = node("svg", { viewBox: "0 0 320 120", "aria-hidden": "true" });
  const flag = node("polygon", { points: `${TOP[0]},${TOP[1] - 12} ${TOP[0] + 12},${TOP[1] - 8} ${TOP[0]},${TOP[1] - 4}`, class: "flag" });
  const climbed = node("line", { x1: BASE[0], y1: BASE[1], x2: BASE[0], y2: BASE[1], class: "climbed" });
  const climber = node("circle", { cx: 0, cy: 0, r: 7, class: "climber" });
  const extra = node("text", { x: TOP[0] + 18, y: TOP[1] + 2, class: "extra" });
  svg.append(
    node("polygon", { points: `${BASE} ${TOP} 306,108`, class: "rock" }),
    node("line", { x1: TOP[0], y1: TOP[1], x2: TOP[0], y2: TOP[1] - 12, class: "pole" }),
    flag,
    node("line", { x1: BASE[0], y1: BASE[1], x2: TOP[0], y2: TOP[1], class: "trail" }),
    climbed,
    climber,
    extra,
  );
  root.append(style, svg);
  container.append(root);

  let shown = 0;
  function draw(next, animate) {
    // Rule 4 and 5: animate only when there are more sets than before.
    root.classList.toggle("mt-move", animate);
    const f = share(next);
    const at = [BASE[0] + (TOP[0] - BASE[0]) * f, BASE[1] + (TOP[1] - BASE[1]) * f];
    climbed.setAttribute("x2", at[0]);
    climbed.setAttribute("y2", at[1]);
    climber.style.transform = `translate(${at[0]}px, ${at[1]}px)`;
    flag.setAttribute("class", next.sets.length >= next.goalSets ? "flag reached" : "flag");
    const past = next.sets.length - next.goalSets;
    extra.textContent = past > 0 ? `+${past}` : "";
    shown = next.sets.length;
  }
  draw(state, false);

  return {
    update(next) {
      draw(next, next.sets.length > shown);
    },
    destroy() {
      root.remove();
    },
  };
}
