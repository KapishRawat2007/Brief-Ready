# BriefReady

**Paste a vague client request. Get a clear, honest brief.**

`React 19` · `Vite 8` · `JavaScript / JSX` · `Plain CSS` · `Rule-Based Engine` · `No Backend or AI Model` · `Vitest (62 passing)`

BriefReady turns messy client messages from WhatsApp, email, or freelance platforms into a structured brief, deliverables checklist, and client question list without inventing details.

---

## Live demo and repository

- **Live demo:** [ADD LIVE LINK]
- **GitHub repository:** [ADD GITHUB LINK]
- **Authentication:** No login or sign-up required; everything runs locally in your browser.

---

## The problem it solves

Freelancers, students, and small studios regularly receive project requests that skip essential details such as page count, key features, content ownership, budget, or sign-off criteria. When a builder fills those gaps with guesses, deadlines slip and client expectations diverge from what gets built. BriefReady inspects what the client actually wrote, separates hard facts from ambiguous wording, and surfaces every unanswered project decision before work starts.

> **Guiding rule — no assumptions:** BriefReady never presents an assumption as a fact. Anything the client did not state appears as **To be confirmed**. Every **Confirmed** and **Unclear** item carries an exact quote from the client's text; the only computed output is a calendar date from relative phrases (for example, `"by Friday"`), which is always displayed beside the client's words in a **Calculated** chip.

---

## Try it in one minute

1. Open the app (either at the live link or locally at `http://localhost:5173/`).
2. Paste a vague client request into **Client request**, for example:
   ```text
   Build a modern 5 page website with a contact form by Friday.
   ```
   *(Or click one of the 4 built-in sample buttons above the input.)*
3. Click **Analyse** (keep or adjust **Request received on**). You will see:
   - **Confirmed:** `"5 page"` (`Pages / screens`), `"website"` (`Deliverable`), `"contact form"` (`Feature`), and `"by Friday"` (`Deadline`) paired with a **Calculated** weekday and calendar date (for example, `Friday, 11 December 2026` when **Request received on** is `2026-12-10`).
   - **Unclear:** `"modern"`, flagged verbatim alongside a clarifying question.
   - **Missing:** unstated project decisions listed as **To be confirmed** and turned into grouped questions.
4. Click the **Reply** tab, paste a follow-up client reply containing one specific answer and one vague answer:
   ```text
   Budget is $500. Maybe support, we will decide later.
   ```
   Click **Preview merge**. In the preview modal, **Budget** is staged to move to **Confirmed** (`$500`), while **Ongoing support** stays **Unclear** with `"Maybe support, we will decide later"`. Click **Accept**.
5. Review the updated **Brief**, **Checklist**, and **Questions** tabs (or edit them directly).
6. Click **Export** in the top bar to preview **Plain text**, **Email**, or **WhatsApp** formatting, copy to clipboard, download `.md` or `.txt`, or click **Print / Save as PDF**.

---

## Features

### Core

- **Paste and analyse:** Accepts up to 10,000 characters with a live character counter (amber warning from 9,000 characters, blocks submission cleanly over 10,000), non-English script warning banner, and 4 built-in sample requests.
- **Labelled extraction with exact quotes:** Classifies items as **Confirmed** (green), **Unclear** (amber), or **Missing** (red) while enforcing verbatim `quote === text.slice(start, end)` offsets.
- **Vague-term flagging without rewriting:** Flags ambiguous terms (`"modern"`, `"simple"`, `"ASAP"`, `"fast"`, `"some"`, brand comparisons like `"like Stripe"`, and custom dictionary words) verbatim and generates a clarifying question per term without altering the original wording.
- **Editable brief, checklist, and client questions:** Separate tabs for **Brief** (statements marked `To be confirmed` when unstated), **Checklist** (confirmed deliverables, features, constraints, and resolved deadlines only), and **Questions** (uncapped list continuously numbered across **Scope and deadline**, **Content and delivery**, and **Other details**), with per-section copy buttons.
- **UTC calendar date resolution:** Resolves relative dates (`"by Friday"`, `"end of this month"`, `"in 2 weeks"`, `"2026-12-20"`) against the **Request received on** reference date using integer UTC date maths (`src/engine/dateResolver.js`), never reading the clock inside the engine. Vague words (`"ASAP"`, `"soon"`) are never converted into dates.
- **Click-to-highlight traceability:** Clicking any item badge scrolls to and highlights its exact quote in the original request (or in the **Reply** tab when the evidence came from a merged client reply).

