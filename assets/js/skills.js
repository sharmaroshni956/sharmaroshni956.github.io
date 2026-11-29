// "My data stack, as a constellation": every tool from the resume, linked to its group.
// To add a skill, add it to the right list below.
(() => {
  const svg = document.getElementById("skills-graph");
  if (!svg || !window.d3) return;
  const GROUPS = [
    { id: "Data engineering", color: "--lav", skills: ["SSIS", "Informatica PowerCenter", "Talend", "Apache Airflow", "Jenkins", "Apache Spark", "Kafka", "Hadoop", "Hive"] },
    { id: "Languages", color: "--pink", skills: ["Python", "Pandas", "NumPy", "SciPy", "scikit-learn", "R / RStudio", "SQL", "Scala", "Java", "Shell scripting"] },
    { id: "Cloud", color: "--sky", skills: ["AWS S3", "Redshift", "AWS Glue", "Azure Data Lake", "Azure SQL Data Warehouse", "Google Cloud"] },
    { id: "Databases", color: "--mint", skills: ["SQL Server", "PostgreSQL", "MySQL", "Oracle", "SQLite", "MongoDB", "Cassandra", "HBase"] },
    { id: "Analysis and viz", color: "--peach", skills: ["Time-series analysis", "Regression", "Statistical modeling", "Tableau", "Power BI", "QlikView", "Splunk", "matplotlib", "Excel"] },
    { id: "Other", color: "--butter", skills: ["Git", "Data governance", "Metadata management"] },
  ];
  const total = GROUPS.reduce((a, g) => a + g.skills.length, 0);
  const tc = document.getElementById("tool-count");
  if (tc) { tc.dataset.count = total; if (!window.MOTION_OK) tc.textContent = total; }

  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const nodes = [], links = [];
  GROUPS.forEach((g, gi) => {
    nodes.push({ id: g.id, group: gi, hub: true });
    g.skills.forEach((s) => { nodes.push({ id: s, group: gi }); links.push({ source: g.id, target: s }); });
  });
  // the groups are linked to each other too, in a loose ring
  GROUPS.forEach((g, i) => links.push({ source: g.id, target: GROUPS[(i + 1) % GROUPS.length].id, ring: true }));

  const root = d3.select(svg);
  const gLinks = root.append("g"), gNodes = root.append("g");
  const link = gLinks.selectAll("line").data(links).join("line").attr("class", "link").attr("stroke-dasharray", (d) => (d.ring ? "3 6" : null));
  const node = gNodes.selectAll("g").data(nodes).join("g").attr("class", (d) => "node" + (d.hub ? " hub" : ""));
  node.append("circle").attr("r", (d) => (d.hub ? 22 : 9)).attr("stroke-width", (d) => (d.hub ? 3 : 2));
  node.append("text").text((d) => d.id).attr("text-anchor", "middle").attr("dy", (d) => (d.hub ? 40 : 24));
  function paint() {
    node.select("circle").attr("fill", (d) => css(GROUPS[d.group].color)).attr("stroke", (d) => (d.hub ? css("--card") : css(GROUPS[d.group].color + "-d") || css("--card")));
  }
  paint();
  addEventListener("themechange", paint);

  let W = 800, H = 560;
  const small = () => W < 600;
  const sizeLabels = () => nodes.forEach((d) => {   // a box around each dot + its label, used to keep labels apart
    const cw = d.hub ? (small() ? 7.6 : 8.4) : small() ? 5.6 : 6.6;
    d.half = Math.max(d.hub ? 26 : 11, (d.id.length * cw) / 2 + 3);
    d.top = d.hub ? 24 : 11; d.bot = d.hub ? 46 : (small() ? 27 : 29);
  });
  sizeLabels();
  function boxCollide(alpha) {   // push apart any two label boxes that overlap
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], dx = b.x - a.x, dy = b.y - a.y;
      const ox = a.half + b.half + 4 - Math.abs(dx);
      const oy = (dy > 0 ? a.bot + b.top : b.bot + a.top) + 2 - Math.abs(dy);
      if (ox > 0 && oy > 0) {
        const k = 0.45;
        if (ox < oy) { const m = ox * k * Math.sign(dx || 1); a.x -= m; b.x += m; }
        else { const m = oy * k * Math.sign(dy || 1); a.y -= m; b.y += m; }
      }
    }
  }
  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).id((d) => d.id).distance((d) => (d.ring ? 210 : 70)).strength((d) => (d.ring ? 0.15 : 0.9)))
    .force("charge", d3.forceManyBody().strength((d) => (d.hub ? -520 : -120)))
    .force("collide", d3.forceCollide().radius((d) => (d.hub ? 40 : 14)))
    .force("boxes", boxCollide)
    .force("x", d3.forceX(() => W / 2).strength(0.04)).force("y", d3.forceY(() => H / 2).strength(0.06))
    .on("tick", () => {
      for (const d of nodes) { d.x = Math.max(d.half + 4, Math.min(W - d.half - 4, d.x)); d.y = Math.max(d.top + 4, Math.min(H - d.bot - 4, d.y)); }
      link.attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y).attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    });

  function size() {
    const r = svg.getBoundingClientRect(); W = r.width; H = r.height;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    if (W < 60) return;
    sizeLabels();
    sim.force("link").distance((d) => (d.ring ? (small() ? 170 : 240) : small() ? 64 : 92)).strength((d) => (d.ring ? 0.12 : 0.6));
    sim.force("x", d3.forceX(W / 2).strength(small() ? 0.08 : 0.04)).force("y", d3.forceY(H / 2).strength(small() ? 0.03 : 0.06));
    if (started) sim.alpha(0.6).restart();
  }
  let started = false;
  new ResizeObserver(size).observe(svg);
  size();

  // start the stars from the middle so they "explode" into place when the section comes into view
  sim.stop();
  nodes.forEach((d) => { d.x = W / 2 + (Math.random() - 0.5) * 20; d.y = H / 2 + (Math.random() - 0.5) * 20; });
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { started = true; sim.alpha(1).restart(); o.disconnect(); } }, { threshold: 0.2 }).observe(svg);

  // drag
  node.call(d3.drag()
    .on("start", (e, d) => { if (!e.active) sim.alphaTarget(0.25).restart(); d.fx = d.x; d.fy = d.y; })
    .on("drag", (e, d) => { d.fx = e.x; d.fy = e.y; })
    .on("end", (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));

  // point at a star: highlight it and its neighbours
  const neighbours = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
  links.forEach((l) => { neighbours.get(l.source.id || l.source).add(l.target.id || l.target); neighbours.get(l.target.id || l.target).add(l.source.id || l.source); });
  let filter = null;
  function highlight(id) {
    const keep = id ? neighbours.get(id) : null;
    node.classed("dim", (d) => (keep ? !keep.has(d.id) : filter !== null && d.group !== filter));
    link.classed("dim", (d) => (keep ? !(keep.has(d.source.id) && keep.has(d.target.id)) : filter !== null && !(d.source.group === filter && d.target.group === filter)));
  }
  node.on("pointerenter", (e, d) => highlight(d.id)).on("pointerleave", () => highlight(null));

  // group buttons
  const bar = document.getElementById("skill-filters");
  const all = document.createElement("button");
  all.type = "button"; all.textContent = `All ${total} tools`; all.setAttribute("aria-pressed", "true"); bar.append(all);
  const btns = [all];
  GROUPS.forEach((g, gi) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-pressed", "false"); b.style.setProperty("--fc", `var(${g.color})`);
    b.innerHTML = `<i aria-hidden="true"></i>${g.id} <span>${g.skills.length}</span>`;
    b.addEventListener("click", () => { filter = filter === gi ? null : gi; btns.forEach((x, k) => x.setAttribute("aria-pressed", String(k === (filter === null ? 0 : gi + 1)))); highlight(null); });
    bar.append(b); btns.push(b);
  });
  all.addEventListener("click", () => { filter = null; btns.forEach((x, k) => x.setAttribute("aria-pressed", String(k === 0))); highlight(null); });
})();
