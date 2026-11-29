# MIA_Ether — Personal Site, Blog & Redacted Resume

Live at **[https://mia03ther.github.io](https://mia03ther.github.io)**

Pure static HTML + CSS + Vanilla JS (zero build step, ready for GitHub Pages).

## Highlights

- **Restrained Editorial Minimalism**: Narrow `680px` reading column inspired by `paco.me`, `antfu.me`, `emilkowal.ski`, and `yanbowa.ng`, blending crisp sans-serif body typography (`Inter` / `LXGW WenKai`), selective italic serif phrasing (`Playfair Display`), and subtle corner-growing generative canvas branches.
- **9-Language i18n**: Full translations across `en`, `zh`, `ru`, `it`, `es`, `ja`, `pt`, `ko`, `fr`.
- **Native Markdown Blog (`blog.html` & `post.html`)**:
  1. Add a `.md` file under `posts/`
  2. Register its metadata in `posts/index.json`
  3. `git push` — homepage, year-grouped tabular archive, TOC, and `>_` terminal commands (`blog` / `read <slug>`) update automatically.
- **Redacted Portfolio & Encrypted Resume Studio (`resume.html`)**:
  - Public edition masks sensitive academic fields with clean black redaction bars.
  - Inline browser editing (`Edit`), crisp A4 vector PDF export (`Export PDF`), and local **AES-256-GCM + PBKDF2** vault encryption (`Encrypt Vault` → save as `data/resume.vault.json`) so no sensitive text is exposed on GitHub.
