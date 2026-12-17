# BriefReady Round 3 — Testing & Verification Record

Last verified: **17 December 2026** (after Step 4 commit `86ad874`, re-run on Step 5 completion).

---

## 1. Round 2 Baseline (Step 0)

Inspected at commit `0741e8f` before Round 3 changes:

| Check | Result | Notes |
|---|---|---|
| `npm install` | Exited `0` | Up to date, 0 vulnerabilities |
| `npm test` (`vitest run`) | **14 passed, 0 failed** | `src/tests/engine.test.js` |
| `npm run lint` (`oxlint`) | **0 warnings, 0 errors** | 32 files checked |
| `npm run build` (`vite build`) | **Succeeded** | `dist/index.html`, CSS, and JS bundles emitted |

Baseline observations noted prior to Round 3:
- Template includes `oxlint` and `@types/react` / `@types/react-dom` devDependencies alongside `vite`, `@vitejs/plugin-react`, and `vitest`.
- Same-month past-date parsing (e.g. `"5 December"` on `2026-12-10`), `"modern"` `kind: 'other'`, and resolved deadlines appearing in deliverables checklist matched the Round 2 codebase.
- Fixed in Round 3 Step 2 (`5bb0ee4`): `OriginalPane` highlight `scrollIntoView` now honours `prefers-reduced-motion: reduce`.

---

## 2. Automated Test Suite (`npm test`)

Command: `npm test` (`vitest run`) — **6 test files passed, 46 tests passed, 0 failed**.

### `src/tests/storage.test.js` (4 tests)
1. Unavailable / missing `localStorage` backend sets status `'unavailable'`, falls back cleanly to in-memory Map without throwing, and supports read/write/remove.
2. Quota error (`QuotaExceededError`) during `write` sets status `'full'`, retains in-memory data, and never throws.
3. Corrupted JSON, invalid envelope shape, or newer `schemaVersion` sets status `'corrupted'` and returns `null`.
4. Valid versioned envelope round-trip (`briefready:v1:history`, `briefready:v1:draft`, `briefready:v1:dictionary`) preserves data without errors.

### `src/tests/exporters.test.js` (5 tests)
1. `EX-AC1` & `EX-AC2`: Exports all format (`plain`, `email`, `whatsapp`) × section combinations (`brief`, `checklist`, `questions`, `original`) and preserves `To be confirmed` placeholder whenever unstated fields exist.
2. `EX-AC3` & `EX-AC4`: Email export produces deliverable-based or fallback `"Project brief and questions"` subject, plain-text headings, and continuous numbering across grouped questions (`Scope and deadline`, `Content and delivery`, `Other details`).
3. `EX-AC5` & `EX-AC6`: WhatsApp formatting uses `*bold*` headings, strips markdown tables and `#` headings, collapses repeated blank lines, and splits at 3,500 characters with `(Part i/n)` / `(continued)` suffixes staying inside the 3,500-character limit while preserving content order.
4. Handles single tokens exceeding 3,500 characters cleanly without dropping content or hanging.
5. `EX-AC7` & `EX-AC8`: `toMarkdown` and `toPlainText` output expected document headers/sections; `safeFileName` sanitizes spaces, symbols, non-English scripts, and empty titles into safe dated filenames.

### `src/tests/historyAndDictionary.test.js` (7 tests)
1. `HD-AC1`: Auto-saves analysed requests; re-analysing text differing only by extra whitespace updates the existing entry instead of duplicating.
2. `HD-AC2`: Stores up to 50 history entries; adding the 51st drops the oldest entry. Covers rename (valid, empty rejected, >80 chars rejected), duplicate (exempt from dedupe), delete, and clear all.
3. `HD-AC3`: Draft save, restore, and ignoring corrupted draft payloads cleanly.
4. `HD-AC4`: Extra vague terms flag quotes verbatim (`quote === text.slice(start, end)`); not-vague terms suppress built-in flags; moving a term between lists keeps mutual exclusion.
5. `HD-AC5`: Custom questions trigger only when their trigger keywords match, escape special regex symbols (`.`, `+`, `*`, `?`, `(`, `)`), support non-Latin terms via Unicode boundaries (`(?<![\p{L}\p{N}])`), and enforce dictionary list/length limits.
6. `HD-AC6` & `HD-AC7`: Dictionary JSON export and import round-trip cleanly; import validates and rejects invalid JSON, wrong version, oversize (>200 KB), `__proto__` keys, and malformed items while summarizing added/skipped/rejected counts.
7. Built-in and user dictionary isolation ensures dictionary deletions never alter built-in rules.

