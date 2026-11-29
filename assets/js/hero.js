// Hero animation: pastel data points that rearrange themselves
// raw data (scatter) -> bar chart -> trend line -> a Maine conifer, and around again.
// Points scatter away from the cursor and drift back.
(() => {
  const canvas = document.getElementById("morph");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const motionOK = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stageEls = [...document.querySelectorAll(".stages span")];
  const HOLD = 2600, MOVE = 1800;

  let W = 0, H = 0, dpr = 1, N = 0, parts = [], shapes = [], stage = 0, t0 = 0, raf = 0, visible = true;
  const mouse = { x: -1e4, y: -1e4 };
  let P = {};
  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const hex = (n) => { const h = cs.getPropertyValue(n).trim().replace("#", ""); const v = parseInt(h, 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    P = { lav: hex("--lav"), mint: hex("--mint"), peach: hex("--peach"), pink: hex("--pink"), sky: hex("--sky"), butter: hex("--butter"),
          lavD: hex("--lav-d"), mintD: hex("--mint-d"), peachD: hex("--peach-d"), pinkD: hex("--pink-d"), skyD: hex("--sky-d") };
  }

  // seeded random numbers so the shapes look the same every visit
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  // ---- the four shapes, in a 0..1 square
  function scatter() {
    const pts = [], centers = [[0.3, 0.35], [0.68, 0.3], [0.5, 0.7]], cols = [P.lav, P.pink, P.sky, P.mint, P.peach, P.butter];
    for (let i = 0; i < N; i++) {
      if (rnd() < 0.18) pts.push([0.08 + rnd() * 0.84, 0.08 + rnd() * 0.84, pick(cols)]);
      else { const c = centers[i % 3]; pts.push([c[0] + gauss() * 0.085, c[1] + gauss() * 0.085, pick(cols)]); }
    }
    return pts;
  }
  function bars() {
    const hs = [0.32, 0.5, 0.42, 0.66, 0.56, 0.8, 0.7], cols = [P.lav, P.sky, P.mint, P.peach, P.pink, P.lavD, P.mintD];
    const x0 = 0.12, w = 0.76 / hs.length, base = 0.84, total = hs.reduce((a, b) => a + b, 0), pts = [];
    for (let i = 0; i < N; i++) {
      let r = rnd() * total, b = 0;
      while (r > hs[b]) { r -= hs[b]; b++; }
      pts.push([x0 + b * w + w * 0.12 + rnd() * w * 0.76, base - rnd() * hs[b] * 0.78, cols[b]]);
    }
    return pts;
  }
  function trend() {
    const f = (x) => 0.74 - 0.42 * (x - 0.1) / 0.8 - 0.06 * Math.sin(x * 15) - 0.03 * Math.sin(x * 37);
    const pts = [];
    for (let i = 0; i < N; i++) {
      const x = 0.1 + rnd() * 0.8;
      if (i % 5 < 3) pts.push([x, f(x) + gauss() * 0.008, rnd() < 0.5 ? P.lavD : P.pinkD]);      // the line
      else pts.push([x, f(x) + 0.02 + rnd() * (0.84 - f(x) - 0.02), rnd() < 0.5 ? P.sky : P.lav]); // shaded area under it
    }
    return pts;
  }
  function tree() {
    const tiers = [[0.5, 0.1, 0.17, 0.36], [0.5, 0.25, 0.25, 0.56], [0.5, 0.42, 0.33, 0.78]];   // apex x, apex y, half width, base y
    const inTree = (x, y) => tiers.some(([ax, ay, hw, by]) => y >= ay && y <= by && Math.abs(x - ax) <= hw * (y - ay) / (by - ay));
    const pts = [];
    while (pts.length < N) {
      if (rnd() < 0.08) { pts.push([0.47 + rnd() * 0.06, 0.78 + rnd() * 0.1, P.peachD]); continue; }   // trunk
      const x = 0.15 + rnd() * 0.7, y = 0.08 + rnd() * 0.72;
      if (inTree(x, y)) pts.push([x, y, rnd() < 0.06 ? P.butter : rnd() < 0.55 ? P.mintD : P.mint]);
    }
    return pts;
  }
  function buildShapes() {
    seed = 7;
    shapes = [scatter(), bars(), trend(), tree()].map((s) => s.map((p) => [p[0] + (rnd() - 0.5) * 0.004, p[1], p[2]]).sort((a, b) => a[0] - b[0]));
  }

  function toPx(u, v) {
    const s = Math.min(W, H) * 0.86, ox = (W - s) / 2, oy = (H - s) / 2 - H * 0.03;
    return [ox + u * s, oy + v * s];
  }

  function size() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = W < 420 ? 420 : 760;
    if (n !== N || !parts.length) { N = n; init(); }
    draw(performance.now());
  }
  function init() {
    readPalette(); buildShapes();
    const first = motionOK ? 0 : 3;
    parts = shapes[first].map((p, i) => ({ u: p[0], v: p[1], su: p[0], sv: p[1], tu: p[0], tv: p[1], c: p[2].slice(), sc: p[2], tc: p[2],
      delay: rnd() * 380, curve: (rnd() - 0.5) * 0.12, r: 1.8 + rnd() * 1.6, ph: rnd() * 6.28, ox: 0, oy: 0 }));
    stage = first; setStage(stage); t0 = performance.now();
  }
  function setStage(s) { stageEls.forEach((el) => el.classList.toggle("on", +el.dataset.stage === s)); }
  function startMove() {
    const next = (stage + 1) % shapes.length, tgt = shapes[next];
    parts.forEach((p, i) => { p.su = p.u; p.sv = p.v; p.sc = p.c.slice(); p.tu = tgt[i][0]; p.tv = tgt[i][1]; p.tc = tgt[i][2]; });
    stage = next; setStage(stage);
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  let moving = false;
  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    const el = now - t0;
    if (motionOK) {
      if (!moving && el > HOLD) { startMove(); moving = true; t0 = now; }
      else if (moving && el > MOVE + 400) { moving = false; t0 = now; }
    }
    const tm = now - t0;
    for (const p of parts) {
      if (moving) {
        const k = ease(Math.max(0, Math.min(1, (tm - p.delay) / MOVE)));
        p.u = p.su + (p.tu - p.su) * k + Math.sin(Math.PI * k) * p.curve;
        p.v = p.sv + (p.tv - p.sv) * k - Math.sin(Math.PI * k) * p.curve * 0.6;
        for (let j = 0; j < 3; j++) p.c[j] = p.sc[j] + (p.tc[j] - p.sc[j]) * k;
      }
      let [x, y] = toPx(p.u, p.v);
      if (motionOK) {
        x += Math.sin(now / 900 + p.ph) * 0.8; y += Math.cos(now / 1100 + p.ph) * 0.8;
        const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy, R = 70;
        if (d2 < R * R) { const d = Math.sqrt(d2) || 1, f = (R - d) / R; p.ox += (dx / d) * f * 6; p.oy += (dy / d) * f * 6; }
        p.ox *= 0.9; p.oy *= 0.9; x += p.ox; y += p.oy;
      }
      ctx.fillStyle = `rgb(${p.c[0] | 0},${p.c[1] | 0},${p.c[2] | 0})`;
      ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill();
    }
    // a faint baseline under the chart shapes
    if (stage === 1 || stage === 2) {
      const [ax, ay] = toPx(0.08, 0.845), [bx] = toPx(0.92, 0.845);
      ctx.strokeStyle = `rgba(${P.lavD.join(",")},0.35)`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, ay); ctx.stroke();
    }
  }
  function loop(now) { raf = 0; draw(now); if (visible && !document.hidden) raf = requestAnimationFrame(loop); }
  function run() { if (!raf && motionOK && visible && !document.hidden) raf = requestAnimationFrame(loop); }

  canvas.parentElement.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  canvas.parentElement.addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e4; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => { t0 = performance.now(); run(); });
  addEventListener("themechange", () => { readPalette(); buildShapes(); parts.forEach((p, i) => { p.tc = shapes[stage][i][2]; p.c = p.tc.slice(); p.sc = p.tc; }); draw(performance.now()); });
  new ResizeObserver(size).observe(canvas);
  size(); run();
})();
