/**
 * MIA_Ether — Blueprint // Monsoon Nocturne (v4)
 * Shared shell: Theme, 9-lang i18n sync, Typewriter, Scroll physics,
 * Rain/Dust canvas, Terminal emulator, Recent posts & Portfolio sync
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const isTouch = matchMedia("(hover: none), (pointer: coarse)").matches;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const i18n = window.MIA_I18N;

  // ========== Footer Year ==========
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ========== Typewriter (Dual-Temperament Day / Night) ==========
  const typeEl = $("#typewriterText");
  let activePhrases = [];
  let twState = { idx: 0, char: 0, deleting: false, timer: null };

  function getActivePhrases(t) {
    const isLight = root.getAttribute("data-theme") === "light";
    return (isLight ? t.phrasesDay : t.phrasesNight) || [];
  }

  function resetTypewriter(phrases) {
    activePhrases = phrases && phrases.length ? phrases : ["23.13°N"];
    clearTimeout(twState.timer);
    twState = { idx: 0, char: 0, deleting: false, timer: null };
    if (!typeEl) return;
    if (reduceMotion) {
      typeEl.textContent = activePhrases[0];
      return;
    }
    tickTypewriter();
  }

  function tickTypewriter() {
    if (!typeEl) return;
    const phrase = activePhrases[twState.idx % activePhrases.length] || "";
    if (!twState.deleting) {
      twState.char++;
      typeEl.textContent = phrase.slice(0, twState.char);
      if (twState.char >= phrase.length) {
        twState.deleting = true;
        twState.timer = setTimeout(tickTypewriter, 2200);
        return;
      }
      twState.timer = setTimeout(tickTypewriter, 48);
    } else {
      twState.char--;
      typeEl.textContent = phrase.slice(0, twState.char);
      if (twState.char <= 0) {
        twState.deleting = false;
        twState.idx++;
        twState.timer = setTimeout(tickTypewriter, 360);
        return;
      }
      twState.timer = setTimeout(tickTypewriter, 24);
    }
  }

  // ========== Theme & Dual-Personality Sync ==========
  const savedTheme = localStorage.getItem("mia-theme");
  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  root.setAttribute("data-theme", savedTheme || (prefersLight ? "light" : "dark"));

  function syncThemeMood() {
    const lang = i18n ? i18n.getLang() : "en";
    const t = i18n?.dict[lang] || i18n?.dict.en;
    const moodEl = $("#heroMoodLabel");
    const isLight = root.getAttribute("data-theme") === "light";
    if (moodEl && t) {
      moodEl.setAttribute("data-i18n", isLight ? "heroMoodDay" : "heroMoodNight");
      moodEl.textContent = isLight ? t.heroMoodDay : t.heroMoodNight;
    }
    if (t) resetTypewriter(getActivePhrases(t));
  }

  function toggleTheme() {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("mia-theme", next);
    syncThemeMood();
    window.dispatchEvent(new CustomEvent("mia:themechange", { detail: { theme: next } }));
  }
  $("#themeToggle")?.addEventListener("click", toggleTheme);

  // ========== 9-Language Switcher ==========
  const langPanel = $("#langPanel");
  const langToggle = $("#langToggle");

  function switchLanguage(code) {
    if (!i18n) return;
    i18n.applyLang(code, (appliedCode, t) => {
      syncThemeMood();
      window.dispatchEvent(new CustomEvent("mia:langchange", { detail: { lang: appliedCode, dict: t } }));
    });
  }

  langToggle?.addEventListener("click", () => {
    const expanded = langToggle.getAttribute("aria-expanded") === "true";
    langToggle.setAttribute("aria-expanded", String(!expanded));
    langPanel.hidden = expanded;
  });
  langPanel?.addEventListener("click", (e) => {
    const btn = e.target.closest(".lang-option");
    if (!btn) return;
    switchLanguage(btn.getAttribute("data-lang"));
    langPanel.hidden = true;
    langToggle?.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("click", (e) => {
    if (langPanel && !langPanel.hidden && !langPanel.contains(e.target) && e.target !== langToggle && !langToggle?.contains(e.target)) {
      langPanel.hidden = true;
      langToggle?.setAttribute("aria-expanded", "false");
    }
  });
  if (i18n) switchLanguage(i18n.getLang());

  // ========== Scroll Physics & Atmospheric Continuum ==========
  const progressBar = $("#scrollProgress");
  const header = $("#siteHeader");
  const isHome = document.body.querySelector("main .scene-hero") != null;
  const scenes = $$("main .scene");
  const railNodes = $$(".rail-node");
  const navAnchors = $$(".nav-links a[href^='#']");

  let targetP = 0;
  let currentP = 0;
  let targetMx = 0;
  let targetMy = 0;
  let currentMx = 0;
  let currentMy = 0;

  function computeScrollTarget() {
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
    targetP = clamp01(window.scrollY / max);
    if (header && isHome) header.classList.toggle("solid", window.scrollY > 18);
  }

  function updateActiveScene() {
    if (!scenes.length) return "top";
    const midY = window.innerHeight * 0.42;
    let currentId = scenes[0].id;
    for (const sec of scenes) {
      if (sec.getBoundingClientRect().top <= midY) currentId = sec.id;
    }
    railNodes.forEach((n) => n.classList.toggle("active", n.getAttribute("data-scene") === currentId));
    navAnchors.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${currentId}`));
    return currentId;
  }

  function stepScrollPhysics() {
    if (reduceMotion) {
      currentP = targetP;
      currentMx = 0;
      currentMy = 0;
    } else {
      currentP += (targetP - currentP) * 0.14;
      currentMx += (targetMx - currentMx) * 0.1;
      currentMy += (targetMy - currentMy) * 0.1;
    }

    const pMid = clamp01((currentP - 0.18) / 0.36);
    const pEnd = clamp01((currentP - 0.62) / 0.35);

    root.style.setProperty("--p", currentP.toFixed(4));
    root.style.setProperty("--p-mid", pMid.toFixed(4));
    root.style.setProperty("--p-end", pEnd.toFixed(4));
    root.style.setProperty("--mx", currentMx.toFixed(4));
    root.style.setProperty("--my", currentMy.toFixed(4));

    if (progressBar) progressBar.style.width = (currentP * 100).toFixed(2) + "%";
    requestAnimationFrame(stepScrollPhysics);
  }

  window.addEventListener("scroll", () => {
    computeScrollTarget();
    updateActiveScene();
  }, { passive: true });
  window.addEventListener("resize", computeScrollTarget, { passive: true });

  if (!isTouch && !reduceMotion) {
    document.addEventListener("mousemove", (e) => {
      targetMx = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMy = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  computeScrollTarget();
  updateActiveScene();
  stepScrollPhysics();

  // ========== Mobile Nav Drawer ==========
  const navBtn = $("#navToggle");
  const navLinks = $("#navLinks");
  navBtn?.addEventListener("click", () => {
    const open = navLinks?.classList.toggle("open");
    navBtn.setAttribute("aria-expanded", String(!!open));
  });
  navLinks?.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => {
      navLinks.classList.remove("open");
      navBtn?.setAttribute("aria-expanded", "false");
    });
  });

  // ========== Scroll Reveal Observer ==========
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("visible");
        revealObs.unobserve(e.target);
      }
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
  $$(".reveal-up").forEach((el) => revealObs.observe(el));

  // ========== Custom Cursor ==========
  if (!isTouch) {
    document.body.classList.add("has-custom-cursor");
    const dot = $("#cursorDot");
    const ring = $("#cursorRing");
    let x = 0, y = 0, rx = 0, ry = 0;
    document.addEventListener("mousemove", (e) => {
      x = e.clientX;
      y = e.clientY;
      if (dot) { dot.style.left = x + "px"; dot.style.top = y + "px"; }
    }, { passive: true });
    (function cursorLoop() {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      if (ring) { ring.style.left = rx + "px"; ring.style.top = ry + "px"; }
      requestAnimationFrame(cursorLoop);
    })();
    document.addEventListener("mouseover", (e) => {
      if (e.target.closest("a, button, input, textarea, .editorial-card, .redacted-bar")) {
        ring?.classList.add("hover");
      } else {
        ring?.classList.remove("hover");
      }
    });
  }

  // ========== Home Recent Writing & Portfolio Sync ==========
  let cachedPosts = [];

  async function renderHomeRecentPosts() {
    const container = $("#recentPostsList");
    if (!container || !i18n) return;
    try {
      if (!cachedPosts.length) {
        const res = await fetch("posts/index.json");
        if (res.ok) cachedPosts = await res.json();
      }
    } catch {
      cachedPosts = [];
    }

    const lang = i18n.getLang();
    const t = i18n.dict[lang] || i18n.dict.en;
    if (!cachedPosts.length) {
      container.innerHTML = `<p class="writing-empty mono">${i18n.escapeHtml(t.writingEmpty)}</p>`;
      return;
    }

    const recent = cachedPosts.slice(0, 4);
    container.innerHTML = recent.map((post, idx) => {
      const title = i18n.escapeHtml(i18n.getPostText(post.title, lang));
      const summary = i18n.escapeHtml(i18n.getPostText(post.summary, lang));
      const dateText = i18n.escapeHtml(i18n.formatDate(post.date, lang));
      const tag = i18n.escapeHtml((post.tags && post.tags[0]) || "Essay");
      const mins = Number(post.readingMinutes) || 3;
      return `
        <a class="writing-item${idx === 0 ? " featured" : ""}" href="post.html?slug=${encodeURIComponent(post.slug)}">
          <div class="writing-meta mono">
            <span class="writing-tag">${tag}</span>
            <span>·</span>
            <span>${dateText}</span>
            <span>·</span>
            <span>${mins} ${i18n.escapeHtml(t.writingMinRead)}</span>
          </div>
          <h3 class="writing-item-title">${title}</h3>
          <p class="writing-summary">${summary}</p>
        </a>
      `;
    }).join("");
  }

  let cachedPublicResume = null;
  async function syncHomeProjects() {
    const grid = $("#projectGrid");
    if (!grid || !i18n) return;
    try {
      if (!cachedPublicResume) {
        const res = await fetch("data/resume.json");
        if (res.ok) cachedPublicResume = await res.json();
      }
      if (!cachedPublicResume || !Array.isArray(cachedPublicResume.projects)) return;
      const lang = i18n.getLang();
      grid.innerHTML = cachedPublicResume.projects.map((p) => {
        const role = i18n.escapeHtml(i18n.getPostText(p.role, lang));
        const desc = i18n.escapeHtml(i18n.getPostText(p.summary, lang));
        const url = i18n.escapeHtml(p.url || "#");
        return `
          <article class="project-card editorial-card">
            <div class="project-top">
              <h3 class="project-title">
                <a href="${url}" target="_blank" rel="noopener">${i18n.escapeHtml(p.name)}</a>
              </h3>
              <span class="project-arrow mono" aria-hidden="true">↗</span>
            </div>
            <p class="project-desc">${desc}</p>
            <div class="project-meta mono"><span>${role}</span></div>
          </article>
        `;
      }).join("");
    } catch {
      // Keep server-rendered Arbitra fallback cleanly
    }
  }

  if (isHome) {
    renderHomeRecentPosts();
    syncHomeProjects();
    window.addEventListener("mia:langchange", () => {
      renderHomeRecentPosts();
      syncHomeProjects();
    });
  }

  // ========== Interactive Terminal Emulator (Redacted & Blog/Resume Connected) ==========
  const termOverlay = $("#terminalOverlay");
  const termBody = $("#terminalBody");
  const termInput = $("#terminalInput");
  const termHelp = "commands: help · whoami · blog · read <slug> · resume · pdf · scene · theme · links · clear · exit";

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function termPrint(html) {
    if (!termBody) return;
    const line = document.createElement("div");
    line.className = "terminal-line";
    line.innerHTML = html;
    termBody.appendChild(line);
    termBody.scrollTop = termBody.scrollHeight;
  }
  function openTerminal() {
    if (!termOverlay) return;
    termOverlay.hidden = false;
    termBody.innerHTML = "";
    termPrint('<span class="t-muted">MIA_Ether continuum shell — type <span class="t-cyan">help</span></span>');
    termPrint('<span class="t-green">mia@ether</span>:<span class="t-cyan">~</span>$ whoami');
    termPrint("MIA_Ether · 23.13°N Guangzhou · AI / backend / data · [academic fields redacted]");
    setTimeout(() => termInput?.focus(), 50);
  }
  function closeTerminal() {
    if (termOverlay) termOverlay.hidden = true;
  }

  async function runCommand(raw) {
    const trimmed = raw.trim();
    const cmd = trimmed.toLowerCase();
    termPrint(`<span class="t-green">mia@ether</span>:<span class="t-cyan">~</span>$ ${escapeHtml(raw)}`);
    if (!cmd) return;

    if (cmd === "help") {
      termPrint(`<span class="t-muted">${termHelp}</span>`);
    } else if (cmd === "whoami") {
      termPrint("MIA_Ether · builder in progress · based in Guangzhou · public redacted mode");
    } else if (cmd === "about") {
      termPrint("AI applications · backend systems · data · CS50P -> CS61A line by line.");
      termPrint('Full CV locked behind passcode: <a href="resume.html" style="color:#7ce2ff">resume.html</a>');
    } else if (cmd === "skills") {
      termPrint("Python · SQL · HTML/CSS/JS · Git · AI workflows");
    } else if (cmd === "blog" || cmd === "ls posts" || cmd === "ls") {
      try {
        if (!cachedPosts.length) {
          const res = await fetch("posts/index.json");
          if (res.ok) cachedPosts = await res.json();
        }
        if (!cachedPosts.length) {
          termPrint('<span class="t-muted">no posts yet</span>');
        } else {
          const lang = i18n ? i18n.getLang() : "en";
          cachedPosts.forEach((p) => {
            const title = i18n ? i18n.getPostText(p.title, lang) : p.slug;
            termPrint(`<span class="t-cyan">${escapeHtml(p.slug)}</span>  <span class="t-muted">${escapeHtml(p.date)}</span>  ${escapeHtml(title)}`);
          });
          termPrint('<span class="t-muted">type <span class="t-cyan">read &lt;slug&gt;</span> to open</span>');
        }
      } catch {
        termPrint('<span class="t-pink">failed to load posts/index.json</span>');
      }
    } else if (cmd.startsWith("read ")) {
      const slug = trimmed.slice(5).trim();
      if (slug) {
        termPrint(`opening <span class="t-cyan">${escapeHtml(slug)}</span>...`);
        window.location.href = `post.html?slug=${encodeURIComponent(slug)}`;
      }
    } else if (cmd === "resume" || cmd === "cv" || cmd === "unlock") {
      window.location.href = "resume.html";
    } else if (cmd === "pdf") {
      window.location.href = "resume.html?print=1";
    } else if (cmd === "scene") {
      const cur = updateActiveScene();
      const pct = Math.round(currentP * 100);
      termPrint(`altitude: <span class="t-cyan">${pct}%</span> · scene: <span class="t-pink">#${cur}</span>`);
    } else if (cmd === "theme") {
      toggleTheme();
      termPrint(`switched theme to <span class="t-cyan">${root.getAttribute("data-theme")}</span>`);
    } else if (cmd === "links") {
      termPrint("X       https://x.com/MIA03ther");
      termPrint("GitHub  https://github.com/mia03ther");
      termPrint("Email   mia03ther@gmail.com");
    } else if (cmd === "clear") {
      termBody.innerHTML = "";
    } else if (cmd === "exit" || cmd === "q") {
      closeTerminal();
    } else {
      termPrint(`<span class="t-pink">unknown:</span> ${escapeHtml(cmd)} — try help`);
    }
  }

  $("#termBtn")?.addEventListener("click", openTerminal);
  $("#terminalClose")?.addEventListener("click", closeTerminal);
  termOverlay?.addEventListener("click", (e) => { if (e.target === termOverlay) closeTerminal(); });
  termInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { runCommand(termInput.value); termInput.value = ""; }
    if (e.key === "Escape") closeTerminal();
  });

  // ========== Dual-Mode Canvas: Monsoon Rain (Night) vs Blueprint Stardust (Day) ==========
  const canvas = $("#particleCanvas");
  if (canvas && !isTouch && !reduceMotion) {
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, drops = [], dust = [];
    const mouse = { x: -1000, y: -1000 };

    function resizeCanvas() {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;

      const rainCount = Math.min(90, Math.floor(W / 18));
      drops = Array.from({ length: rainCount }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        len: 14 + Math.random() * 22,
        speed: 5 + Math.random() * 6,
        alpha: 0.08 + Math.random() * 0.16,
        crimson: Math.random() < 0.08
      }));

      const dustCount = Math.min(95, Math.floor((W * H) / 18000));
      dust = Array.from({ length: dustCount }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.8 + Math.random() * 1.8,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -0.15 - Math.random() * 0.35,
        alpha: 0.15 + Math.random() * 0.35
      }));
    }

    function drawAtmosphere() {
      ctx.clearRect(0, 0, W, H);
      const isLight = root.getAttribute("data-theme") === "light";
      const styles = getComputedStyle(root);
      const accent = styles.getPropertyValue("--accent").trim() || "#7da7ff";
      const popRed = styles.getPropertyValue("--pop-red").trim() || "#ff2e55";

      if (!isLight) {
        // Dark Mode: Fine Guangzhou Monsoon Rain Streaks
        ctx.lineWidth = 1;
        for (const d of drops) {
          d.y += d.speed;
          d.x -= d.speed * 0.14;
          const dx = d.x - mouse.x;
          const dy = d.y - mouse.y;
          if (dx * dx + dy * dy < 12000) {
            d.x += dx > 0 ? 1.5 : -1.5;
          }
          if (d.y > H + 30) { d.y = -30; d.x = Math.random() * (W + 100); }
          if (d.x < -30) d.x = W + 20;

          ctx.globalAlpha = d.alpha;
          ctx.strokeStyle = d.crimson ? popRed : accent;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * 0.14, d.y + d.len);
          ctx.stroke();
        }
      } else {
        // Light Mode: Subtle Drafting Studio Motes
        for (const p of dust) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
          if (p.x < -10) p.x = W + 10;
          if (p.x > W + 10) p.x = -10;
          ctx.globalAlpha = p.alpha * 0.6;
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      requestAnimationFrame(drawAtmosphere);
    }

    document.addEventListener("mousemove", (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    }, { passive: true });
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
    drawAtmosphere();
  }
})();
