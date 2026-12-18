/* Step-through diagrams, shared by the homepage and every deep-dive page.
   Also exports window.WA = { el, svgEl, reduced } for app.js. Loaded before app.js. */
(() => {
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const k of kids) n.append(k);
  return n;
};
const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};
/* Animation speed lives here. Tune these to speed everything up or down:
   hopMs: how long a packet takes to cross one wire.
   readBaseMs + readPerCharMs * caption length: reading time, counted after the movement ends. */
const TIMING = { hopMs: 1100, readBaseMs: 3200, readPerCharMs: 50 };
const JOURNEY_TIMING = { hopMs: 850, readBaseMs: 2500, readPerCharMs: 35 }; // homepage journey: longer captions, so a brisker pace
const stepMs = (text, hops, t = TIMING) => t.hopMs * hops + t.readBaseMs + t.readPerCharMs * text.length;
window.WA = { el, svgEl, reduced, JOURNEY_TIMING, stepMs };

/* ── 3 · System breakdowns: step-through diagrams ──────
   Reusable: any <figure class="sd"> with SVG(s) in .sd-art and an <ol class="sd-steps">.
   Each <li> says what is highlighted and what moves:
     data-nodes  node ids to highlight        data-hit    node ids to mark as "reused"
     data-wires  wire ids to highlight        data-move   wire ids a packet travels, in order.
   Space = one after another, "+" = at the same time. With JS only the current step shows,
   right under the picture; without it the whole list is readable text. */
const sdBreak = matchMedia("(min-width: 900px)");
let sdCurrent = null;
function stepper(fig) {
  const steps = [...fig.querySelectorAll(".sd-steps li")];
  const svgs = [...fig.querySelectorAll(".sd-art svg")];
  const last = steps.length - 1;
  const ease = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  let i = 0, timer = null, playing = false, token = 0, auto = false;
  const visible = () => svgs.find(s => s.getClientRects().length) || svgs[0];
  const ids = v => (v || "").split(/[\s+]+/).filter(Boolean);

  fig.classList.add("js");
  const bBack = el("button", { class: "btn", type: "button", "aria-label": "Previous step" }, "← Back");
  const bPlay = el("button", { class: "btn btn-primary", type: "button" }, "▶ Play");
  const bNext = el("button", { class: "btn", type: "button", "aria-label": "Next step" }, "Next →");
  const count = el("span", { class: "count" });
  const said = el("p", { class: "sr", "aria-live": "polite" }); // reads a step aloud when the reader moves to it
  fig.querySelector(".sd-steps").after(el("div", { class: "controls sd-ctl" }, bBack, bPlay, bNext, count), said);

  function packet(svg, k) {
    svg._pk = svg._pk || [];
    if (!svg._pk[k]) {
      const g = svgEl("g", { class: "sd-pk" });
      g.append(svgEl("circle", { class: "packet-ring", r: 13 }), svgEl("circle", { class: "packet", r: 7 }));
      svg.append(g); svg._pk[k] = g;
    }
    return svg._pk[k];
  }
  const stopAt = path => { const L = path.getTotalLength(); return Math.max(L / 2, L - 17); }; // packet stops just short of the node
  const at = (g, p) => { g.setAttribute("transform", `translate(${p.x} ${p.y})`); g.classList.add("seen"); };
  const slide = (g, path, mine) => new Promise(done => {
    const len = stopAt(path), dur = TIMING.hopMs, t0 = performance.now();
    at(g, path.getPointAtLength(0));
    (function f(now) {
      if (mine !== token) return done();
      const t = Math.min(1, (now - t0) / dur);
      at(g, path.getPointAtLength(len * ease(t)));
      t < 1 ? requestAnimationFrame(f) : done();
    })(t0);
  });

  async function show(n, animate) {
    i = n; const mine = ++token, s = steps[n];
    steps.forEach((li, j) => li.classList.toggle("now", j === n));
    if (animate && !playing) said.textContent = s.textContent;
    count.textContent = `${n + 1} / ${steps.length}`;
    bBack.disabled = n === 0; bNext.disabled = n === last;
    setPlayLabel();
    const on = ids(s.dataset.nodes), hit = ids(s.dataset.hit), wires = ids(s.dataset.wires);
    for (const svg of svgs) {
      svg.querySelectorAll(".sd-n").forEach(g => { g.classList.toggle("on", on.includes(g.dataset.n)); g.classList.toggle("hit", hit.includes(g.dataset.n)); });
    // Build-up diagrams: parts marked data-from="k" stay faded until step k.
    svg.querySelectorAll("[data-from]").forEach(g => g.classList.toggle("later", fig.hasAttribute("data-build") && n + 1 < +g.dataset.from));
      svg.querySelectorAll(".sd-w").forEach(w => {
        const isOn = wires.includes(w.dataset.w), err = w.classList.contains("err");
        w.classList.toggle("on", isOn);
        w.classList.toggle("off", hit.some(h => w.dataset.w.startsWith(h + "-"))); // reused: no trip happens
        w.setAttribute("marker-end", `url(#sd-ah${err ? "-err" : isOn ? "-on" : ""})`);
      });
    }
    // Packets: only the visible diagram moves; the others just rest at the end.
    const groups = (s.dataset.move || "").split(/\s+/).filter(Boolean).map(g => g.split("+"));
    for (const svg of svgs) (svg._pk || []).forEach(g => g.classList.remove("seen"));
    const svg = visible();
    for (const [gi, grp] of groups.entries()) {
      const paths = grp.map(id => svg.querySelector(`[data-w="${id}"]`)).filter(Boolean);
      paths.forEach((p, k) => packet(svg, k).classList.toggle("err", p.classList.contains("err")));
      if (animate && !reduced) {
        await Promise.all(paths.map((p, k) => slide(packet(svg, k), p, mine)));
        if (mine !== token) return;
      }
      if (gi === groups.length - 1 || !(animate && !reduced)) paths.forEach((p, k) => at(packet(svg, k), p.getPointAtLength(stopAt(p))));
    }
    (svg._pk || []).forEach((g, k) => { if (k >= (groups.at(-1) || []).length) g.classList.remove("seen"); });
  }

  const hopsOf = li => (li.dataset.move || "").split(/\s+/).filter(Boolean).length; // sequential hops
  function setPlayLabel() {
    bPlay.textContent = playing ? "❚❚ Pause" : i === last ? "↻ Replay" : "▶ Play";
    bPlay.setAttribute("aria-label", playing ? "Pause" : i === last ? "Replay from the start" : "Play");
  }
  function stop() { clearTimeout(timer); playing = false; setPlayLabel(); }
  function tick() {
    timer = setTimeout(() => { if (i === last) return stop(); show(i + 1, true); tick(); }, stepMs(steps[i].textContent, hopsOf(steps[i])));
  }
  function play() {
    if (sdCurrent && sdCurrent !== stop) sdCurrent();
    sdCurrent = stop;
    if (i === last) show(0, true);
    playing = true; setPlayLabel(); tick();
  }
  bBack.onclick = () => { auto = true; stop(); show(i - 1, true); };
  bNext.onclick = () => { auto = true; stop(); show(i + 1, true); };
  bPlay.onclick = () => { auto = true; playing ? stop() : play(); };
  show(0, false);
  sdBreak.addEventListener("change", () => show(i, false));
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

  // Start once, when the diagram is mostly on screen; pause when it leaves.
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return stop();
    if (!auto && !reduced) { auto = true; show(0, false); play(); }
  }, { threshold: .6 }).observe(fig.querySelector(".sd-art"));
}
document.querySelectorAll(".sd").forEach(stepper);
})();