### Round 3 improvements

1. **On-device history and learning dictionary:**
   - Auto-saves up to **50 deduplicated analyses** in browser storage with **Open**, inline **Rename**, **Duplicate**, **Delete**, confirmed **Clear all**, and automatic working-draft restore after page refresh.
   - User-controlled **learning dictionary** (`Dictionary` modal): add, edit, or delete extra vague terms, allow-listed not-vague terms, and custom questions with trigger keywords; highlight text inside the original request and click **Mark vague** or click **Not vague** on a flagged card; validate and round-trip dictionary JSON import/export (200 KB cap, schema check).
2. **Client reply merging:**
   - Paste client replies (up to 10,000 characters), segment sentences and inline/multi-line numbered answers (`1. ... 2. ... 3. ...`), and match answers across open categories including **Other details** (`paymentGateway`, `paymentTerms`, `support`) and meaningful-word question overlap (**Suggested match**).
   - Preview (`n of m questions answered`), `Matched by number` badges, side-by-side contradiction resolution (**Keep earlier** vs **Use client reply**), manual assignment or ignore for unmatched segments, rejection of accidentally pasted question lists, idempotent re-merge protection (`This reply was already merged. Nothing changes.`), sequential multi-reply history persistence, and visible failure messages (`No answers could be matched`).
3. **Platform-ready export:**
   - **Plain text**, **Email** (generated subject line + numbered questions), and **WhatsApp** (`*bold*` headings, flattened lists, automatic splitting at 3,500 characters with per-part **Copy** buttons).
   - Toggleable sections (**Brief**, **Checklist**, **Questions**, **Original request**), clipboard copy with `"Copied"` feedback and selectable text fallback, safe dated `.md` and `.txt` file downloads, and **PDF export via browser print** (`PrintView` + `@media print` CSS).

### Reliability, accessibility, and UI refresh

- **Reliability:** First-load 3-step onboarding (**Paste**, **Review**, **Copy** + **Try a sample**), explicit empty states on every panel, `useBusy` double-click guard on critical buttons, and a top-level `ErrorBoundary` with draft-only **Reset** and console error logging on reply-merge exceptions.
- **Visual design & controls:** Light and dark `[data-theme]` token sets initialized from `prefers-color-scheme` with a session-only **ThemeToggle**, translucent floating header with scroll hysteresis (`src/utils/scrollState.js`), SVG `StatusRing` summary beside animated counters, desktop fine-pointer **CustomCursor** with a header **Cursor** toggle (`aria-pressed`), and `prefers-reduced-motion: reduce` support disabling animations and cursor effects.
- **Accessibility & responsive layout:** Semantic HTML landmarks, native `<dialog>` modals (`useDialogModal`) with focus restoration, keyboard-accessible controls with `:focus-visible` rings, `aria-live` status feedback, colour + text + SVG icons on badges, and single-column responsive stacking tested down to `320px` width in layout styles.

---

## How it works

```mermaid
flowchart LR
  A["Paste client request<br/>(max 10,000 chars)"] --> B["Pure rule engine<br/>analyzeRequest() + dateResolver()"]
  B --> C["Labelled Review<br/>Confirmed / Unclear / Missing"]
  C --> D["Editable Outputs<br/>Brief / Checklist / Questions"]
  C --> E["Reply Tab<br/>previewMerge() -> applyMerge()"]
  E --> D
  D --> F["History & Dictionary<br/>localStorage + memory fallback"]
  D --> G["Export Modal<br/>Plain / Email / WhatsApp / .md / .txt / Print PDF"]
```

