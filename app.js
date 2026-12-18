(() => {
  const LAYERS = window.LAYERS, TERMS = window.TERMS, JOURNEY = window.JOURNEY;
  const byId = Object.fromEntries(TERMS.map(t => [t.id, t]));
  const layerOf = Object.fromEntries(LAYERS.map(l => [l.id, l]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = s => document.querySelector(s);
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
  const termChip = id => el("button", { class: "chip", type: "button", onclick: () => openTerm(id) },
    el("span", { class: "dot", style: `background:var(--l-${byId[id].layer})` }), byId[id].term);

  /* ── 1 · Journey diagram ─────────────────────────────── */
  const NODES = {
    browser: ["Browser", "you"],
    dns: ["DNS resolver", "name → IP"],
    edge: ["CDN edge", "nearest copy"],
    origin: ["Origin", "server / function"],
    db: ["Database", "stored data"],
    crawler: ["Crawler", "Googlebot · AI bots"]
  };
  const LAYOUTS = {
    wide: { w: 960, h: 330, nw: 136, nh: 58, pos: {
      browser: [90, 165], dns: [300, 62], edge: [490, 165], origin: [690, 165], db: [875, 165], crawler: [300, 270] } },
    tall: { w: 360, h: 420, nw: 128, nh: 54, pos: {
      browser: [92, 50], dns: [272, 50], edge: [92, 160], crawler: [272, 160], origin: [92, 265], db: [92, 370] } }
  };
  const WIRES = [["browser", "dns"], ["browser", "edge"], ["crawler", "edge"], ["edge", "origin"], ["origin", "db"]];
  const svg = $("#journey-svg");
  let layout, step = 0, timer = null;

  function drawDiagram() {
    const L = window.innerWidth < 640 ? LAYOUTS.tall : LAYOUTS.wide;
    if (L === layout) return;
    layout = L;
    svg.setAttribute("viewBox", `0 0 ${L.w} ${L.h}`);
    [...svg.querySelectorAll(":scope > :not(title)")].forEach(n => n.remove());
    for (const [a, b] of WIRES) {
      const [x1, y1] = L.pos[a], [x2, y2] = L.pos[b];
      svg.append(svgEl("line", { class: "wire", "data-w": `${a}-${b}`, x1, y1, x2, y2 }));
    }
    for (const [id, [label, sub]] of Object.entries(NODES)) {
      const [x, y] = L.pos[id];
      const g = svgEl("g", { class: "node", "data-n": id });
      g.append(svgEl("rect", { x: x - L.nw / 2, y: y - L.nh / 2, width: L.nw, height: L.nh, rx: 12 }));
      const t1 = svgEl("text", { class: "n-label", x, y: y - 3, "text-anchor": "middle" }); t1.textContent = label;
      const t2 = svgEl("text", { class: "n-sub", x, y: y + 15, "text-anchor": "middle" }); t2.textContent = sub;
      g.append(t1, t2); svg.append(g);
    }
    const p = svgEl("g", { id: "packet" });
    p.append(svgEl("circle", { class: "packet-ring", r: 13 }), svgEl("circle", { class: "packet", r: 7 }));
    svg.append(p);
    render(false);
  }

  function render(animate = true) {
    const s = JOURNEY[step];
    $("#j-title").textContent = s.title;
    $("#j-text").textContent = s.text;
    $("#j-count").textContent = `${step + 1} / ${JOURNEY.length}`;
    $("#j-terms").replaceChildren(...s.terms.map(termChip));
    document.querySelectorAll("#j-steps button").forEach((b, i) =>
      i === step ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"));

    svg.querySelectorAll(".node").forEach(n => n.classList.toggle("on", s.at.includes(n.dataset.n)));
    const hops = s.move.slice(1).map((b, i) => [s.move[i], b]);
    svg.querySelectorAll(".wire").forEach(w => {
      const [a, b] = w.dataset.w.split("-");
      w.classList.toggle("on", hops.some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
    });

    // Packet travels the path, offset so it rides on top of the node box edge.
    const pts = s.move.map(id => layout.pos[id]);
    const packet = svg.querySelector("#packet");
    const frames = pts.map(([x, y]) => ({ transform: `translate(${x}px, ${y - layout.nh / 2 - 2}px)` }));
    packet.getAnimations().forEach(a => a.cancel());
    if (!animate || reduced || frames.length === 1) {
      packet.style.transform = frames[frames.length - 1].transform;
    } else {
      packet.animate(frames, { duration: 650 * (frames.length - 1), easing: "ease-in-out", fill: "forwards" })
        .finished.then(() => { packet.style.transform = frames[frames.length - 1].transform; }).catch(() => {});
    }
  }

  function go(i) { step = (i + JOURNEY.length) % JOURNEY.length; render(); }
  function stop() { clearInterval(timer); timer = null; $("#j-play").textContent = "▶ Play"; $("#j-play").setAttribute("aria-label", "Play"); }
  $("#j-prev").onclick = () => { stop(); go(step - 1); };
  $("#j-next").onclick = () => { stop(); go(step + 1); };
  $("#j-play").onclick = () => {
    if (timer) return stop();
    $("#j-play").textContent = "❚❚ Pause"; $("#j-play").setAttribute("aria-label", "Pause");
    if (step === JOURNEY.length - 1) go(0);
    timer = setInterval(() => step === JOURNEY.length - 1 ? stop() : go(step + 1), 4200);
  };
  $("#j-steps").replaceChildren(...JOURNEY.map((s, i) =>
    el("li", {}, el("button", { type: "button", title: s.title, onclick: () => { stop(); go(i); } }, `${i + 1}. ${s.title}`))));
  drawDiagram();
  addEventListener("resize", drawDiagram);

  /* ── 2 · Layer stack ─────────────────────────────────── */
  const GROUPS = { network: "Underneath: the visitor never sees it", html: "The page: what visitors experience", seo: "Around everything" };
  const stack = $("#layer-stack");
  for (const l of LAYERS) {
    if (GROUPS[l.id]) stack.append(el("div", { class: "stack-label" }, GROUPS[l.id]));
    const count = TERMS.filter(t => t.layer === l.id).length;
    stack.append(el("button", { class: "layer", type: "button", onclick: () => { setFilter(l.id); $("#encyclopedia").scrollIntoView(); } },
      el("span", { class: "bar", style: `background:var(--l-${l.id})` }),
      el("span", {}, el("b", {}, l.name), el("p", {}, l.blurb)),
      el("span", { class: "who" }, el("em", {}, l.who), `${count} terms`)));
  }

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
      const len = stopAt(path), dur = 800, t0 = performance.now();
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

    const dwell = () => 2400 + steps[i].textContent.length * 40;
    function setPlayLabel() {
      bPlay.textContent = playing ? "❚❚ Pause" : i === last ? "↻ Replay" : "▶ Play";
      bPlay.setAttribute("aria-label", playing ? "Pause" : i === last ? "Replay from the start" : "Play");
    }
    function stop() { clearTimeout(timer); playing = false; setPlayLabel(); }
    function tick() {
      timer = setTimeout(() => { if (i === last) return stop(); show(i + 1, true); tick(); }, dwell() + 800);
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

  /* ── 4 · Head anatomy linking ────────────────────────── */
  const hot = k => document.querySelectorAll("[data-k]").forEach(n => n.classList.toggle("hot", n.dataset.k === k));
  document.querySelectorAll(".head-code .ln, .surfaces [data-k]").forEach(n => {
    n.addEventListener("mouseenter", () => hot(n.dataset.k));
    n.addEventListener("mouseleave", () => hot(null));
    n.addEventListener("focus", () => hot(n.dataset.k));
    n.addEventListener("blur", () => hot(null));
    n.addEventListener("click", () => hot(n.dataset.k));
  });

  /* ── 5 · Encyclopedia ────────────────────────────────── */
  $("#term-total").textContent = TERMS.length;
  let filter = "all";
  const q = $("#q"), list = $("#terms"), filters = $("#filters");

  const cards = TERMS.map(t => {
    const body = el("div", { class: "t-body" }, el("p", {}, t.body));
    if (t.code) body.append(el("pre", { class: "code" }, el("code", {}, t.code)));
    if (t.related?.length) body.append(el("div", { class: "rel" }, "Related:", ...t.related.filter(r => byId[r]).map(termChip)));
    body.append(el("p", { class: "t-link" }, el("a", { href: `/terms/${t.id}` }, `Full page: ${t.term} →`)));
    const d = el("details", { class: "term", id: t.id, style: `--c:var(--l-${t.layer})` },
      el("summary", {},
        el("span", { class: "t-name" }, t.term, el("span", { class: "t-layer" }, layerOf[t.layer].name)),
        el("span", { class: "t-short" }, t.short)),
      body);
    d.addEventListener("toggle", () => {
      d.classList.toggle("open", d.open);
      if (d.open) history.replaceState(null, "", `#${t.id}`);
    });
    d._text = `${t.term} ${t.short} ${t.body} ${layerOf[t.layer].name}`.toLowerCase();
    d._layer = t.layer;
    return d;
  });
  list.replaceChildren(...cards); // swaps out the server-rendered list from build.mjs

  filters.append(el("button", { class: "chip", type: "button", "data-f": "all", onclick: () => setFilter("all") }, "All"),
    ...LAYERS.map(l => el("button", { class: "chip", type: "button", "data-f": l.id, onclick: () => setFilter(l.id) },
      el("span", { class: "dot", style: `background:var(--l-${l.id})` }), l.name)));

  function apply() {
    const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const c of cards) {
      const ok = (filter === "all" || c._layer === filter) && words.every(w => c._text.includes(w));
      c.hidden = !ok; if (ok) shown++;
    }
    $("#enc-empty").hidden = shown > 0;
    filters.querySelectorAll(".chip").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === filter));
  }
  function setFilter(f) { filter = f; apply(); }
  q.addEventListener("input", apply);

  function openTerm(id, behavior = "smooth") {
    const c = document.getElementById(id);
    if (!c) return;
    if (c.hidden) { q.value = ""; filter = "all"; apply(); }
    c.open = true;
    c.scrollIntoView({ block: "start", behavior });
    c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash");
  }
  apply();
  // Wait for the browser's own hash jump, then open and scroll to the entry.
  if (location.hash && byId[location.hash.slice(1)]) {
    addEventListener("load", () => setTimeout(() => openTerm(location.hash.slice(1), "instant"), 50), { once: true });
  }
})();
