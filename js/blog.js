/**
 * Native Markdown Blog Controller
 * Powers blog.html (search, tag filtering) & post.html (markdown render, TOC, prev/next)
 */
(() => {
  "use strict";

  const i18n = window.MIA_I18N;
  const md = window.MIA_MD;
  if (!i18n || !md) return;

  let posts = [];
  let activeTag = "ALL";
  let query = "";

  async function loadIndex() {
    try {
      const res = await fetch("posts/index.json");
      if (!res.ok) return [];
      return await res.json();
    } catch {
      return [];
    }
  }

  // ===== Blog Archive (blog.html) =====
  async function initArchive() {
    const listEl = document.getElementById("archivePostsList");
    const tagBar = document.getElementById("tagFilterBar");
    const searchEl = document.getElementById("blogSearch");
    if (!listEl) return;

    posts = await loadIndex();

    function renderTags() {
      if (!tagBar) return;
      const lang = i18n.getLang();
      const t = i18n.dict[lang] || i18n.dict.en;
      const tags = new Set();
      posts.forEach((p) => (p.tags || []).forEach((tg) => tags.add(tg)));

      const pills = [`<button class="tag-pill${activeTag === "ALL" ? " active" : ""}" data-tag="ALL">${i18n.escapeHtml(t.blogAllTags)}</button>`];
      tags.forEach((tg) => {
        pills.push(`<button class="tag-pill${activeTag === tg ? " active" : ""}" data-tag="${i18n.escapeHtml(tg)}">${i18n.escapeHtml(tg)}</button>`);
      });
      tagBar.innerHTML = pills.join("");
    }

    function renderList() {
      const lang = i18n.getLang();
      const t = i18n.dict[lang] || i18n.dict.en;
      const q = query.trim().toLowerCase();

      const filtered = posts.filter((p) => {
        if (activeTag !== "ALL" && !(p.tags || []).includes(activeTag)) return false;
        if (!q) return true;
        const text = [
          p.slug,
          i18n.getPostText(p.title, "en"),
          i18n.getPostText(p.title, "zh"),
          i18n.getPostText(p.summary, "en"),
          i18n.getPostText(p.summary, "zh"),
          (p.tags || []).join(" ")
        ].join(" ").toLowerCase();
        return text.includes(q);
      });

      if (!filtered.length) {
        listEl.innerHTML = `<p class="writing-empty mono">${i18n.escapeHtml(t.blogNoResults)}</p>`;
        return;
      }

      listEl.innerHTML = filtered.map((p, idx) => {
        const title = i18n.escapeHtml(i18n.getPostText(p.title, lang));
        const summary = i18n.escapeHtml(i18n.getPostText(p.summary, lang));
        const dateText = i18n.escapeHtml(i18n.formatDate(p.date, lang));
        const tagsHtml = (p.tags || []).map((tg) => `<span class="writing-tag">#${i18n.escapeHtml(tg)}</span>`).join(" ");
        const mins = Number(p.readingMinutes) || 3;
        return `
          <a class="writing-item${idx === 0 && activeTag === "ALL" && !q ? " featured" : ""}" href="post.html?slug=${encodeURIComponent(p.slug)}">
            <div class="writing-meta mono">
              ${tagsHtml}
              <span>·</span>
              <span>${dateText}</span>
              <span>·</span>
              <span>${mins} ${i18n.escapeHtml(t.writingMinRead)}</span>
            </div>
            <h2 class="writing-item-title">${title}</h2>
            <p class="writing-summary">${summary}</p>
          </a>
        `;
      }).join("");
    }

    tagBar?.addEventListener("click", (e) => {
      const btn = e.target.closest(".tag-pill");
      if (!btn) return;
      activeTag = btn.getAttribute("data-tag") || "ALL";
      renderTags();
      renderList();
    });

    searchEl?.addEventListener("input", () => {
      query = searchEl.value || "";
      renderList();
    });

    window.addEventListener("mia:langchange", () => {
      renderTags();
      renderList();
    });

    renderTags();
    renderList();
  }

  // ===== Single Post Reader (post.html) =====
  async function initPostReader() {
    const contentEl = document.getElementById("postContent");
    const headerEl = document.getElementById("postHeader");
    const pagerEl = document.getElementById("postPager");
    const tocAside = document.getElementById("postTocAside");
    const tocList = document.getElementById("postTocList");
    if (!contentEl) return;

    const params = new URLSearchParams(window.location.search);
    const slug = params.get("slug");
    posts = await loadIndex();

    function renderMetaAndPager(meta) {
      const lang = i18n.getLang();
      const t = i18n.dict[lang] || i18n.dict.en;
      if (!meta || !headerEl) return;

      const title = i18n.getPostText(meta.title, lang);
      document.title = `${title} — MIA_Ether`;
      const dateText = i18n.formatDate(meta.date, lang);
      const tags = (meta.tags || []).map((tg) => `<span class="writing-tag">#${i18n.escapeHtml(tg)}</span>`).join(" ");
      const mins = Number(meta.readingMinutes) || 3;

      headerEl.innerHTML = `
        <div class="writing-meta mono">
          ${tags}
          <span>·</span>
          <span>${i18n.escapeHtml(dateText)}</span>
          <span>·</span>
          <span>${mins} ${i18n.escapeHtml(t.writingMinRead)}</span>
        </div>
        <h1 class="post-title">${i18n.escapeHtml(title)}</h1>
      `;

      const idx = posts.findIndex((p) => p.slug === meta.slug);
      if (pagerEl && idx !== -1) {
        const prev = posts[idx + 1];
        const next = posts[idx - 1];
        pagerEl.innerHTML = `
          <div>${prev ? `<a class="pager-link mono" href="post.html?slug=${encodeURIComponent(prev.slug)}">${i18n.escapeHtml(t.postPrev)}: ${i18n.escapeHtml(i18n.getPostText(prev.title, lang))}</a>` : ""}</div>
          <div>${next ? `<a class="pager-link mono" href="post.html?slug=${encodeURIComponent(next.slug)}">${i18n.escapeHtml(i18n.getPostText(next.title, lang))} : ${i18n.escapeHtml(t.postNext)}</a>` : ""}</div>
        `;
      }
    }

    if (!slug) {
      const t = i18n.dict[i18n.getLang()] || i18n.dict.en;
      contentEl.innerHTML = `<p class="writing-empty">${i18n.escapeHtml(t.postNotFound)}</p>`;
      return;
    }

    const meta = posts.find((p) => p.slug === slug);
    renderMetaAndPager(meta);

    try {
      const res = await fetch(`posts/${encodeURIComponent(slug)}.md`);
      if (!res.ok) throw new Error("Not found");
      const rawMd = await res.text();
      const parsed = md.parseMarkdown(rawMd);
      contentEl.innerHTML = parsed.html;

      if (!meta && headerEl) {
        const h1Match = rawMd.match(/^#\s+(.+)$/m);
        headerEl.innerHTML = `<h1 class="post-title">${i18n.escapeHtml(h1Match ? h1Match[1] : slug)}</h1>`;
      }

      if (parsed.toc.length > 0 && tocAside && tocList) {
        tocAside.hidden = false;
        tocList.innerHTML = parsed.toc
          .map((item) => `<li class="${item.level === 3 ? "toc-sub" : ""}"><a href="#${i18n.escapeHtml(item.id)}">${i18n.escapeHtml(item.text)}</a></li>`)
          .join("");
      }
    } catch {
      const t = i18n.dict[i18n.getLang()] || i18n.dict.en;
      contentEl.innerHTML = `<p class="writing-empty">${i18n.escapeHtml(t.postNotFound)}</p>`;
    }

    window.addEventListener("mia:langchange", () => renderMetaAndPager(meta));
  }

  initArchive();
  initPostReader();
})();