---

## Round 3 requirements

| Organiser requirement | What was built | Where to see it |
|---|---|---|
| **Reliable core workflow** | Enforced strict quote/offset invariants, empty/oversize/non-Latin guards, stale-analysis Export disable, `useBusy` double-click locks, `ErrorBoundary` with Reset, and draft restoration on refresh | `src/engine/analyze.js`, `src/engine/utils.js`, `src/components/ErrorBoundary.jsx`, `src/hooks/useBusy.js`, `src/hooks/useDraft.js` |
| **Stronger technical implementation** | Expanded to a modular 12-file pure JS engine with UTC integer date maths, single versioned `localStorage` wrapper (`schemaVersion: 1`) with memory fallback, reply merge preview/apply/replay pipeline, and 62 automated Vitest tests | `src/engine/*`, `src/storage/storage.js`, `src/tests/*` |
| **Better usability & real-world practicality** | Built **Plain text / Email / WhatsApp** exports (with 3,500-char WhatsApp splitting), `.md`/`.txt` downloads, print-to-PDF stylesheet, **History** search/manage panel (50 entries), **Learning dictionary**, **Reply merging**, and 1-click **Try a sample** onboarding | `src/components/ExportPanel.jsx`, `src/components/HistoryPanel.jsx`, `src/components/DictionaryPanel.jsx`, `src/components/ReplyPanel.jsx`, `src/components/MergePreview.jsx` |
| **Fixed Round 2 bugs & incomplete features** | Resolved layout stretching (`BackgroundFX`, sticky `OriginalPane`), modal re-open focus/state bug after `Cancel`/`Accept`, `"30/40/30"` payment-split false deadline warning, `"Other details"` (`paymentGateway`, `paymentTerms`, `support`) reply matching, `History` rename Save closing, and immediate reply persistence on refresh | `src/styles.css`, `src/hooks/useDialogModal.js`, `src/hooks/useHistory.js`, `src/engine/replyMerge.js`, `src/components/HistoryEntryRow.jsx`, `src/engine/builders.js` |
| **Plan changes explained** | Documented every deliberate shift (`localStorage` over IndexedDB, transparent user dictionary over model training, print stylesheet for PDF, `oxlint` from template, plain CSS, no LLM mode, no survey) with technical reasons | README **Changes from the original plan**, `PRD.md`, `docs/TESTING.md` |

---

## Changes from the original plan

| Area | Originally planned | What is actually built | Reason |
|---|---|---|---|
| **Browser storage** | Considered `IndexedDB` | Versioned `localStorage` wrapper (`src/storage/storage.js`) with in-memory `Map` fallback and quota/unavailable notices | Synchronous startup restore without async IndexedDB boilerplate; stores 50 compact briefs and dictionary rules well inside storage quotas while falling back safely in private browsing |
| **Learning & adaptation** | Considered model training / adaptive weights | User-controlled transparent **learning dictionary** (`extraVagueTerms`, `notVagueTerms`, custom trigger-keyword questions + JSON import/export) | Preserves deterministic outputs and the no-assumptions rule: users see and edit every rule instead of relying on an opaque model |
| **PDF export** | Separate client-side PDF generator | Dedicated `PrintView` component + `@media print` CSS triggered via `window.print()` | Avoids heavy PDF runtime dependencies, works offline cleanly, and produces crisp selectable PDF output via the browser's Print dialog |
| **Styling & visual effects** | Plain static styling / considered utility frameworks | Pure custom CSS (`src/styles.css`) with CSS custom properties, `@media print`, `prefers-reduced-motion`, inline SVG icons, and native `<dialog>` | Keeps zero runtime UI dependencies, small bundle size, and full control over contrast, print CSS, and motion disabling |
| **AI / LLM extraction** | Considered optional LLM extraction | Strictly **rule-based engine only** (no LLM calls, no API keys, no network requests) | Guarantees determinism, zero API costs, instant offline speed, and full privacy |
| **Linter & tooling** | Standard ESLint setup | `oxlint` (`npm run lint`) from the Vite template configuration (`.oxlintrc.json`) | Inherited from the starter template and runs fast checks across 67 files; React Hook/JSX checks still covered across 62 Vitest tests |
| **User testing / survey** | Planned first-time user usability survey | Documented **Unverified**; automated component coverage run in `jsdom` instead | No live user survey or study was conducted prior to submission |

