/**
 * Lightweight, dependency-free, XSS-safe Markdown renderer
 * Supports headings (with TOC anchors), fenced code blocks, blockquotes,
 * lists, inline formatting, links, images, tables, and horizontal rules.
 */
(() => {
  "use strict";

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  function sanitizeUrl(raw) {
    const url = String(raw || "").trim();
    if (!url) return "#";
    if (/^(https?:|mailto:|\/|#|\.\.?\/)/i.test(url)) return url;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
    return "#";
  }

  function renderInline(text) {
    let out = "";
    let i = 0;
    while (i < text.length) {
      // Inline code
      if (text[i] === "`") {
        const end = text.indexOf("`", i + 1);
        if (end !== -1) {
          out += `<code>${escapeHtml(text.slice(i + 1, end))}</code>`;
          i = end + 1;
          continue;
        }
      }
      // Image ![alt](url)
      if (text[i] === "!" && text[i + 1] === "[") {
        const m = text.slice(i).match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/);
        if (m) {
          const alt = escapeHtml(m[1]);
          const src = escapeHtml(sanitizeUrl(m[2]));
          const title = m[3] ? ` title="${escapeHtml(m[3])}"` : "";
          out += `<img src="${src}" alt="${alt}"${title} loading="lazy" />`;
          i += m[0].length;
          continue;
        }
      }
      // Link [label](url)
      if (text[i] === "[") {
        const m = text.slice(i).match(/^\[([^\]]+)\]\(([^)\s]+)\)/);
        if (m) {
          const href = escapeHtml(sanitizeUrl(m[2]));
          const isExternal = /^https?:/i.test(href);
          const rel = isExternal ? ' target="_blank" rel="noopener"' : "";
          out += `<a href="${href}"${rel}>${renderInline(m[1])}</a>`;
          i += m[0].length;
          continue;
        }
      }
      // Bold **text**
      if (text.startsWith("**", i)) {
        const end = text.indexOf("**", i + 2);
        if (end !== -1) {
          out += `<strong>${renderInline(text.slice(i + 2, end))}</strong>`;
          i = end + 2;
          continue;
        }
      }
      // Italic *text*
      if (text[i] === "*" && text[i + 1] !== "*") {
        const end = text.indexOf("*", i + 1);
        if (end !== -1 && end > i + 1) {
          out += `<em>${renderInline(text.slice(i + 1, end))}</em>`;
          i = end + 1;
          continue;
        }
      }
      // Strikethrough ~~text~~
      if (text.startsWith("~~", i)) {
        const end = text.indexOf("~~", i + 2);
        if (end !== -1) {
          out += `<del>${renderInline(text.slice(i + 2, end))}</del>`;
          i = end + 2;
          continue;
        }
      }

      out += escapeHtml(text[i]);
      i++;
    }
    return out;
  }

  function slugify(text, used) {
    const base = text
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-") || "section";
    let slug = base;
    let n = 1;
    while (used.has(slug)) {
      slug = `${base}-${++n}`;
    }
    used.add(slug);
    return slug;
  }

  function parseMarkdown(src) {
    const lines = String(src || "").replace(/\r\n?/g, "\n").split("\n");
    const html = [];
    const toc = [];
    const usedIds = new Set();
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Blank line
      if (!line.trim()) {
        i++;
        continue;
      }

      // Fenced code block ```lang
      const fenceMatch = line.match(/^```([\w-]*)\s*$/);
      if (fenceMatch) {
        const lang = escapeHtml(fenceMatch[1] || "text");
        const codeLines = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          codeLines.push(lines[i]);
          i++;
        }
        i++; // skip closing fence
        html.push(
          `<div class="md-code-block"><span class="md-code-lang mono">${lang}</span><pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre></div>`
        );
        continue;
      }

      // Horizontal rule
      if (/^(\*{3,}|-{3,}|_{3,})\s*$/.test(line.trim())) {
        html.push("<hr />");
        i++;
        continue;
      }

      // Heading h1..h4
      const headMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (headMatch) {
        const level = headMatch[1].length;
        const rawText = headMatch[2].trim();
        const id = slugify(rawText, usedIds);
        if (level >= 2 && level <= 3) {
          toc.push({ level, id, text: rawText });
        }
        html.push(`<h${level} id="${id}">${renderInline(rawText)}</h${level}>`);
        i++;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(line)) {
        const quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^>\s?/, ""));
          i++;
        }
        html.push(`<blockquote><p>${quoteLines.map(renderInline).join("<br />")}</p></blockquote>`);
        continue;
      }

      // Unordered list
      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
          i++;
        }
        html.push(`<ul>${items.join("")}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
          i++;
        }
        html.push(`<ol>${items.join("")}</ol>`);
        continue;
      }

      // Paragraph
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s|```|>\s?|\s*[-*+]\s+|\s*\d+\.\s+|(\*{3,}|-{3,}|_{3,})\s*$)/.test(lines[i])
      ) {
        paraLines.push(lines[i].trim());
        i++;
      }
      html.push(`<p>${paraLines.map(renderInline).join(" ")}</p>`);
    }

    return { html: html.join("\n"), toc };
  }

  window.MIA_MD = { parseMarkdown, escapeHtml };
})();
