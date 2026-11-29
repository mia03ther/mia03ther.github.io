/**
 * Editable Portfolio & Passcode-Protected Resume Studio (resume.html)
 * - Public edition renders [[...]] tokens and redacted entries as black redaction bars
 * - Passcode unlocks private AES-256-GCM encrypted vault (data/resume.vault.json or local vault)
 * - In-browser inline editing with localStorage persistence & JSON download
 * - High-resolution vector A4 PDF export via CSS @media print
 */
(() => {
  "use strict";

  const i18n = window.MIA_I18N;
  if (!i18n) return;

  const DRAFT_KEY = "mia-resume-draft-v1";
  const VAULT_LOCAL_KEY = "mia-resume-vault-v1";
  const SESSION_PASS_KEY = "mia-resume-session-pass";

  let publicData = null;
  let activeData = null;
  let vaultObj = null;
  let isUnlocked = false;
  let isEditing = false;
  let modalMode = "unlock"; // "unlock" | "encrypt"

  const sheet = document.getElementById("resumeSheet");
  const vaultBadge = document.getElementById("vaultBadge");
  const vaultDot = document.getElementById("vaultStatusDot");
  const unlockBtn = document.getElementById("unlockVaultBtn");
  const unlockBtnLabel = document.getElementById("unlockBtnLabel");
  const editBtn = document.getElementById("toggleEditBtn");
  const editBtnLabel = document.getElementById("editBtnLabel");
  const editBanner = document.getElementById("editModeBanner");
  const encryptBtn = document.getElementById("encryptVaultBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const resetBtn = document.getElementById("resetResumeBtn");
  const exportPdfBtn = document.getElementById("exportPdfBtn");

  const vaultOverlay = document.getElementById("vaultOverlay");
  const vaultForm = document.getElementById("vaultForm");
  const vaultPassInput = document.getElementById("vaultPasscodeInput");
  const vaultModalTitle = document.getElementById("vaultModalTitle");
  const vaultModalDesc = document.getElementById("vaultModalDesc");
  const vaultSubmitBtn = document.getElementById("vaultSubmitBtn");
  const vaultCancelBtn = document.getElementById("vaultCancelBtn");
  const vaultError = document.getElementById("vaultError");

  if (!sheet) return;

  // ========== Web Crypto AES-256-GCM Helpers ==========
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function toB64(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }
  function fromB64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function deriveKey(passcode, saltBytes) {
    const keyMat = await crypto.subtle.importKey("raw", enc.encode(passcode), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations: 100000, hash: "SHA-256" },
      keyMat,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function encryptPayload(dataObj, passcode) {
    if (!window.crypto || !crypto.subtle) throw new Error("WebCrypto unavailable on non-HTTPS origin");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passcode, salt);
    const plain = enc.encode(JSON.stringify(dataObj));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
    return {
      v: 1,
      alg: "PBKDF2-SHA256/AES-256-GCM",
      salt: toB64(salt),
      iv: toB64(iv),
      data: toB64(cipher)
    };
  }

  async function decryptPayload(vault, passcode) {
    if (!window.crypto || !crypto.subtle) throw new Error("WebCrypto unavailable");
    const salt = fromB64(vault.salt);
    const iv = fromB64(vault.iv);
    const cipher = fromB64(vault.data);
    const key = await deriveKey(passcode, salt);
    const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
    return JSON.parse(dec.decode(plainBuf));
  }

  // ========== Helper for Bi-Lingual Fields & Redaction ==========
  function getField(field, lang) {
    if (field == null) return "";
    if (typeof field === "string") return field;
    const key = lang === "zh" ? "zh" : "en";
    return field[key] || field.en || field.zh || "";
  }

  function setField(obj, prop, lang, val) {
    const key = lang === "zh" ? "zh" : "en";
    if (!obj[prop] || typeof obj[prop] === "string") {
      obj[prop] = { en: typeof obj[prop] === "string" ? obj[prop] : "", zh: "" };
    }
    obj[prop][key] = val;
  }

  function renderTextWithRedaction(raw, forceMask = false) {
    const text = String(raw || "");
    if (forceMask && !isUnlocked) {
      const len = Math.max(10, Math.min(22, text.length || 12));
      return `<button type="button" class="redacted-bar redact-trigger" aria-label="Locked field"><span style="width:${len}ch"></span></button>`;
    }
    const parts = text.split(/(\[\[[^\]]+\]\])/g);
    return parts.map((part) => {
      const m = part.match(/^\[\[([^\]]+)\]\]$/);
      if (!m) return i18n.escapeHtml(part);
      if (isUnlocked) return `<span class="unredacted-token">${i18n.escapeHtml(m[1])}</span>`;
      const len = Math.max(8, Math.min(18, m[1].length));
      return `<button type="button" class="redacted-bar redact-trigger" aria-label="Locked field"><span style="width:${len}ch"></span></button>`;
    }).join("");
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function saveDraftLocal() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ unlocked: isUnlocked, data: activeData }));
    } catch { /* ignore quota */ }
  }

  function downloadFile(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ========== Status Sync ==========
  function syncToolbar() {
    const lang = i18n.getLang();
    const t = i18n.dict[lang] || i18n.dict.en;

    if (vaultDot) vaultDot.classList.toggle("unlocked", isUnlocked);
    if (vaultBadge) {
      vaultBadge.setAttribute("data-i18n", isUnlocked ? "resumeBadgeUnlocked" : "resumeBadge");
      vaultBadge.textContent = isUnlocked ? t.resumeBadgeUnlocked : t.resumeBadge;
    }
    if (unlockBtnLabel) {
      unlockBtnLabel.setAttribute("data-i18n", isUnlocked ? "resumeLockBtn" : "resumeUnlockBtn");
      unlockBtnLabel.textContent = isUnlocked ? t.resumeLockBtn : t.resumeUnlockBtn;
    }
    if (editBtn) editBtn.classList.toggle("active-mode", isEditing);
    if (editBtnLabel) {
      editBtnLabel.setAttribute("data-i18n", isEditing ? "resumeDoneBtn" : "resumeEditBtn");
      editBtnLabel.textContent = isEditing ? t.resumeDoneBtn : t.resumeEditBtn;
    }
    if (editBanner) editBanner.hidden = !isEditing;
  }

  // ========== Render Resume Sheet ==========
  function renderSheet() {
    if (!activeData) return;
    const lang = i18n.getLang();
    const t = i18n.dict[lang] || i18n.dict.en;
    const p = activeData.profile || {};
    const esc = i18n.escapeHtml;

    if (!isEditing) {
      // VIEW / PRINT MODE
      const nameHtml = renderTextWithRedaction(p.name || "MIA_Ether");
      const headlineHtml = renderTextWithRedaction(getField(p.headline, lang));
      const locHtml = renderTextWithRedaction(getField(p.location, lang));
      const summaryHtml = renderTextWithRedaction(getField(p.summary, lang));

      const eduHtml = (activeData.education || []).map((ed) => {
        const mask = Boolean(ed.redacted && !isUnlocked);
        return `
          <div class="cv-entry">
            <div class="cv-entry-top">
              <div>
                <div class="cv-entry-title">${renderTextWithRedaction(getField(ed.school, lang), mask)}</div>
                <div class="cv-entry-sub">${renderTextWithRedaction(getField(ed.degree, lang), mask)}</div>
              </div>
              <span class="cv-entry-period mono">${esc(ed.period || "")}</span>
            </div>
            ${ed.details ? `<p class="cv-entry-desc">${renderTextWithRedaction(getField(ed.details, lang))}</p>` : ""}
          </div>
        `;
      }).join("");

      const projHtml = (activeData.projects || []).map((pr) => {
        const hl = (getField(pr.highlights, lang) || []);
        const hlHtml = Array.isArray(hl) && hl.length
          ? `<ul class="cv-bullets">${hl.map((item) => `<li>${renderTextWithRedaction(item)}</li>`).join("")}</ul>`
          : "";
        const tagsHtml = (pr.tags || []).length
          ? `<div class="cv-tags">${pr.tags.map((tg) => `<span class="cv-tag">${esc(tg)}</span>`).join("")}</div>`
          : "";
        return `
          <div class="cv-entry">
            <div class="cv-entry-top">
              <div>
                <span class="cv-entry-title">${pr.url ? `<a href="${esc(pr.url)}" target="_blank" rel="noopener">${esc(pr.name || "")}</a>` : esc(pr.name || "")}</span>
                <span class="cv-entry-sub"> · ${renderTextWithRedaction(getField(pr.role, lang))}</span>
              </div>
              <span class="cv-entry-period mono">${esc(pr.period || "")}</span>
            </div>
            <p class="cv-entry-desc">${renderTextWithRedaction(getField(pr.summary, lang))}</p>
            ${hlHtml}
            ${tagsHtml}
          </div>
        `;
      }).join("");

      const skillsHtml = (activeData.skills || []).map((sk) => `
        <div class="cv-skill-group">
          <div class="cv-skill-label">${esc(getField(sk.group, lang))}</div>
          <div class="cv-skill-items">${renderTextWithRedaction((sk.items || []).join(" · "))}</div>
        </div>
      `).join("");

      const roadHtml = (activeData.roadmap || []).map((rm) => `
        <div class="tabular-row">
          <span class="tabular-left">${esc(rm.period || "")}</span>
          <span class="tabular-title">${renderTextWithRedaction(getField(rm.detail, lang))}</span>
          <span class="tabular-right"></span>
        </div>
      `).join("");

      sheet.innerHTML = `
        <header class="cv-head">
          <div>
            <h1 class="cv-name">${nameHtml}</h1>
            <p class="cv-headline">${headlineHtml}</p>
          </div>
          <div class="cv-contacts mono">
            <span>${locHtml}</span>
            ${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ""}
            ${p.github ? `<a href="${esc(p.github)}" target="_blank" rel="noopener">${esc(p.github.replace(/^https?:\/\//, ""))}</a>` : ""}
            ${p.x ? `<a href="${esc(p.x)}" target="_blank" rel="noopener">X ${esc(p.handle || "@MIA03ther")}</a>` : ""}
          </div>
        </header>

        <section class="cv-section">
          <div class="cv-sec-head"><h2 class="cv-sec-title">${esc(t.resumeSecSummary)}</h2></div>
          <p class="cv-summary">${summaryHtml}</p>
        </section>

        <section class="cv-section">
          <div class="cv-sec-head"><h2 class="cv-sec-title">${esc(t.resumeSecEdu)}</h2></div>
          ${eduHtml}
        </section>

        <section class="cv-section">
          <div class="cv-sec-head"><h2 class="cv-sec-title">${esc(t.resumeSecProjects)}</h2></div>
          ${projHtml}
        </section>

        <section class="cv-section">
          <div class="cv-sec-head"><h2 class="cv-sec-title">${esc(t.resumeSecSkills)}</h2></div>
          <div class="cv-skills-grid">${skillsHtml}</div>
        </section>

        <section class="cv-section">
          <div class="cv-sec-head"><h2 class="cv-sec-title">${esc(t.resumeSecRoadmap)}</h2></div>
          <div class="tabular-list">${roadHtml}</div>
        </section>
      `;

      sheet.querySelectorAll(".redact-trigger").forEach((btn) => {
        btn.addEventListener("click", () => openModal("unlock"));
      });
    } else {
      // INLINE EDIT MODE
      const edRows = (activeData.education || []).map((ed, idx) => `
        <div class="cv-entry" data-edu-idx="${idx}">
          <div class="cv-edit-row">
            <input class="cv-input" data-bind="edu.school" value="${esc(getField(ed.school, lang))}" placeholder="School (wrap private text in [[...]])" />
            <input class="cv-input" data-bind="edu.period" value="${esc(ed.period || "")}" placeholder="2026 – 2030" />
          </div>
          <div class="cv-edit-row" style="margin-top:6px">
            <input class="cv-input" data-bind="edu.degree" value="${esc(getField(ed.degree, lang))}" placeholder="Degree / Major" />
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:4px">
              <label class="mono" style="font-size:0.74rem;display:flex;align-items:center;gap:6px">
                <input type="checkbox" data-bind="edu.redacted" ${ed.redacted ? "checked" : ""} /> Redact entire entry when locked
              </label>
              <button type="button" class="cv-mini-btn danger" data-remove-edu="${idx}">${esc(t.resumeRemove)}</button>
            </div>
          </div>
          <textarea class="cv-textarea" data-bind="edu.details" placeholder="Coursework or notes">${esc(getField(ed.details, lang))}</textarea>
        </div>
      `).join("");

      const projRows = (activeData.projects || []).map((pr, idx) => {
        const hl = getField(pr.highlights, lang);
        const hlText = Array.isArray(hl) ? hl.join("\n") : (hl || "");
        return `
          <div class="cv-entry" data-proj-idx="${idx}">
            <div class="cv-edit-row">
              <input class="cv-input" data-bind="proj.name" value="${esc(pr.name || "")}" placeholder="Project Name" />
              <input class="cv-input" data-bind="proj.url" value="${esc(pr.url || "")}" placeholder="https://github.com/..." />
            </div>
            <div class="cv-edit-row" style="margin-top:6px">
              <input class="cv-input" data-bind="proj.role" value="${esc(getField(pr.role, lang))}" placeholder="Role" />
              <div style="display:flex;gap:8px;align-items:center">
                <input class="cv-input" data-bind="proj.period" value="${esc(pr.period || "")}" placeholder="2026" />
                <button type="button" class="cv-mini-btn danger" data-remove-proj="${idx}">${esc(t.resumeRemove)}</button>
              </div>
            </div>
            <input class="cv-input" data-bind="proj.summary" value="${esc(getField(pr.summary, lang))}" placeholder="One-line summary" />
            <textarea class="cv-textarea" data-bind="proj.highlights" placeholder="Highlights (one bullet per line)">${esc(hlText)}</textarea>
            <input class="cv-input mono" data-bind="proj.tags" value="${esc((pr.tags || []).join(", "))}" placeholder="Tags (comma-separated)" />
          </div>
        `;
      }).join("");

      const skillRows = (activeData.skills || []).map((sk, idx) => `
        <div class="cv-skill-group" data-skill-idx="${idx}">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
            <input class="cv-input mono" data-bind="skill.group" value="${esc(getField(sk.group, lang))}" placeholder="Skill Group" />
            <button type="button" class="cv-mini-btn danger" data-remove-skill="${idx}">${esc(t.resumeRemove)}</button>
          </div>
          <textarea class="cv-textarea" data-bind="skill.items" placeholder="Comma-separated skills">${esc((sk.items || []).join(", "))}</textarea>
        </div>
      `).join("");

      sheet.innerHTML = `
        <header class="cv-head">
          <div style="flex:1 1 320px">
            <input class="cv-input" data-bind="profile.name" value="${esc(p.name || "")}" placeholder="Display Name / Real Name ([[Real Name]])" />
            <input class="cv-input" data-bind="profile.headline" value="${esc(getField(p.headline, lang))}" placeholder="Headline" />
          </div>
          <div style="flex:1 1 240px">
            <input class="cv-input mono" data-bind="profile.location" value="${esc(getField(p.location, lang))}" placeholder="Location" />
            <input class="cv-input mono" data-bind="profile.email" value="${esc(p.email || "")}" placeholder="Email" />
            <input class="cv-input mono" data-bind="profile.github" value="${esc(p.github || "")}" placeholder="GitHub URL" />
          </div>
        </header>

        <section class="cv-section">
          <div class="cv-sec-head"><h2 class="cv-sec-title">${esc(t.resumeSecSummary)} (tip: wrap private words in [[...]])</h2></div>
          <textarea class="cv-textarea" data-bind="profile.summary">${esc(getField(p.summary, lang))}</textarea>
        </section>

        <section class="cv-section">
          <div class="cv-sec-head">
            <h2 class="cv-sec-title">${esc(t.resumeSecEdu)}</h2>
            <button type="button" class="cv-mini-btn" id="addEduBtn">${esc(t.resumeAddEdu)}</button>
          </div>
          ${edRows}
        </section>

        <section class="cv-section">
          <div class="cv-sec-head">
            <h2 class="cv-sec-title">${esc(t.resumeSecProjects)}</h2>
            <button type="button" class="cv-mini-btn" id="addProjBtn">${esc(t.resumeAddProject)}</button>
          </div>
          ${projRows}
        </section>

        <section class="cv-section">
          <div class="cv-sec-head">
            <h2 class="cv-sec-title">${esc(t.resumeSecSkills)}</h2>
            <button type="button" class="cv-mini-btn" id="addSkillBtn">${esc(t.resumeAddSkill)}</button>
          </div>
          <div class="cv-skills-grid">${skillRows}</div>
        </section>
      `;

      bindEditInputs(lang);
    }

    syncToolbar();
  }

  function bindEditInputs(lang) {
    sheet.querySelectorAll("[data-bind]").forEach((el) => {
      const ev = el.type === "checkbox" ? "change" : "input";
      el.addEventListener(ev, () => {
        const bind = el.getAttribute("data-bind");
        const val = el.type === "checkbox" ? el.checked : el.value;

        if (bind === "profile.name") activeData.profile.name = val;
        else if (bind === "profile.email") activeData.profile.email = val;
        else if (bind === "profile.github") activeData.profile.github = val;
        else if (bind === "profile.headline") setField(activeData.profile, "headline", lang, val);
        else if (bind === "profile.location") setField(activeData.profile, "location", lang, val);
        else if (bind === "profile.summary") setField(activeData.profile, "summary", lang, val);
        else if (bind.startsWith("edu.")) {
          const idx = Number(el.closest("[data-edu-idx]").getAttribute("data-edu-idx"));
          const ed = activeData.education[idx];
          if (bind === "edu.school") setField(ed, "school", lang, val);
          if (bind === "edu.degree") setField(ed, "degree", lang, val);
          if (bind === "edu.details") setField(ed, "details", lang, val);
          if (bind === "edu.period") ed.period = val;
          if (bind === "edu.redacted") ed.redacted = Boolean(val);
        } else if (bind.startsWith("proj.")) {
          const idx = Number(el.closest("[data-proj-idx]").getAttribute("data-proj-idx"));
          const pr = activeData.projects[idx];
          if (bind === "proj.name") pr.name = val;
          if (bind === "proj.url") pr.url = val;
          if (bind === "proj.period") pr.period = val;
          if (bind === "proj.role") setField(pr, "role", lang, val);
          if (bind === "proj.summary") setField(pr, "summary", lang, val);
          if (bind === "proj.highlights") {
            const bullets = val.split("\n").map((s) => s.trim()).filter(Boolean);
            setField(pr, "highlights", lang, bullets);
          }
          if (bind === "proj.tags") pr.tags = val.split(",").map((s) => s.trim()).filter(Boolean);
        } else if (bind.startsWith("skill.")) {
          const idx = Number(el.closest("[data-skill-idx]").getAttribute("data-skill-idx"));
          const sk = activeData.skills[idx];
          if (bind === "skill.group") setField(sk, "group", lang, val);
          if (bind === "skill.items") sk.items = val.split(",").map((s) => s.trim()).filter(Boolean);
        }
        saveDraftLocal();
      });
    });

    sheet.querySelector("#addEduBtn")?.addEventListener("click", () => {
      activeData.education.push({
        school: { en: "University Name", zh: "大学名称" },
        degree: { en: "Major / Degree", zh: "专业名称" },
        period: "2026 – 2030",
        redacted: true,
        details: { en: "", zh: "" }
      });
      saveDraftLocal();
      renderSheet();
    });
    sheet.querySelector("#addProjBtn")?.addEventListener("click", () => {
      activeData.projects.push({
        name: "New Project",
        url: "",
        role: { en: "Author", zh: "作者" },
        period: "2026",
        summary: { en: "Short project description.", zh: "一句话项目介绍。" },
        highlights: { en: ["Key outcome or technical contribution."], zh: ["核心实现与亮点。"] },
        tags: ["Python"]
      });
      saveDraftLocal();
      renderSheet();
    });
    sheet.querySelector("#addSkillBtn")?.addEventListener("click", () => {
      activeData.skills.push({ group: { en: "Tools", zh: "工具栈" }, items: ["Git", "Linux"] });
      saveDraftLocal();
      renderSheet();
    });

    sheet.querySelectorAll("[data-remove-edu]").forEach((b) => {
      b.addEventListener("click", () => {
        activeData.education.splice(Number(b.getAttribute("data-remove-edu")), 1);
        saveDraftLocal();
        renderSheet();
      });
    });
    sheet.querySelectorAll("[data-remove-proj]").forEach((b) => {
      b.addEventListener("click", () => {
        activeData.projects.splice(Number(b.getAttribute("data-remove-proj")), 1);
        saveDraftLocal();
        renderSheet();
      });
    });
    sheet.querySelectorAll("[data-remove-skill]").forEach((b) => {
      b.addEventListener("click", () => {
        activeData.skills.splice(Number(b.getAttribute("data-remove-skill")), 1);
        saveDraftLocal();
        renderSheet();
      });
    });
  }

  // ========== Vault Modal Open / Close / Submit ==========
  function openModal(mode) {
    modalMode = mode;
    const lang = i18n.getLang();
    const t = i18n.dict[lang] || i18n.dict.en;
    if (vaultModalTitle) vaultModalTitle.textContent = mode === "encrypt" ? t.resumeSetupTitle : t.resumeModalTitle;
    if (vaultModalDesc) vaultModalDesc.textContent = mode === "encrypt" ? t.resumeSetupDesc : t.resumeModalDesc;
    if (vaultSubmitBtn) vaultSubmitBtn.textContent = mode === "encrypt" ? t.resumeEncryptBtn : t.resumeModalUnlock;
    if (vaultError) { vaultError.hidden = true; vaultError.textContent = ""; }
    if (vaultPassInput) vaultPassInput.value = "";
    vaultOverlay.hidden = false;
    setTimeout(() => vaultPassInput?.focus(), 40);
  }

  function closeModal() {
    vaultOverlay.hidden = true;
  }

  vaultCancelBtn?.addEventListener("click", closeModal);
  vaultOverlay?.addEventListener("click", (e) => { if (e.target === vaultOverlay) closeModal(); });

  vaultForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pass = (vaultPassInput?.value || "").trim();
    if (!pass) return;
    if (vaultError) vaultError.hidden = true;

    if (modalMode === "encrypt") {
      try {
        const encrypted = await encryptPayload(activeData, pass);
        vaultObj = encrypted;
        localStorage.setItem(VAULT_LOCAL_KEY, JSON.stringify(encrypted));
        sessionStorage.setItem(SESSION_PASS_KEY, pass);
        isUnlocked = true;
        saveDraftLocal();
        downloadFile("resume.vault.json", encrypted);
        closeModal();
        renderSheet();
      } catch (err) {
        if (vaultError) {
          vaultError.textContent = err.message || "Encryption failed";
          vaultError.hidden = false;
        }
      }
      return;
    }

    // Unlock mode: try remote data/resume.vault.json or local cached vault
    const sourceVault = vaultObj || (() => {
      try {
        const raw = localStorage.getItem(VAULT_LOCAL_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch { return null; }
    })();

    if (!sourceVault) {
      if (vaultError) {
        vaultError.textContent = "No encrypted vault found yet (data/resume.vault.json). Click 'Edit' then 'Encrypt & Save Vault' to create yours.";
        vaultError.hidden = false;
      }
      return;
    }

    try {
      const decrypted = await decryptPayload(sourceVault, pass);
      activeData = decrypted;
      isUnlocked = true;
      sessionStorage.setItem(SESSION_PASS_KEY, pass);
      saveDraftLocal();
      closeModal();
      renderSheet();
    } catch {
      if (vaultError) {
        vaultError.textContent = "Incorrect passcode. Unable to decrypt vault.";
        vaultError.hidden = false;
      }
    }
  });

  // ========== Toolbar Actions ==========
  unlockBtn?.addEventListener("click", () => {
    if (isUnlocked) {
      // Lock back to public redacted state
      isUnlocked = false;
      isEditing = false;
      sessionStorage.removeItem(SESSION_PASS_KEY);
      activeData = clone(publicData);
      localStorage.removeItem(DRAFT_KEY);
      renderSheet();
    } else {
      openModal("unlock");
    }
  });

  editBtn?.addEventListener("click", () => {
    isEditing = !isEditing;
    renderSheet();
  });

  encryptBtn?.addEventListener("click", () => {
    openModal("encrypt");
  });

  exportJsonBtn?.addEventListener("click", () => {
    downloadFile("resume.json", activeData);
  });

  resetBtn?.addEventListener("click", () => {
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(VAULT_LOCAL_KEY);
    sessionStorage.removeItem(SESSION_PASS_KEY);
    isUnlocked = false;
    isEditing = false;
    activeData = clone(publicData);
    renderSheet();
  });

  exportPdfBtn?.addEventListener("click", () => {
    const wasEditing = isEditing;
    if (wasEditing) {
      isEditing = false;
      renderSheet();
    }
    requestAnimationFrame(() => {
      setTimeout(() => window.print(), 60);
    });
  });

  // ========== Boot ==========
  async function boot() {
    try {
      const res = await fetch("data/resume.json", { cache: "no-cache" });
      if (res.ok) publicData = await res.json();
    } catch { /* fallback below */ }

    if (!publicData) {
      publicData = {
        profile: {
          name: "MIA_Ether",
          handle: "@MIA03ther",
          location: { en: "Guangzhou, China (23.13°N)", zh: "中国 · 广州 (23.13°N)" },
          headline: { en: "Undergraduate · Learning AI Applications, Backend & Data", zh: "本科在读 · AI 应用 / 后端 / 数据" },
          summary: { en: "Public redacted dossier.", zh: "公开脱敏版档案。" },
          email: "mia03ther@gmail.com",
          github: "https://github.com/mia03ther",
          x: "https://x.com/MIA03ther"
        },
        education: [{
          school: { en: "[REDACTED] University", zh: "████████ 大学" },
          degree: { en: "B.S. in [REDACTED]", zh: "████████ 专业" },
          period: "2026 – 2030",
          redacted: true
        }],
        skills: [],
        projects: [],
        roadmap: []
      };
    }

    try {
      const vRes = await fetch("data/resume.vault.json", { cache: "no-cache" });
      if (vRes.ok) {
        const parsedVault = await vRes.json();
        if (parsedVault && parsedVault.salt && parsedVault.iv && parsedVault.data) {
          vaultObj = parsedVault;
        }
      }
    } catch { /* optional vault */ }

    // Restore draft or session unlock if available
    let restored = false;
    try {
      const draftRaw = localStorage.getItem(DRAFT_KEY);
      if (draftRaw) {
        const parsed = JSON.parse(draftRaw);
        if (parsed && parsed.data) {
          activeData = parsed.data;
          isUnlocked = Boolean(parsed.unlocked);
          restored = true;
        }
      }
    } catch { /* ignore */ }

    if (!restored) activeData = clone(publicData);

    renderSheet();

    const params = new URLSearchParams(window.location.search);
    if (params.get("print") === "1") {
      setTimeout(() => window.print(), 250);
    }
  }

  window.addEventListener("mia:langchange", renderSheet);
  boot();
})();
