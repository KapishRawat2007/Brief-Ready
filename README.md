# BriefReady

**Paste a vague client request. Get a clear, honest brief.**

BriefReady is a single-page web app for freelancers and small teams. Paste a project request (from WhatsApp, email, or a freelance platform) and BriefReady extracts what is **Confirmed**, flags vague phrases as **Unclear** with exact quotes, lists **Missing** project decisions, builds an editable brief, deliverables checklist, and client questions, and supports exporting, local history/personal dictionary management, and client reply merging—without any backend, database, or AI model.

> **Core principle:** BriefReady never presents an assumption as a fact. Anything the client did not state is shown as **To be confirmed**. Calendar dates worked out from phrases like `"by Friday"` are clearly labelled **Calculated** next to the client's quote. The personal dictionary is a transparent list of terms and custom questions controlled directly by you.

Built by **Team Khotey Sikkey** (Kapish Rawat, Sahil Bisht), Swami Rama Himalayan University (SRHU).

---

## Project status (Round 3)

Verified on **17 December 2026** (branch `feature`):

- **Automated tests (`npm test` / `vitest run`):** **6 test files, 46 passed, 0 failed** (`storage.test.js`, `exporters.test.js`, `historyAndDictionary.test.js`, `replyMerge.test.js`, `engine.test.js`, `reliability.test.jsx`).
- **Lint (`npm run lint` / `oxlint`):** **0 warnings, 0 errors** across 63 files.
- **Production build (`npm run build` / `vite build`):** **succeeded cleanly** (`dist/`).
- **Source & privacy scan (`engine.test.js` test 9):** `localStorage` is accessed only in `src/storage/storage.js`; zero `sessionStorage`, `indexedDB`, `document.cookie`, `fetch(`, `XMLHttpRequest`, or `dangerouslySetInnerHTML` across `src/`; `src/engine/` is pure JavaScript.
- **Manual browser verification (`RL-AC4`, `RL-AC5`, print-to-PDF, reduced motion, blocked-storage UI):** **Unverified** — Chrome remote debugging (`DevToolsActivePort`) was unavailable on the host during browser QA. See [`docs/TESTING.md`](docs/TESTING.md) for the exact manual checklist.

---

## What BriefReady does

| Status | Meaning |
|---|---|
| **Confirmed** (green) | Explicitly stated in the request or merged client reply, shown with exact quoted text. |
| **Unclear** (amber) | Vague wording (`"modern"`, `"simple"`, `"ASAP"`, or user-defined vague terms). Flagged verbatim and turned into a clarifying question. |
| **Missing** (red) | Expected project decision for the detected project type not yet answered (`To be confirmed`). |

Implemented features:

- **Honest rule-based extraction & UTC date resolver (`src/engine/`):** Up to 10,000 characters, exact UTF-16 quote preservation, UTC calendar date resolution (`src/engine/dateResolver.js`), uncapped grouped client questions, and non-Latin script detection (`BriefReady works best with English requests...`).
- **Platform-ready export (`EX-1` to `EX-10`):** Plain text, Email (with generated subject & continuous numbering), and WhatsApp (bold headings, table/hash cleanup, 3,500-char auto-split with per-part copy buttons), live preview, selectable sections, `.md` and `.txt` downloads, clipboard fallback, and print/save-as-PDF (`@media print`).
- **Local history & personal dictionary (`HD-1` to `HD-16`):** Auto-saves up to 50 deduplicated entries, open/rename/duplicate/delete/clear-all, draft restore on refresh, user-controlled vague/not-vague terms (with inline **Mark vague** selection in the original request), custom questions with trigger keywords, and validated JSON import/export via a single versioned storage wrapper (`src/storage/storage.js`) with in-memory fallback.
- **Client reply merging (`RM-1` to `RM-13`):** Paste a client reply, segment & match answers against open questions, review a preview (`n of m questions answered`), resolve conflicts (`Keep earlier` vs `Use client reply`), tick topic-only possible matches, assign/ignore unmatched segments, replay merges cleanly across re-analyses, and persist merged replies in history.
- **Reliability & accessibility (`RL-1` to `RL-11`):** First-load 3-step onboarding (`Paste`, `Review`, `Copy` + **Try a sample**), empty states on every panel, `useBusy` double-click guard, top-level `ErrorBoundary` with draft-only Reset, native modal `<dialog>`s, light/dark mode (session-only toggle), reduced-motion support, and small-screen layout rules down to `320px`.

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React `^19.3.1` + Vite `^8.4.0` (JavaScript / JSX) |
| Styling | Plain CSS (`src/styles.css` + `@media print`), CSS custom properties (`[data-theme="light" | "dark"]`) |
| Icons | Hand-written inline SVG components (`src/components/icons.jsx`) |
| Engine & storage | Pure JS modules (`src/engine/`), single wrapped `localStorage` adapter (`src/storage/storage.js`) |
| Linting | `oxlint` (`npm run lint`) |
| Testing (dev only) | `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom` |
| Backend / AI / Network | None |

