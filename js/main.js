/**
 * MIA_Ether — Quiet Craft Shell (v5)
 * Subtle generative corner branches (antfu.me inspired), 9-lang i18n,
 * theme toggle, terminal emulator, and dynamic index/writing sync.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const i18n = window.MIA_I18N;

  // ========== Footer Year ==========
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ========== Theme Toggle ==========
  const savedTheme = localStorage.getItem("mia-theme");
  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  root.setAttribute("data-theme", savedTheme || (prefersLight ? "light" : "dark"));

  function toggleTheme() {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("mia-theme", next);
    window.dispatchEvent(new CustomEvent("mia:themechange", { detail: { theme: next } }));
  }
  $("#themeToggle")?.addEventListener("click", toggleTheme);

  // ========== 9-Language Switcher ==========
  const langPanel = $("#langPanel");
  const langToggle = $("#langToggle");

  function switchLanguage(code) {
    if (!i18n) return;
    i18n.applyLang(code, (appliedCode, t) => {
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

  // ========== Dynamic Writing & Portfolio Sync ==========
  let cachedPosts = [];
  let cachedPublicResume = null;

  function formatMonthDay(dateStr) {
    if (!dateStr) return "";
    const parts = String(dateStr).split("-");
    return parts.length >= 3 ? `${parts[1]}/${parts[2]}` : dateStr;
  }

  function formatYear(dateStr) {
    return dateStr ? String(dateStr).slice(0, 4) : "";
  }

  async function renderHomeWriting() {
    const listEl = $("#recentPostsList");
    const colEl = $("#homeWritingCol");
    if (!listEl && !colEl) return;
    if (!i18n) return;

    try {
      if (!cachedPosts.length) {
        const res = await fetch("posts/index.json", { cache: "no-cache" });
        if (res.ok) cachedPosts = await res.json();
      }
    } catch {
      cachedPosts = [];
    }

    const lang = i18n.getLang();
    const t = i18n.dict[lang] || i18n.dict.en;

    if (colEl) {
      const topTwo = cachedPosts.slice(0, 2).map((p) => `
        <div>
          <a href="post.html?slug=${encodeURIComponent(p.slug)}" class="col-item-title"><span>${i18n.escapeHtml(i18n.getPostText(p.title, lang))}</span></a>
          <p class="col-item-desc">${i18n.escapeHtml(i18n.getPostText(p.summary, lang))}</p>
        </div>
      `).join("");
      colEl.innerHTML = topTwo + `
        <div>
          <a href="blog.html" class="col-item-title"><span data-i18n="writingAllTitle">${i18n.escapeHtml(t.writingAllTitle)}</span></a>
          <p class="col-item-desc" data-i18n="writingAllDesc">${i18n.escapeHtml(t.writingAllDesc)}</p>
        </div>
      `;
    }

    if (listEl) {
      if (!cachedPosts.length) {
        listEl.innerHTML = `<p class="editorial-p">${i18n.escapeHtml(t.blogNoResults)}</p>`;
        return;
      }
      let prevYear = "";
      listEl.innerHTML = cachedPosts.slice(0, 6).map((p) => {
        const y = formatYear(p.date);
        const showYear = y !== prevYear;
        prevYear = y;
        const title = i18n.escapeHtml(i18n.getPostText(p.title, lang));
        const md = i18n.escapeHtml(formatMonthDay(p.date));
        return `
          <a class="tabular-row" href="post.html?slug=${encodeURIComponent(p.slug)}">
            <span class="tabular-left">${showYear ? i18n.escapeHtml(y) : ""}</span>
            <span class="tabular-title">${title}</span>
            <span class="tabular-right">${md}</span>
          </a>
        `;
      }).join("");
    }
  }

  async function syncHomeProjects() {
    const col = $("#homeProjectsCol");
    if (!col || !i18n) return;
    try {
      if (!cachedPublicResume) {
        const res = await fetch("data/resume.json", { cache: "no-cache" });
        if (res.ok) cachedPublicResume = await res.json();
      }
      if (!cachedPublicResume || !Array.isArray(cachedPublicResume.projects)) return;
      const lang = i18n.getLang();
      const t = i18n.dict[lang] || i18n.dict.en;
      const projHtml = cachedPublicResume.projects.slice(0, 2).map((p) => `
        <div>
          <a href="${i18n.escapeHtml(p.url || "#")}" target="_blank" rel="noopener" class="col-item-title">
            <span>${i18n.escapeHtml(p.name)}</span><span class="ext-arrow">↗</span>
          </a>
          <p class="col-item-desc">${i18n.escapeHtml(i18n.getPostText(p.summary, lang))}</p>
        </div>
      `).join("");
      col.innerHTML = projHtml + `
        <div>
          <a href="resume.html" class="col-item-title"><span data-i18n="projDossierTitle">${i18n.escapeHtml(t.projDossierTitle)}</span></a>
          <p class="col-item-desc" data-i18n="projDossierDesc">${i18n.escapeHtml(t.projDossierDesc)}</p>
        </div>
      `;
    } catch { /* retain static HTML fallback */ }
  }

  if ($("#recentPostsList") || $("#homeProjectsCol")) {
    renderHomeWriting();
    syncHomeProjects();
    window.addEventListener("mia:langchange", () => {
      renderHomeWriting();
      syncHomeProjects();
    });
  }

  // ========== Interactive Terminal Emulator ==========
  const termOverlay = $("#terminalOverlay");
  const termBody = $("#terminalBody");
  const termInput = $("#terminalInput");
  const termHelp = "commands: help · whoami · blog · read <slug> · resume · pdf · theme · links · clear · exit";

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
    termPrint('<span class="t-muted">MIA_Ether shell — type <span class="t-cyan">help</span></span>');
    termPrint('<span class="t-green">mia@ether</span>:<span class="t-cyan">~</span>$ whoami');
    termPrint("MIA_Ether · Guangzhou · rebuilding CS fundamentals line by line");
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
      termPrint("MIA_Ether · based in Guangzhou · public redacted mode");
    } else if (cmd === "blog" || cmd === "ls posts" || cmd === "ls") {
      try {
        if (!cachedPosts.length) {
          const res = await fetch("posts/index.json", { cache: "no-cache" });
          if (res.ok) cachedPosts = await res.json();
        }
        const lang = i18n ? i18n.getLang() : "en";
        cachedPosts.forEach((p) => {
          const title = i18n ? i18n.getPostText(p.title, lang) : p.slug;
          termPrint(`<span class="t-cyan">${escapeHtml(p.slug)}</span>  <span class="t-muted">${escapeHtml(p.date)}</span>  ${escapeHtml(title)}`);
        });
        termPrint('<span class="t-muted">type <span class="t-cyan">read &lt;slug&gt;</span> to open</span>');
      } catch {
        termPrint('<span class="t-pink">failed to load posts/index.json</span>');
      }
    } else if (cmd.startsWith("read ")) {
      const slug = trimmed.slice(5).trim();
      if (slug) window.location.href = `post.html?slug=${encodeURIComponent(slug)}`;
    } else if (cmd === "resume" || cmd === "cv" || cmd === "unlock") {
      window.location.href = "resume.html";
    } else if (cmd === "pdf") {
      window.location.href = "resume.html?print=1";
    } else if (cmd === "theme") {
      toggleTheme();
      termPrint(`theme: <span class="t-cyan">${root.getAttribute("data-theme")}</span>`);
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

  // ========== Minimal Generative Corner Branches (antfu.me inspired) ==========
  const canvas = $("#bgCanvas");
  if (canvas && !reduceMotion) {
    const ctx = canvas.getContext("2d");
    const r180 = Math.PI;
    const r15 = Math.PI / 12;
    let steps = [];
    let rafId = null;

    function polar(x, y, r, theta) {
      return [x + r * Math.cos(theta), y + r * Math.sin(theta)];
    }

    function spawnBranches() {
      const dpr = window.devicePixelRatio || 1;
      const W = window.innerWidth;
      const H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const stroke = getComputedStyle(root).getPropertyValue("--branch-stroke").trim() || "rgba(255,255,255,0.08)";
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;

      steps = [];
      let iterations = 0;

      function step(x, y, rad) {
        const len = Math.random() * 6;
        iterations++;
        const [nx, ny] = polar(x, y, len, rad);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        // Keep branches subtly framing outer margins rather than crossing centered reading column
        const inBounds = nx > -40 && nx < W + 40 && ny > -40 && ny < H + 40;
        if (!inBounds) return;

        const rate = iterations <= 3 ? 0.85 : 0.48;
        if (Math.random() < rate) steps.push(() => step(nx, ny, rad + Math.random() * r15));
        if (Math.random() < rate) steps.push(() => step(nx, ny, rad - Math.random() * r15));
      }

      if (W < 760) {
        steps.push(() => step(W * Math.random(), -5, r180 / 2));
        steps.push(() => step(W * Math.random(), H + 5, -r180 / 2));
      } else {
        steps.push(() => step(-5, H * (0.18 + Math.random() * 0.25), 0));
        steps.push(() => step(W + 5, H * (0.55 + Math.random() * 0.3), r180));
        steps.push(() => step(W * (0.72 + Math.random() * 0.2), -5, r180 / 2));
      }

      let lastTime = performance.now();
      cancelAnimationFrame(rafId);
      function frame(now) {
        if (now - lastTime >= 35) {
          lastTime = now;
          const prev = steps;
          steps = [];
          if (!prev.length) return;
          for (const fn of prev) {
            if (Math.random() < 0.5) steps.push(fn);
            else fn();
          }
        }
        if (steps.length) rafId = requestAnimationFrame(frame);
      }
      rafId = requestAnimationFrame(frame);
    }

    window.addEventListener("resize", spawnBranches);
    window.addEventListener("mia:themechange", spawnBranches);
    spawnBranches();
  }
})();
