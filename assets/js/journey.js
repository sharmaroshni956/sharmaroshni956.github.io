// "My journey": a map that follows the story cards as you scroll.
// Nepal -> India -> Madison, South Dakota -> (data engineering in the US) -> Orono, Maine.
(() => {
  const svg = document.getElementById("journey-map");
  if (!svg || !window.d3 || !window.topojson) return;
  const NS = "http://www.w3.org/2000/svg";
  const motionOK = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const label = document.getElementById("map-label");
  const steps = [...document.querySelectorAll(".step")];

  // places on the map: [longitude, latitude]
  const STOPS = [
    { name: "Nepal", ll: [84.1, 28.3] },
    { name: "India", ll: [78.5, 23.0] },
    { name: "Madison, SD", ll: [-97.11, 44.0] },
    { name: "Orono, ME", ll: [-68.67, 44.9] },
  ];
  // what each story card shows: map area, which stops are reached, which highlight
  const box = (w, s, e, n) => ({ type: "Polygon", coordinates: [[[w, s], [w, n], [e, n], [e, s], [w, s]]] });
  const VIEWS = [
    { center: 84, shape: box(68, 8, 98, 37), reached: 1, title: "Nepal", home: [524] },
    { center: 82, shape: box(66, 6, 98, 37), reached: 2, title: "India", home: [356] },
    { center: -96, shape: box(-125, 24, -66, 50), reached: 3, title: "Madison, South Dakota", home: [] },
    { center: -96, shape: box(-125, 24, -66, 50), reached: 3, title: "United States", home: [840] },
    { center: -72, shape: box(-80.5, 39, -64, 48.5), reached: 4, title: "Orono, Maine", home: [], lit: true },
  ];
  const LIT_STATES = ["23", "33", "50"];   // Maine, New Hampshire, Vermont

  const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  Promise.all([fetch("assets/geo/countries-110m.json").then((r) => r.json()), fetch("assets/geo/states-10m.json").then((r) => r.json())]).then(([world, us]) => {
    const countries = topojson.feature(world, world.objects.countries).features;
    const states = topojson.feature(us, us.objects.states).features;
    const projection = d3.geoEqualEarth(), path = d3.geoPath(projection);
    const gGrat = el("path", { class: "grat" }, svg);
    const landEls = countries.map((f) => el("path", { class: "land" }, svg));
    const stateEls = states.map((f) => el("path", { class: "state" }, svg));
    const route = el("path", { class: "route" }, svg);
    const pins = STOPS.map((s) => {
      const g = el("g", { class: "pin" }, svg);
      el("circle", { class: "halo", r: 9 }, g); el("circle", { r: 7 }, g);
      const t = el("text", { x: 12, y: 5 }, g); t.textContent = s.name;
      return g;
    });
    const legs = STOPS.slice(1).map((s, i) => d3.geoInterpolate(STOPS[i].ll, s.ll));

    let W = 0, H = 0, view = null, step = 0, drawn = 0;   // drawn = how much of the route is shown (0..3)
    function viewFor(i) {
      const v = VIEWS[i], pad = Math.min(W, H) * 0.08;
      const p = d3.geoEqualEarth().rotate([-v.center, 0]).fitExtent([[pad, pad], [W - pad, H - pad]], v.shape);
      return { lon: v.center, scale: p.scale(), tx: p.translate()[0], ty: p.translate()[1] };
    }
    function render() {
      projection.rotate([-view.lon, 0]).scale(view.scale).translate([view.tx, view.ty]);
      gGrat.setAttribute("d", path(d3.geoGraticule10()));
      const home = VIEWS[step].home;
      countries.forEach((f, i) => { landEls[i].setAttribute("d", path(f) || ""); landEls[i].classList.toggle("home", home.includes(+f.id)); });
      const zoomedUS = view.scale > Math.min(W, H) * 1.1 && view.lon < -40;
      states.forEach((f, i) => {
        stateEls[i].setAttribute("d", zoomedUS ? path(f) || "" : "");
        stateEls[i].classList.toggle("lit", !!VIEWS[step].lit && LIT_STATES.includes(String(f.id)));
      });
      // route: whole legs, plus part of the next one while it is being drawn
      const coords = [];
      for (let k = 0; k < legs.length; k++) {
        const f = Math.max(0, Math.min(1, drawn - k));
        if (f <= 0) break;
        for (let j = 0; j <= 40; j++) coords.push(legs[k]((j / 40) * f));
      }
      route.setAttribute("d", coords.length > 1 ? path({ type: "LineString", coordinates: coords }) || "" : "");
      STOPS.forEach((s, i) => {
        const xy = projection(s.ll), show = i < VIEWS[step].reached && xy && xy[0] > -40 && xy[0] < W + 40 && xy[1] > -40 && xy[1] < H + 40;
        pins[i].style.display = show ? "" : "none";
        if (xy) pins[i].setAttribute("transform", `translate(${xy[0]},${xy[1]})`);
      });
    }
    function size() {
      const r = svg.getBoundingClientRect(); W = r.width; H = r.height;
      if (!W || !H) return;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      view = viewFor(step); render();
    }
    let anim = 0;
    function go(i) {
      if (i === step && view) return;
      const from = view, to = viewFor(i), d0 = drawn, d1 = VIEWS[i].reached - 1;
      step = i; label.textContent = VIEWS[i].title;
      if (!motionOK || !from) { view = to; drawn = d1; render(); return; }
      const far = Math.abs(to.lon - from.lon) > 90;               // a long trip: zoom out on the way
      const t0 = performance.now(), dur = far ? 2200 : 1300, id = ++anim;
      const e = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      (function frame(now) {
        if (id !== anim) return;
        const t = Math.min(1, (now - t0) / dur), k = e(t);
        const dip = far ? Math.sin(Math.PI * k) * 1.25 : 0;
        view = { lon: from.lon + (to.lon - from.lon) * k,
                 scale: Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * k - dip),
                 tx: from.tx + (to.tx - from.tx) * k, ty: from.ty + (to.ty - from.ty) * k };
        drawn = d0 + (d1 - d0) * Math.min(1, t * 1.15);
        render();
        if (t < 1) requestAnimationFrame(frame);
      })(t0);
    }
    // whichever card crosses the middle of the screen drives the map
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (!en.isIntersecting) return;
      const i = +en.target.dataset.step;
      steps.forEach((s) => s.classList.toggle("on", s === en.target));
      go(i);
    }), { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach((s) => io.observe(s));
    steps[0].classList.add("on");
    label.textContent = VIEWS[0].title;
    new ResizeObserver(size).observe(svg);
    size();
  }).catch(() => { svg.closest(".journey-map").hidden = true; });
})();