---

## Getting started

`package.json` does not set `engines`; intended baseline is Node 20 LTS or newer.

```bash
git clone https://github.com/KapishRawat2007/Brief-Ready.git
cd Brief-Ready
npm install

npm run dev        # Start local dev server (http://localhost:5173)
npm test           # Run Vitest suite (vitest run)
npm run lint       # Run oxlint
npm run build      # Build production bundle into dist/
npm run preview    # Preview dist/
```

---

## Project structure

```
Brief Ready/
├─ AGENT.md
├─ PRD.md
├─ README.md
├─ requirements.txt
├─ docs/
│  └─ TESTING.md
├─ index.html
├─ package.json
├─ package-lock.json
├─ vite.config.js
├─ public/
│  └─ favicon.svg
└─ src/
   ├─ main.jsx
   ├─ App.jsx
   ├─ styles.css
   ├─ storage/
   │  └─ storage.js
   ├─ utils/
   │  └─ browserActions.js
   ├─ data/
   │  └─ samples.js
   ├─ hooks/
   │  ├─ ripple.js
   │  ├─ useBusy.js
   │  ├─ useDictionary.js
   │  ├─ useDraft.js
   │  ├─ useHistory.js
   │  ├─ useReveal.js
   │  ├─ useSpotlight.js
   │  └─ useTheme.js
   ├─ engine/
   │  ├─ analyze.js
   │  ├─ builders.js
   │  ├─ dateResolver.js
   │  ├─ dictionary.js
   │  ├─ expectedDecisions.js
   │  ├─ exporters.js
   │  ├─ extractors.js
   │  ├─ history.js
   │  ├─ replyMerge.js
   │  ├─ replyTopics.js
   │  ├─ utils.js
   │  └─ vagueTerms.js
   ├─ components/
   │  ├─ AnimatedCounter.jsx
   │  ├─ AppShell.jsx
   │  ├─ BackgroundFX.jsx
   │  ├─ ConfirmDialog.jsx
   │  ├─ CopyButton.jsx
   │  ├─ DateChip.jsx
   │  ├─ DictionaryList.jsx
   │  ├─ DictionaryPanel.jsx
   │  ├─ EditableSection.jsx
   │  ├─ EmptyState.jsx
   │  ├─ ErrorBoundary.jsx
   │  ├─ ExportPanel.jsx
   │  ├─ ExportPreview.jsx
   │  ├─ HistoryEntryRow.jsx
   │  ├─ HistoryPanel.jsx
   │  ├─ icons.jsx
   │  ├─ ItemCard.jsx
   │  ├─ MarkVagueButton.jsx
   │  ├─ MergePreview.jsx
   │  ├─ NoAssumptionsNotice.jsx
   │  ├─ OriginalPane.jsx
   │  ├─ PrintView.jsx
   │  ├─ ReferenceDate.jsx
   │  ├─ ReplyPanel.jsx
   │  ├─ RequestInput.jsx
   │  ├─ ReviewPane.jsx
   │  ├─ RootApp.jsx
   │  ├─ StatusBadge.jsx
   │  ├─ StatusRing.jsx
   │  ├─ StorageNotice.jsx
   │  └─ ThemeToggle.jsx
   └─ tests/
      ├─ engine.test.js
      ├─ exporters.test.js
      ├─ historyAndDictionary.test.js
      ├─ reliability.test.jsx
      ├─ replyMerge.test.js
      └─ storage.test.js
```

## Deploy to Vercel

- **GitHub repo:** `https://github.com/KapishRawat2007/Brief-Ready.git`
- Build command: `npm run build`, output directory: `dist`, framework preset: **Vite** (no environment variables required).