### `src/tests/replyMerge.test.js` (9 tests)
1. `RM-AC1` & `RM-AC8`: Merges `"We need it by 20 December, five pages, we will send the content"`, confirming all 3 Missing items with exact reply quotes (`start`/`end` match reply text) and Calculated date `Sunday, 20 December 2026`, plus `(Client reply)` attribution in Brief & Checklist.
2. `RM-AC2` & `RM-5`: Vague reply `"Soon, something simple"` confirms zero points and leaves existing Confirmed items untouched.
3. `RM-AC3`: Contradiction on single-value kind (`deadline`) retains earlier Confirmed item unchanged with conflict metadata until resolved via `keep_earlier` or `use_reply` (recording `supersededEvidence`).
4. `RM-AC4`: Merging the same reply twice (even with whitespace changes) is idempotent (`alreadyMerged: true`, deep-equal output); sequential replies accumulate on the brief.
5. `RM-AC5`: `previewMerge` and `applyMerge` never mutate input analysis objects.
6. `RM-6` & `RM-AC6`: Topic-only possible matches remain Missing unless explicitly ticked; manual assignment of a vague unmatched segment (`"Keep it standard"`) resolves to `Unclear` rather than `Confirmed`.
7. `RM-AC7`: `replayReplies` re-applies stored replies after dictionary/request re-analysis and reports `notApplied` warnings when a custom question target disappears.
8. `RM-5` & `RM-8`: Vague follow-up attaches reply evidence to existing Unclear item without changing status; vague answer never overwrites Confirmed item; explicit `ignore` leaves unmatched segments unconfirmed.
9. `RM-AC9`: Safely handles empty, whitespace-only, one-word, 10,000-character, and 10,001-character replies.

### `src/tests/engine.test.js` (15 tests)
1. Verbatim `quote === text.slice(start, end)` invariant across samples, XSS-like tags, and mixed scripts (`2026-12-10` reference date).
2. `Missing` items always have `quote: null, start: null, end: null`.
3. Detailed and vague acceptance cases (`"Build a modern website quickly"`).
4. Checklist never leaks `Unclear` or `Missing` items.
5. Preserves original casing of vague words under Needs clarification.
6. High-detail request triggers `alreadyDetailed`.
7. Handles empty, whitespace-only, 10,000, and 10,001-character inputs safely.
8. Deterministic repeated execution on identical text + `referenceDate`.
9. Source scan: `localStorage` appears ONLY in `src/storage/storage.js`; zero `sessionStorage`, `indexedDB`, `document.cookie`, `fetch(`, `XMLHttpRequest`, or `dangerouslySetInnerHTML` anywhere in `src/`; `src/engine/` never imports React or touches `window`/`document`/`localStorage`.
10. All Round 2 date resolver cases against `2026-12-10`.
11. Uncapped client question generation (`> 10` items).
12. Cross-timezone UTC consistency (`Asia/Kolkata`, `UTC`, `America/Los_Angeles`).
13. Medium/non-web samples, unstructured text banner, `<300ms` runtime on 10,000 chars, and `computeStatusRingSegments`.
14. `RL-2` input edge cases: empty, whitespace, one word, symbols only, 10,000 / 10,001 chars, Hindi, Chinese, Arabic, emoji; confirms `nonEnglishNotice` and verifies no split UTF-16 surrogate pairs.

