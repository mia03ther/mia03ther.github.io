# MIA_Ether — Personal Universe, Blog & Redacted Resume Studio

Live at **[https://mia03ther.github.io](https://mia03ther.github.io)**

Pure static HTML + CSS + Vanilla JS (zero build step, ready for GitHub Pages).

## Highlights

- **Dual-Temperament Contrast Aesthetic**:
  - **Daylight (`[data-theme="light"]`)**: Engineering blueprint grid, clean paper tones, high-contrast ink typography.
  - **Nocturne (`[data-theme="dark"]`)**: Guangzhou monsoon rain streaks canvas, neon crimson accents, and a floating crimson vinyl totem.
- **9-Language i18n**: Complete translations across `en`, `zh`, `ru`, `it`, `es`, `ja`, `pt`, `ko`, `fr`.
- **Native Markdown Blog (`blog.html` & `post.html`)**:
  1. Add a `.md` file under `posts/`
  2. Register its metadata in `posts/index.json`
  3. `git push` — homepage, archive search/filters, TOC, and interactive terminal (`blog` / `read <slug>`) update automatically.
- **Redacted Portfolio & Encrypted Resume Studio (`resume.html`)**:
  - Public edition automatically masks sensitive entries with `[REDACTED]` black bars.
  - Edit your full dossier inline in the browser, export a clean **A4 vector PDF** (`Export PDF`), and encrypt your private edition locally via **AES-256-GCM + PBKDF2** (`Encrypt & Save Vault` → save as `data/resume.vault.json`) so no sensitive personal details are exposed in plain text on GitHub.

## Structure

```text
.
├── index.html          # Scroll-driven personal universe homepage
├── blog.html           # Markdown blog archive with search & tag filters
├── post.html           # Distraction-free Markdown reader with TOC
├── resume.html         # Portfolio & editable dossier with vault unlock + PDF export
├── css/styles.css      # Design system + @media print A4 PDF rules
├── js/
│   ├── i18n.js         # 9-language dictionary + redaction helpers
│   ├── md.js           # Zero-dependency Markdown parser
│   ├── main.js         # Scroll continuum, rain canvas, terminal, home sync
│   ├── blog.js         # Archive & reader logic
│   └── resume.js       # Inline CV editor, WebCrypto AES-256-GCM vault & PDF print
├── data/
│   └── resume.json     # Public redacted portfolio/CV dataset
└── posts/
    ├── index.json      # Post registry
    └── *.md            # Markdown essays
```