---

## Tech stack and AI-tool disclosure

| Layer | Technology |
|---|---|
| UI framework | React `^19.3.1` + ReactDOM `^19.3.1` (JavaScript / JSX) |
| Build & dev server | Vite `^8.4.0` + `@vitejs/plugin-react` `^6.3.0` |
| Styling & icons | Plain CSS (`src/styles.css` + `@media print`), CSS custom properties, hand-written inline SVGs (`src/components/icons.jsx`) |
| Storage | Versioned `localStorage` adapter (`src/storage/storage.js`) with in-memory `Map` fallback |
| Testing | Vitest `^5.1.2`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom` (devDependencies only) |
| Linting | `oxlint` `^1.94.0` (`npm run lint`, ESLint-compatible rule set configured in `.oxlintrc.json`) |
| Hosting & source control | Vercel (static Vite build from `dist/`), GitHub |
| Backend / AI / analytics | **None** |

**AI-tool & template disclosure:**
- **Antigravity** and **Claude** were used as AI coding assistants during development, debugging, refactoring, and documentation.
- The **Vite + React JavaScript starter template** was used as the initial project scaffold (including `oxlint` and template `@types/react` / `@types/react-dom` devDependencies; no TypeScript source files exist).
- **BriefReady itself contains no AI model, no LLM SDK, and makes no external API calls.**

---

## Getting started

**Prerequisites:**
- **Node.js** (`package.json` does not set `engines`; intended Node 20 LTS or newer; verified on **Node `v26.13.0`** with `npm`).

```bash
git clone [ADD GITHUB LINK]
cd "Brief Ready"
npm install
```

Run the development server:

```bash
npm run dev
```

Vite prints the local URL:

```text
  ➜  Local:   http://localhost:5173/