### `src/tests/reliability.test.jsx` (6 tests, `jsdom` environment)
1. `RL-9`: First-load empty state renders 3 onboarding steps (`Paste`, `Review`, `Copy`) and populates a sample on **Try a sample**.
2. `RL-AC1`: Empty click -> `MESSAGES.empty`; 10,001 chars -> `MESSAGES.tooLong`; symbols-only -> `MESSAGES.littleDetected`; Hindi -> `MESSAGES.nonEnglish` + `MESSAGES.littleDetected`.
3. `RL-AC2`: Double-clicking **Analyse** creates exactly one analysis and one history entry (`useBusy` ref lock).
4. `RL-AC3` & `RL-4`: `ErrorBoundary` renders `"Something went wrong. Use Reset to start again."` with no stack trace; **Reset** clears only the stored draft while preserving History & Dictionary.
5. `RL-7` & `RL-1`: `<dialog>` modals open cleanly, show panel empty state, and close on `cancel` (`Escape`).
6. `RL-2`: `clampCodePointRange` prevents splitting emoji UTF-16 surrogate pairs.

---

## 3. Lint & Production Build Verification

| Check | Result | Details |
|---|---|---|
| `npm run lint` (`oxlint`) | **0 warnings, 0 errors** | Across 63 files |
| `npm run build` (`vite build`) | **Succeeded** | Production bundle built cleanly into `dist/` |

---

## 4. Manual Browser Verification Status

Manual interactive verification in Chrome (`http://localhost:5173/`) was attempted via the integrated browser subagent and returned **BLOCKED**:
> `Could not find DevToolsActivePort for chrome at C:\Users\kapis\AppData\Local\Google\Chrome\User Data\DevToolsActivePort (ENOENT)`

Because Chrome remote debugging (`chrome://inspect/#remote-debugging`) was not active on the host, the following live browser checks remain **Unverified** and must be run manually in a browser before release:

| Manual Check | Status | What to verify manually |
|---|---|---|
| `RL-AC4` (320 px + keyboard-only + themes) | **Unverified** | Tab order, visible `:focus-visible` outlines, full-screen `<dialog>` sizing and Escape focus return, zero horizontal scrollbar at `320px` in light & dark mode |
| `RL-11` (`prefers-reduced-motion`) | **Unverified** | Verify all Round 3 modals and transitions honour reduced motion in Chrome DevTools Rendering panel |
| `HD-3` (Browser storage blocked) | **Unverified** | Disable site data / storage in browser settings and verify non-blocking `"Saving is unavailable in this browser..."` banner + in-session operation |
| `EX-10` (Print / PDF stylesheet) | **Unverified** | Trigger **Print or save as PDF** (`window.print()`) and verify `.print-only-view` formatting in print preview |
| `RL-AC5` (First-time user check) | **Unverified** | Planned usability check with a first-time user pasting, reviewing, and copying questions without assistance |

---

## 5. Known Failures & Deviations

- **Browser QA blocked:** Live Chrome checks did not execute due to missing `DevToolsActivePort` (listed transparently as Unverified above).
- **DevDependencies added for Step 4 component tests:** `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom` were added as `devDependencies` (zero runtime dependencies added; React + ReactDOM only at runtime) as permitted by `AGENT.md` section 1 for `ErrorBoundary`, double-click `useBusy`, and `<dialog>` component tests.
- **Linter deviation from baseline:** Template uses `oxlint` (`npm run lint`) instead of `eslint`; unused template `@types/react` and `@types/react-dom` remain in `package.json`.
- **jsdom `<dialog>` test scope note:** In `src/tests/reliability.test.jsx`, `HTMLDialogElement.prototype.showModal`/`close` are polyfilled for `jsdom` (which does not implement top-layer modal Escape natively), and Escape handling is tested by dispatching `cancel`; native browser `Escape` closing and focus return should be confirmed manually once Chrome DevTools is attached.
