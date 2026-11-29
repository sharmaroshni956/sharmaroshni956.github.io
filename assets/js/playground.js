// "Play with data": four small interactive toys.
// EVERY NUMBER HERE IS RANDOMLY GENERATED, for representation purposes only. None of it is real data.
(() => {
  if (!window.d3) return;
  const motionOK = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const DUR = motionOK ? 700 : 0;

  // ------------------------------------------------------------------ tabs
  const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
  const inits = {}, started = {};
  function show(tab) {
    tabs.forEach((t) => { const on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute("aria-controls")).hidden = !on; });
    const id = tab.getAttribute("aria-controls");
    if (!started[id] && inits[id]) { started[id] = true; inits[id](); }
    dispatchEvent(new Event("toyshown"));
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => show(t));
    t.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); show(n); }
    });
  });
  // start the first toy when the section comes into view
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); show(tabs.find((t) => t.getAttribute("aria-selected") === "true")); } }, { rootMargin: "200px" })
    .observe(document.getElementById("playground"));

  const sizeOf = (node) => { const r = node.getBoundingClientRect(); return [r.width, r.height]; };

  // ------------------------------------------------------------------ 1. price explorer
  inits["toy-prices"] = () => {
    const svg = d3.select("#price-chart"), mini = d3.select("#price-brush"), tip = document.getElementById("price-tip");
    const STATES = [{ id: "ME", name: "Maine", c: "--lav-d" }, { id: "NH", name: "New Hampshire", c: "--mint-d" }, { id: "VT", name: "Vermont", c: "--peach-d" }];
    let product = "saw", on = new Set(["ME", "NH", "VT"]), seed = 2026, data, x, x2, y, W, H, MW, MH, window_ = null;
    const M = { t: 22, r: 18, b: 34, l: 48 };

    function makeData(s) {   // random monthly index, 2006 -> 2026, with trend, seasons and a few shocks
      const r = rng(s), months = d3.timeMonths(new Date(2006, 0, 1), new Date(2026, 10, 1)), out = {};
      for (const st of STATES) for (const p of ["saw", "pulp"]) {
        let v = p === "saw" ? 95 + r() * 40 : 45 + r() * 20, ar = 0;
        const drift = (p === "saw" ? 0.12 : -0.03) + (r() - 0.5) * 0.12, shockAt = 20 + Math.floor(r() * 200), shock = (r() - 0.6) * 18;
        out[st.id + p] = months.map((m, i) => {
          ar = ar * 0.8 + gauss(r) * (p === "saw" ? 2 : 1.1);
          const season = Math.cos((m.getMonth() / 12) * 2 * Math.PI) * (p === "saw" ? 4 : 2.5);
          const hit = i >= shockAt && i < shockAt + 14 ? shock * Math.sin(((i - shockAt) / 14) * Math.PI) : 0;
          v += drift;
          return { date: m, value: Math.max(5, v + season + ar + hit) };
        });
      }
      return out;
    }
    const g = svg.append("g"), gx = g.append("g").attr("class", "axis"), gy = g.append("g").attr("class", "axis gridline");
    const defs = svg.append("defs"), clip = defs.append("clipPath").attr("id", "pclip").append("rect");
    STATES.forEach((s) => { const lg = defs.append("linearGradient").attr("id", "pg-" + s.id).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
      lg.append("stop").attr("offset", 0).attr("class", "c0").attr("stop-opacity", 0.22); lg.append("stop").attr("offset", 0.85).attr("class", "c1").attr("stop-opacity", 0); });
    const gLines = g.append("g").attr("clip-path", "url(#pclip)");
    const hover = g.append("g").style("display", "none");
    hover.append("line").attr("class", "cross").attr("stroke", "currentColor").attr("opacity", 0.25).attr("stroke-dasharray", "3 3");
    const mg = mini.append("g"), mLines = mg.append("g"), brushG = mg.append("g");
    const line = d3.line().x((d) => x(d.date)).y((d) => y(d.value)).curve(d3.curveMonotoneX);
    const area = d3.area().x((d) => x(d.date)).y1((d) => y(d.value)).curve(d3.curveMonotoneX);

    // state toggles
    const tog = d3.select(".state-toggles");
    STATES.forEach((s) => tog.append("button").attr("type", "button").attr("aria-pressed", "true").style("--sc", `var(${s.c})`).text(s.id).attr("title", s.name)
      .on("click", function () { if (on.has(s.id) && on.size > 1) on.delete(s.id); else on.add(s.id); this.setAttribute("aria-pressed", on.has(s.id)); draw(true); }));
    document.querySelectorAll("[data-product]").forEach((b) => b.addEventListener("click", () => {
      product = b.dataset.product;
      document.querySelectorAll("[data-product]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      draw(true);
    }));
    document.getElementById("price-new").addEventListener("click", () => { seed = Math.floor(Math.random() * 1e9); data = makeData(seed); draw(true); });

    let brush = null;
    function draw(animate, first, fromBrush) {
      [W, H] = sizeOf(svg.node()); [MW, MH] = sizeOf(mini.node());
      if (W < 60 || MW < 60) return;
      svg.attr("viewBox", `0 0 ${W} ${H}`); mini.attr("viewBox", `0 0 ${MW} ${MH}`);
      g.attr("transform", `translate(${M.l},${M.t})`);
      const iw = W - M.l - M.r, ih = H - M.t - M.b;
      clip.attr("width", iw).attr("height", ih + 2).attr("y", -1);
      const series = STATES.filter((s) => on.has(s.id)).map((s) => ({ ...s, values: data[s.id + product] }));
      const all = STATES.flatMap((s) => data[s.id + product]);
      x2 = d3.scaleTime().domain(d3.extent(all, (d) => d.date)).range([M.l, MW - M.r]);
      x = d3.scaleTime().domain(window_ || x2.domain()).range([0, iw]);
      const vis = series.flatMap((s) => s.values.filter((d) => d.date >= x.domain()[0] && d.date <= x.domain()[1]));
      const [lo, hi] = d3.extent(vis.length ? vis : all, (d) => d.value);
      y = d3.scaleLinear().domain([lo - (hi - lo) * 0.12, hi + (hi - lo) * 0.12]).nice().range([ih, 0]);
      area.y0(ih);
      const t = d3.transition().duration(animate ? DUR : 0);
      gx.attr("transform", `translate(0,${ih})`).transition(t).call(d3.axisBottom(x).ticks(W < 560 ? 4 : 8).tickSizeOuter(0));
      gy.transition(t).call(d3.axisLeft(y).ticks(6).tickSize(-iw));
      const grp = gLines.selectAll("g.s").data(series, (d) => d.id).join((enter) => {
        const e = enter.append("g").attr("class", "s");
        e.append("path").attr("class", "a").attr("opacity", 0);
        e.append("path").attr("class", "l").attr("fill", "none").attr("stroke-width", 2.6).attr("stroke-linecap", "round");
        return e;
      });
      STATES.forEach((s) => defs.selectAll(`#pg-${s.id} stop`).attr("stop-color", css(s.c)));
      grp.select("path.a").attr("fill", (d) => `url(#pg-${d.id})`).transition(t).attr("opacity", series.length > 1 ? 0.7 : 1).attr("d", (d) => area(d.values));
      grp.select("path.l").attr("stroke", (d) => css(d.c)).transition(t).attr("d", (d) => line(d.values));
      if (first && motionOK) grp.select("path.l").each(function () {
        const L = this.getTotalLength(); d3.select(this).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L)
          .transition().duration(1800).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", function () { d3.select(this).attr("stroke-dasharray", null); });
      });
      // overview + brush
      const my = d3.scaleLinear().domain(d3.extent(all, (d) => d.value)).range([MH - 8, 8]);
      mLines.selectAll("path").data(series, (d) => d.id).join("path").attr("fill", "none").attr("stroke-width", 1.4)
        .attr("stroke", (d) => css(d.c)).attr("d", (d) => d3.line().x((p) => x2(p.date)).y((p) => my(p.value))(d.values));
      if (!fromBrush) {   // (re)build the brush only when not in the middle of dragging it
        brush = d3.brushX().extent([[M.l, 2], [MW - M.r, MH - 2]]).on("brush end", (ev) => {
          if (!ev.sourceEvent) return;
          window_ = ev.selection ? ev.selection.map(x2.invert) : null;
          draw(ev.type === "end", false, true);
        });
        brushG.call(brush);
        brushG.call(brush.move, window_ ? window_.map(x2) : null);
        brushG.selectAll(".selection").attr("fill", css("--lav")).attr("fill-opacity", 0.35).attr("stroke", css("--lav-d"));
      }
      stats(series);
      // hover readout
      hover.selectAll("circle").data(series, (d) => d.id).join("circle").attr("r", 5).attr("fill", (d) => css(d.c)).attr("stroke", css("--card")).attr("stroke-width", 2);
      hover.select("line").attr("y1", 0).attr("y2", ih);
      svg.on("pointermove", (ev) => {
        const [px] = d3.pointer(ev, g.node());
        if (px < 0 || px > iw) { hover.style("display", "none"); tip.hidden = true; return; }
        const date = x.invert(px), i = d3.bisector((d) => d.date).center(series[0].values, date), d0 = series[0].values[i];
        hover.style("display", null); hover.select("line").attr("x1", x(d0.date)).attr("x2", x(d0.date));
        hover.selectAll("circle").attr("cx", x(d0.date)).attr("cy", (s) => y(s.values[i].value));
        tip.innerHTML = `<b>${d3.timeFormat("%b %Y")(d0.date)}</b><br>` + series.map((s) => `<i style="background:${css(s.c)}"></i>${s.name}: ${s.values[i].value.toFixed(1)}`).join("<br>");
        const bx = x(d0.date) + M.l, flip = bx > W * 0.62;
        tip.style.left = bx + "px"; tip.style.top = H / 2 + "px"; tip.style.transform = flip ? "translate(calc(-100% - 14px), -50%)" : ""; tip.hidden = false;
      }).on("pointerleave", () => { hover.style("display", "none"); tip.hidden = true; });
    }
    function stats(series) {
      const [a, b] = x.domain(), fmt = d3.timeFormat("%b %Y");
      const parts = series.map((s) => {
        const v = s.values.filter((d) => d.date >= a && d.date <= b);
        if (v.length < 2) return "";
        const ch = (v[v.length - 1].value / v[0].value - 1) * 100, top = d3.greatest(v, (d) => d.value);
        return `<b>${s.name}</b> ${ch >= 0 ? "rose" : "fell"} ${Math.abs(ch).toFixed(0)}%, peaking in ${fmt(top.date)}`;
      }).filter(Boolean);
      document.getElementById("price-stats").innerHTML = `${fmt(a)} – ${fmt(b)}, ${product === "saw" ? "sawlogs" : "pulpwood"} (made-up numbers): ` + parts.join("; ") + ".";
    }
    data = makeData(seed);
    draw(false, true);
    new ResizeObserver(() => draw(false)).observe(svg.node());
    addEventListener("themechange", () => draw(false));
  };

  // ------------------------------------------------------------------ 2. pipeline
  inits["toy-pipeline"] = () => {
    const canvas = document.getElementById("pipe-canvas"), ctx = canvas.getContext("2d");
    const badBox = document.getElementById("pipe-bad");
    const nIn = document.getElementById("pipe-in"), nOk = document.getElementById("pipe-ok"), nBad = document.getElementById("pipe-bad-n");
    let W, H, dpr, recs = [], counts = { in: 0, ok: 0, bad: 0 }, bars = [0, 0, 0], raf = 0, queue = 0, r = rng(99), visible = true;
    const SRC = [{ name: "API", icon: "🌐", c: "--lav" }, { name: "Database", icon: "🗄️", c: "--sky" }, { name: "Files", icon: "📄", c: "--peach" }];
    function layout() {
      const rr = canvas.getBoundingClientRect(); if (rr.width < 60) return; dpr = Math.min(devicePixelRatio || 1, 2); W = rr.width; H = rr.height;
      canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const P = () => {   // positions of every box
      const cy = H * 0.44, col = (k) => W * (0.08 + k * 0.168);
      return {
        src: SRC.map((s, i) => [col(0), H * (0.18 + i * 0.26)]),
        ext: [col(1), cy], tr: [col(2), cy], load: [col(3), cy], wh: [col(4), cy], dash: [col(5), cy], q: [col(2), H * 0.86],
      };
    };
    function box(x, y, w, h, fill, label, icon) {
      ctx.fillStyle = fill; ctx.strokeStyle = css("--rule"); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = css("--ink"); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const small = W < 600;
      if (icon) { ctx.font = `${small ? 15 : 20}px sans-serif`; ctx.fillText(icon, x, y - (small ? 7 : 9)); }
      ctx.font = `600 ${small ? 10 : 13}px "DM Sans", sans-serif`; ctx.fillText(label, x, y + (icon ? (small ? 10 : 13) : 0));
    }
    function pathPts(rec) {   // the route a record follows
      const p = P(), s = p.src[rec.src];
      return rec.bad ? [s, p.ext, p.tr, p.q] : [s, p.ext, p.tr, p.load, p.wh];
    }
    function spawn(n) { queue += n; run(); }
    function frame(now) {
      raf = 0;
      if (queue > 0 && (!recs.length || now - recs[recs.length - 1].born > 50)) {
        queue--; const bad = badBox.checked && r() < 0.24, src = Math.floor(r() * 3);
        recs.push({ src, bad, t: 0, born: now, sp: 0.006 + r() * 0.003, done: false }); counts.in++; nIn.textContent = counts.in;
      }
      ctx.clearRect(0, 0, W, H);
      const p = P(), bw = Math.min(110, W * 0.13), bh = Math.min(66, H * 0.2);
      // pipes
      ctx.strokeStyle = css("--rule"); ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); p.src.forEach((s) => { ctx.moveTo(s[0], s[1]); ctx.lineTo(p.ext[0], p.ext[1]); }); ctx.moveTo(p.ext[0], p.ext[1]); ctx.lineTo(p.dash[0], p.dash[1]); ctx.moveTo(p.tr[0], p.tr[1]); ctx.lineTo(p.q[0], p.q[1]); ctx.stroke();
      // records (drawn first, so they disappear "inside" each box)
      for (const rec of recs) {
        const pts = pathPts(rec), seg = pts.length - 1;
        rec.t = Math.min(seg, rec.t + rec.sp * seg * (motionOK ? 1 : 10));
        const k = Math.floor(Math.min(rec.t, seg - 1e-6)), f = rec.t - k, a = pts[k], b = pts[k + 1];
        const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
        const caught = rec.bad && rec.t >= 2;
        ctx.fillStyle = rec.bad ? (caught ? css("--pink-d") : css("--ink")) : css(SRC[rec.src].c + "-d") || css("--lav-d");
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.283); ctx.fill();
        if (rec.bad) { ctx.strokeStyle = css("--card"); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 2.5, y - 2.5); ctx.lineTo(x + 2.5, y + 2.5); ctx.moveTo(x + 2.5, y - 2.5); ctx.lineTo(x - 2.5, y + 2.5); ctx.stroke(); }
        if (rec.t >= seg && !rec.done) {
          rec.done = true;
          if (rec.bad) { counts.bad++; nBad.textContent = counts.bad; } else { counts.ok++; bars[rec.src]++; nOk.textContent = counts.ok; }
        }
      }
      // boxes
      p.src.forEach((s, i) => box(s[0], s[1], bw, bh * 0.85, css(SRC[i].c), SRC[i].name, SRC[i].icon));
      box(p.ext[0], p.ext[1], bw, bh, css("--card"), "Extract", "⬇️");
      box(p.tr[0], p.tr[1], bw, bh, css("--card"), "Transform + checks", "🧹");
      box(p.load[0], p.load[1], bw, bh, css("--card"), "Load", "⬆️");
      box(p.wh[0], p.wh[1], bw, bh, css("--mint"), "Warehouse", "🏛️");
      box(p.q[0], p.q[1], bw, bh * 0.8, css("--pink"), "Quarantine", "🚫");
      // dashboard with growing bars
      const dx = p.dash[0] - bw / 2, dy = p.dash[1] - bh, dw = bw, dh = bh * 2;
      ctx.fillStyle = css("--card"); ctx.strokeStyle = css("--rule"); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(dx, dy, dw, dh, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = css("--ink"); ctx.font = `600 ${W < 600 ? 10 : 13}px "DM Sans", sans-serif`; ctx.textAlign = "center"; ctx.fillText("📊 Dashboard", p.dash[0], dy + 16);
      const maxB = Math.max(10, ...bars);
      bars.forEach((v, i) => {
        const bwid = dw / 5, hgt = (dh - 40) * (v / maxB), bx = dx + bwid * (0.8 + i * 1.3);
        ctx.fillStyle = css(SRC[i].c); ctx.beginPath(); ctx.roundRect(bx, dy + dh - 10 - hgt, bwid, Math.max(2, hgt), 4); ctx.fill();
      });
      recs = recs.filter((rc) => !rc.done);
      if ((recs.length || queue) && visible) raf = requestAnimationFrame(frame);
    }
    function run() { if (!raf) raf = requestAnimationFrame(frame); }
    document.getElementById("pipe-run").addEventListener("click", () => spawn(40));
    layout(); new ResizeObserver(() => { layout(); run(); if (!recs.length) frame(performance.now()); }).observe(canvas);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(canvas);
    addEventListener("themechange", () => frame(performance.now()));
    spawn(24);
  };

  // ------------------------------------------------------------------ 3. regression lab
  inits["toy-regression"] = () => {
    const svg = d3.select("#reg-chart"), M = { t: 18, r: 18, b: 36, l: 44 };
    let W, H, x, y, pts = [], seed = 5;
    const g = svg.append("g"), gx = g.append("g").attr("class", "axis gridline"), gy = g.append("g").attr("class", "axis gridline");
    const hit = g.append("rect").attr("fill", "transparent");
    const band = g.append("path").attr("opacity", 0.35), gRes = g.append("g"), fit = g.append("line").attr("stroke-width", 3).attr("stroke-linecap", "round"), gPts = g.append("g");
    const showRes = document.getElementById("reg-resid");
    function randomPts() {
      const r = rng(seed++), a = 1 + r() * 2, b = 0.35 + r() * 0.5, s = 0.6 + r() * 1.2;
      pts = d3.range(16 + Math.floor(r() * 8)).map(() => { const xv = 0.5 + r() * 9; return { x: xv, y: Math.max(0.2, Math.min(9.8, a + b * xv + gauss(r) * s)) }; });
    }
    function ols(p) {
      const n = p.length, mx = d3.mean(p, (d) => d.x), my = d3.mean(p, (d) => d.y);
      const sxx = d3.sum(p, (d) => (d.x - mx) ** 2), sxy = d3.sum(p, (d) => (d.x - mx) * (d.y - my)), syy = d3.sum(p, (d) => (d.y - my) ** 2);
      const b = sxx ? sxy / sxx : 0, a = my - b * mx, sse = d3.sum(p, (d) => (d.y - (a + b * d.x)) ** 2);
      return { a, b, r2: syy ? 1 - sse / syy : 0, s: n > 2 ? Math.sqrt(sse / (n - 2)) : 0, mx, sxx, n };
    }
    function draw(animate) {
      [W, H] = sizeOf(svg.node()); if (W < 60) return; svg.attr("viewBox", `0 0 ${W} ${H}`);
      const iw = W - M.l - M.r, ih = H - M.t - M.b;
      g.attr("transform", `translate(${M.l},${M.t})`);
      x = d3.scaleLinear().domain([0, 10]).range([0, iw]); y = d3.scaleLinear().domain([0, 10]).range([ih, 0]);
      gx.attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(6).tickSize(-ih)); gy.call(d3.axisLeft(y).ticks(6).tickSize(-iw));
      hit.attr("width", iw).attr("height", ih);
      const t = d3.transition().duration(animate ? 350 : 0);
      const c = gPts.selectAll("circle.pt").data(pts).join((e) => e.append("circle").attr("class", "pt").attr("r", 0)
        .call((s) => s.transition().duration(motionOK ? 400 : 0).ease(d3.easeBackOut).attr("r", 7)));
      c.attr("cx", (d) => x(d.x)).attr("cy", (d) => y(d.y)).attr("fill", css("--pink")).attr("stroke", css("--pink-d")).attr("stroke-width", 2);
      c.call(d3.drag().on("drag", (ev, d) => { const [px, py] = d3.pointer(ev.sourceEvent, g.node()); d.x = Math.max(0, Math.min(10, x.invert(px))); d.y = Math.max(0, Math.min(10, y.invert(py))); draw(false); }));
      if (pts.length >= 2) {
        const m = ols(pts);
        fit.attr("stroke", css("--lav-d")).transition(t).attr("x1", x(0)).attr("y1", y(m.a)).attr("x2", x(10)).attr("y2", y(m.a + m.b * 10)).attr("opacity", 1);
        const xs = d3.range(0, 10.01, 0.25), se = (xv) => m.s * Math.sqrt(1 / m.n + (m.sxx ? (xv - m.mx) ** 2 / m.sxx : 0)) * 2;
        band.attr("fill", css("--lav")).transition(t).attr("d", d3.area().x((xv) => x(xv)).y0((xv) => y(m.a + m.b * xv - se(xv))).y1((xv) => y(m.a + m.b * xv + se(xv)))(xs));
        gRes.selectAll("line").data(showRes.checked ? pts : []).join("line").attr("stroke", css("--peach-d")).attr("stroke-dasharray", "3 3").attr("stroke-width", 1.6)
          .attr("x1", (d) => x(d.x)).attr("x2", (d) => x(d.x)).attr("y1", (d) => y(d.y)).attr("y2", (d) => y(m.a + m.b * d.x));
        document.getElementById("reg-stats").innerHTML = `Fitted line: <b>y = ${m.b.toFixed(2)}x ${m.a >= 0 ? "+" : "−"} ${Math.abs(m.a).toFixed(2)}</b> · R² = <b>${m.r2.toFixed(2)}</b> · ${pts.length} points · shaded band: roughly 95% confidence for the line (random data).`;
      } else {
        fit.attr("opacity", 0); band.attr("d", null); gRes.selectAll("line").remove();
        document.getElementById("reg-stats").textContent = "Add at least two points to fit a line.";
      }
    }
    hit.on("click", (ev) => { const [px, py] = d3.pointer(ev); pts.push({ x: x.invert(px), y: y.invert(py) }); draw(true); });
    document.getElementById("reg-random").addEventListener("click", () => { randomPts(); gPts.selectAll("circle").remove(); draw(true); });
    document.getElementById("reg-clear").addEventListener("click", () => { pts = []; gPts.selectAll("circle").remove(); draw(true); });
    showRes.addEventListener("change", () => draw(false));
    randomPts(); draw(true);
    new ResizeObserver(() => draw(false)).observe(svg.node());
    addEventListener("themechange", () => draw(false));
  };

  // ------------------------------------------------------------------ 4. k-means
  inits["toy-clusters"] = () => {
    const svg = d3.select("#km-chart"), kInput = document.getElementById("k"), kVal = document.getElementById("k-val");
    const COLS = ["--lav-d", "--mint-d", "--peach-d", "--pink-d", "--sky-d", "--butter-d"];
    let W, H, pts = [], cents = [], timer = null, iter = 0, seed = 11, settled = false;
    const gV = svg.append("g"), gP = svg.append("g"), gC = svg.append("g");
    function newData() {
      const r = rng(seed++), blobs = 3 + Math.floor(r() * 3), centers = [];
      for (let tries = 0; centers.length < blobs && tries < 500; tries++) { const c = [0.14 + r() * 0.72, 0.14 + r() * 0.72]; if (centers.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) > 0.3)) centers.push(c); }
      pts = d3.range(170).map((i) => { const c = centers[i % blobs]; return { x: c[0] + gauss(r) * 0.07, y: c[1] + gauss(r) * 0.07, k: -1 }; });
      cents = []; iter = 0; stop(); draw(); stats("Press Run to group the points.");
    }
    const sx = () => d3.scaleLinear().domain([0, 1]).range([20, W - 20]), sy = () => d3.scaleLinear().domain([0, 1]).range([H - 20, 20]);
    function draw(animate) {
      [W, H] = sizeOf(svg.node()); if (W < 60) return; svg.attr("viewBox", `0 0 ${W} ${H}`);
      const X = sx(), Y = sy(), t = d3.transition().duration(animate ? 600 : 0);
      gP.selectAll("circle").data(pts).join("circle").attr("r", 5).attr("cx", (d) => X(d.x)).attr("cy", (d) => Y(d.y))
        .attr("stroke", css("--card")).attr("stroke-width", 1).transition(t).attr("fill", (d) => (d.k < 0 ? css("--ink-soft") : css(COLS[d.k]))).attr("opacity", (d) => (d.k < 0 ? 0.45 : 0.9));
      gC.selectAll("g").data(cents).join((e) => { const n = e.append("g"); n.append("circle").attr("r", 13); n.append("text").attr("text-anchor", "middle").attr("dy", 5).attr("font-weight", 700).attr("font-size", 13); return n; })
        .call((s) => { s.select("circle").attr("fill", (d, i) => css(COLS[i])).attr("stroke", css("--card")).attr("stroke-width", 3); s.select("text").attr("fill", css("--card")).text((d, i) => i + 1); })
        .transition(t).attr("transform", (d) => `translate(${X(d[0])},${Y(d[1])})`);
      const vor = cents.length > 1 ? d3.Delaunay.from(cents, (d) => X(d[0]), (d) => Y(d[1])).voronoi([0, 0, W, H]) : null;
      gV.selectAll("path").data(vor ? cents : []).join("path").attr("d", (d, i) => vor.renderCell(i)).attr("fill", (d, i) => css(COLS[i])).attr("opacity", 0.1).attr("stroke", "none");
    }
    function stats(s) { document.getElementById("km-stats").innerHTML = s; }
    function step() {
      const K = cents.length; let moved = 0;
      for (const p of pts) { let best = 0, bd = 1e9; cents.forEach((c, i) => { const d = (p.x - c[0]) ** 2 + (p.y - c[1]) ** 2; if (d < bd) { bd = d; best = i; } }); p.k = best; }
      cents = cents.map((c, i) => { const m = pts.filter((p) => p.k === i); if (!m.length) return c; const n = [d3.mean(m, (p) => p.x), d3.mean(m, (p) => p.y)]; moved += Math.hypot(n[0] - c[0], n[1] - c[1]); return n; });
      iter++;
      const wss = d3.sum(pts, (p) => (p.x - cents[p.k][0]) ** 2 + (p.y - cents[p.k][1]) ** 2);
      draw(true);
      stats(`Step <b>${iter}</b> · ${K} clusters · within-cluster spread <b>${(wss * 100).toFixed(1)}</b>${moved < 1e-4 ? " · <b>settled</b> ✔" : ""} (random data)`);
      if (moved < 1e-4 || iter > 25) { settled = true; stop(); }
    }
    function stop() { clearInterval(timer); timer = null; document.getElementById("km-run").textContent = "▶ Run"; }
    function run() {
      if (timer) { stop(); return; }
      const K = +kInput.value, r = rng(Date.now() % 1e9);
      if (!cents.length || cents.length !== K || settled) {   // a fresh start (k-means++ style: spread-out centres)
        settled = false;
        cents = [[pts[Math.floor(r() * pts.length)].x, pts[Math.floor(r() * pts.length)].y]];
        while (cents.length < K) {
          const d = pts.map((p) => Math.min(...cents.map((c) => (p.x - c[0]) ** 2 + (p.y - c[1]) ** 2)));
          let t = r() * d3.sum(d), i = 0; while (t > d[i]) { t -= d[i]; i++; }
          cents.push([pts[i].x, pts[i].y]);
        }
        pts.forEach((p) => (p.k = -1)); iter = 0; draw(true);
      }
      document.getElementById("km-run").textContent = "⏸ Pause";
      timer = setInterval(step, motionOK ? 800 : 50);
    }
    kInput.addEventListener("input", () => { kVal.textContent = kInput.value; stop(); cents = []; pts.forEach((p) => (p.k = -1)); draw(true); stats("Press Run to group the points."); });
    document.getElementById("km-run").addEventListener("click", run);
    document.getElementById("km-new").addEventListener("click", newData);
    newData();
    new ResizeObserver(() => draw(false)).observe(svg.node());
    addEventListener("themechange", () => draw(false));
  };
})();