```

Run checks, build, and local production preview:

```bash
npm test         # Run the Vitest suite (vitest run)
npm run lint     # Run oxlint across the repository
npm run build    # Build production assets into dist/
npm run preview  # Serve the production dist/ bundle locally
```

---

## Project structure

```text
Brief Ready/
├─ AGENT.md                        # Implementation rules, UI messages, and invariants
├─ PRD.md                          # Product Requirements Document (v1.2 + Round 3 audit notes)
├─ README.md                       # Project documentation
├─ requirements.txt                # Dependency and constraint inventory
├─ docs/
│  └─ TESTING.md                   # Automated & manual test checklist and baseline records
├─ index.html                      # App shell and pre-paint prefers-color-scheme theme script
├─ package.json                    # Scripts (dev, build, lint, test, preview) and dependencies
├─ package-lock.json               # Locked npm dependency tree
├─ vite.config.js                  # Vite configuration with React plugin
├─ public/
│  └─ favicon.svg                  # Inline SVG app icon
└─ src/
   ├─ main.jsx                     # React root mount (RootApp)
   ├─ App.jsx                      # Main workbench state, tabs, modals, and workflow orchestration
   ├─ styles.css                   # Theme tokens, glass/layout CSS, animations, and @media print
   ├─ data/
   │  └─ samples.js                # 4 built-in sample client requests
   ├─ storage/
   │  └─ storage.js                # Single wrapped localStorage adapter with schema versioning & memory fallback
   ├─ utils/
   │  ├─ browserActions.js         # Clipboard copy with fallback, Blob download, and window.print()
   │  └─ scrollState.js            # Header scrolled hysteresis helper
   ├─ hooks/
   │  ├─ ripple.js                 # CSS button ripple trigger
   │  ├─ useBusy.js                # Synchronous ref lock against rapid double clicks
   │  ├─ useCursor.js              # Session-persisted fine-pointer cursor toggle state
   │  ├─ useDialogModal.js         # Native <dialog> open/close sync and focus restoration
   │  ├─ useDictionary.js          # Personal dictionary state & storage persistence
   │  ├─ useDraft.js               # Working draft auto-save (debounced + pagehide flush)
   │  ├─ useHistory.js             # History list state & immediate reply/action persistence
   │  ├─ useReveal.js              # IntersectionObserver section reveal hook
   │  ├─ useSpotlight.js           # Pointer spotlight hover helper
   │  └─ useTheme.js               # Session-only light/dark theme toggle state
   ├─ engine/                      # Pure JavaScript engine (no React, DOM, storage, or clock calls)
   │  ├─ analyze.js                # Main entry point analyzeRequest(text, { referenceDate, dictionary })
   │  ├─ builders.js               # Plain-text generators for Brief, Checklist, and Questions
   │  ├─ dateResolver.js           # UTC calendar date & weekday calculation + past/assumption flags
   │  ├─ dictionary.js             # User dictionary CRUD, JSON validation, and Unicode regex builder
   │  ├─ expectedDecisions.js      # Project-type detection and Missing decision rules
   │  ├─ exporters.js              # Plain text, Email, WhatsApp (3,500-char split), Markdown, filenames
   │  ├─ extractors.js             # Confirmed item extractors (deliverables, pages, features, deadlines, budget, gateways)
   │  ├─ history.js                # History list dedupe, 50-entry cap, rename, duplicate, delete
   │  ├─ replyMerge.js             # Reply segmentation, conflict checks, previewMerge, applyMerge, replayReplies
   │  ├─ replyTopics.js            # Topic maps, payment/support extractors, uncertainty & question-list detectors
   │  ├─ utils.js                  # Constants, UTF-16 offset clamping, overlap resolution, status ring helpers
   │  └─ vagueTerms.js             # Built-in + user vague-word scanner
   ├─ components/
   │  ├─ AnimatedCounter.jsx       # Count-up summary numbers (static under reduced motion)
   │  ├─ AppShell.jsx              # Sticky floating header, main layout shell, and footer
   │  ├─ BackgroundFX.jsx          # Fixed ambient background blobs
   │  ├─ ConfirmDialog.jsx         # Accessible modal confirmation prompt
   │  ├─ CopyButton.jsx            # Copy trigger with animated check state and aria-live feedback
   │  ├─ CustomCursor.jsx          # Portal-rendered fine-pointer custom cursor dot and trailing ring
   │  ├─ DateChip.jsx              # "Calculated" date badge shown beside the client's quote
   │  ├─ DictionaryList.jsx        # Inline term editor for vague / not-vague dictionary lists
   │  ├─ DictionaryPanel.jsx       # Modal dictionary manager and JSON import/export UI
   │  ├─ EditableSection.jsx       # Auto-sized editable Brief / Checklist / Questions textarea
   │  ├─ EmptyState.jsx            # Consistent panel empty state with inline SVG
   │  ├─ ErrorBoundary.jsx         # Top-level crash fallback with draft-only Reset
   │  ├─ ExportPanel.jsx           # Export format selector, clipboard copy, downloads, and print trigger
   │  ├─ ExportPreview.jsx         # Monospace preview with WhatsApp multi-part copy cards
   │  ├─ HistoryEntryRow.jsx       # Saved entry row with Open, inline Rename, Duplicate, Delete
   │  ├─ HistoryPanel.jsx          # Modal history list (up to 50 saved analyses)
   │  ├─ icons.jsx                 # Inline SVG icon components
   │  ├─ ItemCard.jsx              # Confirmed / Unclear / Missing item card with conflict & Not vague actions
   │  ├─ MarkVagueButton.jsx       # Inline selection toolbar to add selected request text as vague
   │  ├─ MergePreview.jsx          # Merge review modal with progress bar, conflict choice, and manual assign
   │  ├─ NoAssumptionsNotice.jsx   # Persistent "never assumes" banner
   │  ├─ OriginalPane.jsx          # Sticky request viewer with range highlighting
   │  ├─ PrintView.jsx             # Hidden screen / print-only export layout
   │  ├─ ReferenceDate.jsx         # "Request received on" date picker
   │  ├─ ReplyPanel.jsx            # Client reply textarea, date picker, and merged replies log
   │  ├─ RequestInput.jsx          # Input view with sample buttons and 10,000-char counter
   │  ├─ ReviewPane.jsx            # Filterable item list, status ring donut, and summary counters
   │  ├─ RootApp.jsx               # Wraps CustomCursor, ErrorBoundary, and App
   │  ├─ StatusBadge.jsx           # Clickable Confirmed / Unclear / Missing badge with icon + label
   │  ├─ StatusRing.jsx            # SVG donut chart of Confirmed / Unclear / Missing counts
   │  ├─ StorageNotice.jsx         # Non-blocking warning for unavailable/full/corrupted storage or draft restore
   │  └─ ThemeToggle.jsx           # Session-only sun/moon light/dark mode button
   └─ tests/
      ├─ engine.test.js            # Invariants, samples, edge cases, UTC dates, API/storage source scan (15 tests)
      ├─ exporters.test.js         # Plain/Email/WhatsApp/Markdown formats, 3,500 split, safe filenames (5 tests)
      ├─ historyAndDictionary.test.js # History cap/dedupe/rename & dictionary JSON validation (7 tests)
      ├─ reliability.test.jsx      # jsdom component flows, cursor, scroll hysteresis, rename, merge UI (15 tests)
      ├─ replyMerge.test.js        # Numbered/prose/gateway/terms/support matching, conflicts, Fix C, replay (16 tests)
      └─ storage.test.js           # Safe localStorage wrapper, quota/corruption fallback, schema checks (4 tests)
