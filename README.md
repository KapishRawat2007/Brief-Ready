# BriefReady

**Paste a vague client request. Get a clear, honest brief.**

BriefReady is a single-page web app for freelancers and small teams. The user pastes one project request (from WhatsApp, email or a freelance platform) and the app shows every point with a status, quotes the client's original wording, and builds an editable brief, a deliverables checklist and a full list of questions to send back to the client.

> **Core principle:** the tool never presents an assumption as a fact. Anything the client did not state is shown as **To be confirmed**. Calendar dates worked out from words like "by Friday" are clearly labelled **Calculated**, shown next to the client's own quote.

Built by **Team Khotey Sikkey** (Kapish Rawat, Sahil Bisht), Swami Rama Himalayan University (SRHU).

---

## Project status

Audit date: **10 December 2026** (branch `feature`, commit `1b01368`).

- **Engine and core build (working and verified):**
  - Rule-based extraction, vague-term flagging, 21-rule missing-decision detection, UTC date resolver (`src/engine/dateResolver.js`), uncapped grouped question builder, brief/checklist builders, and `StatusRing` segment math are implemented and verified.
  - `npm run lint` (`oxlint`): **0 warnings, 0 errors** across 32 files.
  - `npm run test` (`vitest run`): **14 passed, 0 failed** in `src/tests/engine.test.js`.
  - `npm run build` (`vite build`): **succeeded** (`dist/index.html`, `dist/assets/index-C9xu5CLD.css`, `dist/assets/index-BFkw-mKY.js`).
  - Privacy scan across `src/` (excluding tests) and `index.html` (32 files): **0 hits** for `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `fetch(`, `XMLHttpRequest`, `WebSocket`, or `dangerouslySetInnerHTML`.
- **Partial (known code issues found during audit):**
  - Grain overlay (`.fx-grain.grain-overlay`) stays `display: none` because `<BackgroundFX />` renders outside `.app-shell[data-fx="on"]`.
  - Highlight `scrollIntoView` in `src/components/OriginalPane.jsx` passes `behavior: 'smooth'` without checking `prefers-reduced-motion: reduce`.
  - `StatusRing` animates `opacity` and `transform: scale` instead of SVG `stroke-dashoffset`.
- **Unverified / Not started:**
  - Live browser UI verification (light/dark mode contrast, 13 visual effects, highlighting, editing, copy buttons, reset, reference date input, keyboard-only navigation, reduced motion, and layout checks at `360x640`, `390x844`, `768x1024`, `1366x768`, `1920x1080`, `2560x1080`, `800x400`) is **Unverified** because Chrome remote debugging (`DevToolsActivePort`) was unavailable during the audit.
  - Vercel production deployment is **Not started**.

---

## What it does (v1 scope)

| Status | Meaning |
|---|---|
| **Confirmed** (green) | The client stated it explicitly. The quoted phrase is shown. |
| **Unclear** (amber) | The wording is vague ("modern", "simple", "ASAP"). The phrase is flagged and kept, never removed or reworded. Each becomes a clarifying question. |
| **Missing** (red) | An important decision the request does not settle (page count, content provider, deadline, definition of done, budget...). |

Implemented features in the codebase:

- Paste one request (up to **10,000 characters**, counter turns amber at 9,000+ and red at 10,000+); original text shown side by side with the review
- Extraction of deliverables, page counts/named pages, features, constraints, platforms/technologies, delivery formats, dates, budgets, responsibilities/content, done-criteria, target audience, and design notes
- Confirmed / Unclear / Missing labels with exact quoted phrases (`quote === text.slice(start, end)`)
- **Calendar dates with the day of the week**: "by Friday" resolves to *Friday, 11 December 2026* (calculated from the "Request received on" date input, defaulting to today)
- Vague-term flagging and 21-rule unsettled-decision detection
- Deliverables checklist built from confirmed deliverables, features, constraints, and resolved deadlines only
- "To be confirmed" placeholders for every unresolved field
- **All necessary client questions** (uncapped), grouped into Scope and deadline, Content and delivery, and Other details with continuous numbering
- Editable brief, checklist and questions (in memory until Reset, with inline confirmation before overwriting edits), plus separate **Copy** buttons
- Click a Confirmed or Unclear status badge to highlight its phrase in the original text
- Colour **and** text status labels with inline SVG icons, plus a permanent "no assumptions" notice
- Glass-style cards, light and dark mode (pre-paint system theme + session-only toggle), layout stability shell (`AppShell` + fixed `BackgroundFX`), `StatusRing` donut, and CSS effects (grain overlay currently inactive — see Project status)
- Four one-click sample requests, Clear / Reset buttons, and edge-case banners
- Privacy first: no storage APIs or network calls in source code

## Deliberately NOT in v1

These are not built and must not be added in v1:

- History of past requests and the learning dictionary (no `IndexedDB` / `localStorage`)
- Reply merging (pasting the client's answers to update the brief)
- Platform-ready export (separate Email / WhatsApp formats, PDF, Markdown, or TXT download)

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React `19.3.1` + Vite `8.4.2` (JavaScript, JSX) |
| Styling | Plain CSS in `src/styles.css` with CSS variables (`[data-theme]`, gradients, keyframes, `backdrop-filter`, `@property`) |
| Effects | Browser built-ins only: `IntersectionObserver`, Pointer Events, View Transitions API (`document.startViewTransition` with fallback), inline SVG |
| Icons | Hand-written inline SVG components in `src/components/icons.jsx` |
| Analysis | In-browser, rule-based engine (`src/engine/`). No LLM, no backend, no API keys |
| Linting | `oxlint` `1.97.0` (from Vite template; `eslint` is not installed — see `requirements.txt`) |
| Tests (dev only) | Vitest `5.1.2` |
| Hosting | Vercel (static deployment, not yet deployed) |
| Version control | GitHub (`https://github.com/KapishRawat2007/Brief-Ready.git`) |

## Getting started

`package.json` does not define an `engines` field. Verified locally on **Node `v26.13.0`** (v1 spec targets Node 20 LTS or newer).

```bash
git clone https://github.com/KapishRawat2007/Brief-Ready.git
cd Brief-Ready
npm install

npm run dev        # http://localhost:5173
npm run lint       # runs oxlint
npm run test       # runs Vitest (vitest run)
npm run build      # builds production bundle into dist/
npm run preview    # previews dist/
```

`package.json` scripts:
- `dev`: `vite`
- `build`: `vite build`
- `lint`: `oxlint`
- `test`: `vitest run`
- `preview`: `vite preview`

## Project structure

```
Brief Ready/
├─ AGENT.md
├─ PRD.md
├─ README.md
├─ requirements.txt
├─ .gitignore
├─ .oxlintrc.json
├─ index.html                # inline script sets data-theme before first paint
├─ package.json
├─ package-lock.json
├─ vite.config.js
├─ public/
│  └─ favicon.svg
└─ src/
   ├─ main.jsx
   ├─ App.jsx
   ├─ styles.css             # tokens, light/dark themes, layout rules, animations
   ├─ components/
   │  ├─ AnimatedCounter.jsx
   │  ├─ AppShell.jsx
   │  ├─ BackgroundFX.jsx
   │  ├─ CopyButton.jsx
   │  ├─ DateChip.jsx
   │  ├─ EditableSection.jsx
   │  ├─ icons.jsx
   │  ├─ ItemCard.jsx
   │  ├─ NoAssumptionsNotice.jsx
   │  ├─ OriginalPane.jsx
   │  ├─ ReferenceDate.jsx
   │  ├─ RequestInput.jsx
   │  ├─ ReviewPane.jsx
   │  ├─ StatusBadge.jsx
   │  ├─ StatusRing.jsx
   │  └─ ThemeToggle.jsx
   ├─ hooks/
   │  ├─ ripple.js
   │  ├─ useReveal.js
   │  ├─ useSpotlight.js
   │  └─ useTheme.js
   ├─ engine/
   │  ├─ analyze.js
   │  ├─ builders.js
   │  ├─ dateResolver.js
   │  ├─ expectedDecisions.js
   │  ├─ extractors.js
   │  ├─ utils.js
   │  └─ vagueTerms.js
   ├─ data/
   │  └─ samples.js
   └─ tests/
      └─ engine.test.js
```

## How the engine works

1. Keep character offsets of the original, unmodified text.
2. Run regex extractors (`extractConfirmedItems`) for deliverables, pages, features, constraints, platforms, formats, dates, budgets, responsibilities, done-criteria, target audience, and design notes.
3. Deduplicate and resolve overlapping ranges, then run `resolveDate(quote, referenceDate)` using UTC/integer date math (`src/engine/dateResolver.js`) to attach `resolved` **Calculated** dates and weekdays (converting invalid calendar dates to Unclear).
4. Scan for vague terms (`extractUnclearItems`). Each match is kept verbatim as an **Unclear** item.
5. Evaluate `EXPECTED_DECISIONS` (`detectMissingDecisions`) for triggers matching the detected project type that are not already covered.
6. Build the brief and checklist (`buildBrief`, `buildChecklist`) from Confirmed items only (with Unclear quotes under "Needs clarification" and "To be confirmed" for unstated fields).
7. Build the uncapped, grouped question list (`buildQuestions`) from every Unclear item, every Missing item, and every resolved date where `assumption` or `inPast` is true.

## Theme and motion

- Dark mode starts from `prefers-color-scheme` via the inline script in `index.html` and follows system changes until toggled; the toggle applies only for the current session (nothing is stored).
- Animations use `transform` and `opacity` (plus colour transitions, SVG stroke draw on copy check, View Transition `clip-path`, and `@property --angle` border rotation) and are disabled via `@media (prefers-reduced-motion: reduce)` (note: `OriginalPane` highlight `scrollIntoView` still passes `behavior: 'smooth'`).
- Spotlight, tilt, and scan beam are disabled on `(hover: none)` and screens `<= 640px`.

## Deploy to Vercel

- **GitHub repo:** `https://github.com/KapishRawat2007/Brief-Ready.git`
- **Live Vercel URL:** `[Placeholder: not yet deployed / no Vercel URL in repository]`

Steps when ready to deploy:
1. Push the branch to GitHub.
2. Import the repository in Vercel with framework preset **Vite**, build command `npm run build`, output directory `dist`.
3. No environment variables are needed.

## Roadmap (after v1)

History and learning dictionary, reply merging, Email / WhatsApp / PDF / Markdown export, project-type templates, Hindi and Hinglish support, optional LLM-assisted extraction with explicit user consent, saved theme preference.
