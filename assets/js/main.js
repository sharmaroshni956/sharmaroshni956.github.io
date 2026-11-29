// Menu, light/dark mode, scroll progress, scroll-in animations, counting numbers and the rotating hero word.
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const motionOK = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.MOTION_OK = motionOK;

  // ---- light / dark
  const themeBtn = document.querySelector(".theme-btn");
  themeBtn && themeBtn.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
    dispatchEvent(new Event("themechange"));
  });

  // ---- phone menu
  const menuBtn = document.querySelector(".menu-btn");
  menuBtn && menuBtn.addEventListener("click", () => {
    const open = menuBtn.getAttribute("aria-expanded") !== "true";
    menuBtn.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("menu-open", open);
  });
  document.querySelectorAll("#nav-links a").forEach((a) => a.addEventListener("click", () => {
    document.body.classList.remove("menu-open");
    menuBtn && menuBtn.setAttribute("aria-expanded", "false");
  }));

  // ---- header shadow, reading progress bar and the current section in the menu
  const nav = document.querySelector(".nav"), bar = document.querySelector(".progress span");
  const links = [...document.querySelectorAll("#nav-links a")];
  const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle("scrolled", scrollY > 10);
    if (bar) bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    let current = null;
    for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.35) current = s;
    links.forEach((a) => a.classList.toggle("active", current && a.getAttribute("href") === "#" + current.id));
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // ---- scroll-in animation for anything marked .rv (siblings arrive one after another)
  const rv = document.querySelectorAll(".rv");
  if (motionOK && "IntersectionObserver" in window) {
    const order = new Map();
    rv.forEach((el) => {
      const i = order.get(el.parentElement) || 0;
      order.set(el.parentElement, i + 1);
      el.style.setProperty("--d", Math.min(i, 6) * 90 + "ms");
    });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    rv.forEach((el) => io.observe(el));
  } else rv.forEach((el) => el.classList.add("in"));

  // ---- numbers that count up when they come into view
  function countUp(el) {
    const target = +el.dataset.count, suffix = el.dataset.suffix || "";
    if (!motionOK) { el.textContent = target + suffix; return; }
    const t0 = performance.now(), dur = 1500;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * e) + (k === 1 ? suffix : "");
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  window.countUp = countUp;
  const nums = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window) {
    const co = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { co.unobserve(e.target); countUp(e.target); }
    }), { threshold: 0.6 });
    nums.forEach((el) => { if (motionOK) el.textContent = "0"; co.observe(el); });
  }

  // ---- the rotating word in "I turn raw data into ..."
  const word = document.querySelector(".rot-word");
  const words = ["pipelines", "dashboards", "insights", "forest stories", "clean tables", "better decisions"];
  if (word && motionOK) {
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      word.classList.add("out");
      setTimeout(() => {
        i = (i + 1) % words.length; word.textContent = words[i];
        word.classList.remove("out"); word.classList.add("in");
        requestAnimationFrame(() => requestAnimationFrame(() => word.classList.remove("in")));
      }, 350);
    }, 2600);
  }

  const y = document.getElementById("year"); if (y) y.textContent = new Date().getFullYear();
})();