```

---

## Testing

All automated checks were run after the final Round 3 changes on **Node `v26.13.0`**:

- **`npm install`:** Up to date cleanly.
- **`npm test` (`vitest run`):** **6 test files passed, 62 tests passed, 0 failed**
  - `src/tests/storage.test.js` — 4 passed
  - `src/tests/exporters.test.js` — 5 passed
  - `src/tests/historyAndDictionary.test.js` — 7 passed
  - `src/tests/replyMerge.test.js` — 16 passed
  - `src/tests/engine.test.js` — 15 passed (including static source scan verifying `localStorage` appears only in `src/storage/storage.js` and `src/engine/` contains zero React/DOM/storage calls)
  - `src/tests/reliability.test.jsx` — 15 passed (`jsdom` UI/component tests covering onboarding, input edge cases, double-click guard, `ErrorBoundary`, modal close & re-open, History rename, and UI Reply merge + exception Reset)
- **`npm run lint` (`oxlint`):** **0 warnings, 0 errors** across 67 files.
- **`npm run build` (`vite build`):** **Succeeded in 423 ms** (`dist/` built cleanly).

**Manual verification scope:**
- Areas documented for manual browser verification: input edge cases (empty, 10,000+ chars, symbols, non-English scripts), blocked/full storage notices, rapid double clicks, keyboard-only Tab/Escape flows, light and dark mode contrast, `320px` responsive layout, `prefers-reduced-motion`, and browser print preview for PDF export.
- Note on local test environment: Live Chrome DevTools automation (`DevToolsActivePort`) was unavailable on the test host, so component flows were automated via `jsdom` in `src/tests/reliability.test.jsx` and live browser checks remain marked **Unverified** until checked manually. See [docs/TESTING.md](docs/TESTING.md) for the full test record.

---

## Privacy and reliability

- **Browser-only execution:** Zero backend servers, zero analytics scripts, zero cookies, and zero network requests (`fetch`, `XMLHttpRequest`, and `WebSocket` are prohibited and checked by `src/tests/engine.test.js`).
- **Safe versioned storage:** All persistent writes go through `src/storage/storage.js` using versioned keys (`briefready:v1:history`, `briefready:v1:draft`, `briefready:v1:dictionary`, `briefready:v1:cursor`) wrapped in `try/catch`.
- **Graceful storage failure:** If `localStorage` is disabled (`unavailable`), raises `QuotaExceededError` (`full`), or contains malformed JSON (`corrupted`), BriefReady automatically falls back to an in-memory `Map` for the current session and shows a non-blocking `StorageNotice` warning so work continues without data loss mid-session.
- **Fault isolation:** Rapid repeated clicks are blocked synchronously via `useBusy`; unexpected React render errors fall back to `ErrorBoundary` (clearing only the working draft while leaving saved History and Dictionary intact); unexpected reply-merge errors log to `console.error` and display an inline alert with **Reset**.

---

## Accessibility and browser support

- **Accessibility:** Keyboard-navigable tabs, inputs, and buttons; visible `:focus-visible` outlines; native `<dialog>` modals with focus restoration; semantic headings and `aria-live="polite"` status announcements (Copy, Renamed, Merge progress, Cursor toggle); text labels and SVG icons paired with all **Confirmed** / **Unclear** / **Missing** status colours; full motion suppression and cursor hiding under `@media (prefers-reduced-motion: reduce)`. *(Screen-reader contrast and live Chrome focus behavior are tested in `jsdom` and remain to be verified manually in a live desktop browser.)*
- **Browser support:** Targets modern evergreen Chromium, Firefox, and Safari browsers on desktop and mobile widths (`320px` and above). Works offline or in storage-restricted tabs via memory fallback; PDF export uses the browser's built-in `window.print()` Print / Save as PDF dialog.

---

## Known limitations and Roadmap

### Known limitations

- **English-focused rule engine:** Built-in extractors, vague terms, and reply matchers target English requests and common payment/schedule terms; requests primarily in other scripts trigger a non-English advisory banner and extract minimal structure.
- **Deterministic rule matching:** Novel phrasing outside built-in patterns or user-defined dictionary keywords stays **Missing** (`To be confirmed`) or lands in **Unmatched segments** for manual assignment rather than guessing.
- **Single-device browser storage:** Because there is no backend, history entries and dictionary customizations stay on the current browser and device (dictionary JSON export/import transfers custom rules between devices).
- **Live Chrome DevTools verification:** Interactive browser checks in Chrome could not execute in the automated test environment (`DevToolsActivePort` unavailable); manual visual/print check before final demo is recommended.

### Roadmap

- Hindi and Hinglish phrase dictionaries and date patterns for Indian freelance workflows.
- Starter rule templates by project type (Web development, UI/UX design, Copywriting, Video editing).
- Side-by-side brief version comparison across merged client replies.
- Optional, explicitly consent-gated AI extraction adapter kept cleanly isolated from the pure deterministic core.

---

## Team

**Team Khotey Sikkey** — Swami Rama Himalayan University (SRHU)

- **Kapish Rawat** (Team Leader) — Frontend, analysis logic, backend-side logic
- **Sahil Bisht** — Research, design, and documentation

---

## Placeholders to fill in before submission

- `[ADD LIVE LINK]` — Replace with your deployed Vercel URL.
- `[ADD GITHUB LINK]` — Replace with your public GitHub repository URL.
