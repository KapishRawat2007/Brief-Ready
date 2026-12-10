# AGENT.md: Instructions for the AI coding agent

You are working on **BriefReady**. Read `PRD.md` and `README.md` fully before writing code. This file is the rulebook; if anything conflicts, `PRD.md` decides what to build and this file decides how.

Last updated: **10 December 2026** (synced with repository state on branch `feature`, commit `1b01368`).

## 1. The one rule that matters

**Never present an assumption as a fact.** Anything the client did not explicitly state must be shown as **To be confirmed**. Every Confirmed and Unclear item must carry an exact quote from the request. When unsure, do not mark Confirmed.

The only derived content allowed is a **Calculated** calendar date (see section 6). It must always sit beside the client's quote and carry its basis.

## 2. Tech stack (strict)

- React + Vite, **JavaScript (JSX)**, plain CSS in `src/styles.css` (CSS variables, keyframes, `backdrop-filter`).
- Rule-based analysis engine in plain JS modules under `src/engine/`.
- Dates: plain JavaScript `Date` / `Intl.DateTimeFormat` only.
- Icons: hand-written inline SVG components in `src/components/icons.jsx`.
- Fonts: system font stack only.
- Vitest (`vitest run`) for engine tests (dev only).
- Linter: **`oxlint` (`"lint": "oxlint"` in `package.json`)** — comes from the Vite 8.4 template (`eslint` is not installed; see **Needs decision** below).
- Hosting target: Vercel static (Vite preset).

**Do not add**: TypeScript, Tailwind, Framer Motion / GSAP / any animation library, Lottie, confetti packages, particle or 3D libraries (tsparticles, three.js, vanta), canvas or WebGL effects, icon packages, date libraries (moment, dayjs, date-fns, chrono-node), UI libraries, state libraries, routers, PDF/markdown libraries, LLM SDKs, backend, database, analytics, external fonts or CDNs. If you believe a new package is truly necessary, stop and ask, explaining why.

> **Needs decision (template packages):** `package.json` and `package-lock.json` currently contain `@types/react` (`19.3.3`), `@types/react-dom` (`19.3.0`), and `oxlint` (`1.97.0`) from the Vite template rather than `eslint`. Decide whether to keep `oxlint` and template types or replace them with `eslint` and drop `@types/*`.

## 3. Out of scope: do NOT build

- History of processed requests, learning dictionary, user corrections saved anywhere.
- Reply merging (client answers updating statuses).
- Separate Email / WhatsApp formats; PDF or Markdown/TXT download.
- **No browser storage at all**: no `localStorage`, `sessionStorage`, `IndexedDB`, cookies. This includes the theme preference. State lives in React state only.
- No network calls (`fetch`, XHR, WebSocket). No sign-up. No integrations.

Do not add placeholder buttons, disabled tabs or "coming soon" UI for these.

## 4. Project structure

```
Brief Ready/
  .gitignore
  .oxlintrc.json
  index.html                 # tiny inline script sets initial data-theme before first paint
  package.json
  package-lock.json
  vite.config.js
  README.md
  PRD.md
  AGENT.md
  requirements.txt
  public/
    favicon.svg
  src/
    main.jsx
    App.jsx                  # owns state: text, referenceDate, analysis, edits, highlightedId, view, scanKey, isLeavingInput, error, pendingOverwrite
    styles.css               # tokens, themes, layout, animations
    components/
      AppShell.jsx           # header, main, footer layout + ResizeObserver --header-h sync + scroll state
      AnimatedCounter.jsx    # count-up with requestAnimationFrame
      BackgroundFX.jsx       # decorative blurred blobs + grain overlay (aria-hidden)
      CopyButton.jsx         # clipboard + fallback + animated check + aria-live "Copied"
      DateChip.jsx           # "Calculated" chip with display date, basis, assumption, and past-date warning
      EditableSection.jsx    # title, auto-sizing bounded textarea, CopyButton, scroll reveal
      ItemCard.jsx           # one item: StatusBadge button, label, quote, DateChip, question
      NoAssumptionsNotice.jsx
      OriginalPane.jsx       # read-only text with <mark> highlight + scan beam overlay
      ReferenceDate.jsx      # "Request received on" date input
      RequestInput.jsx       # textarea, counter, Analyse, Clear, sample picker, ReferenceDate
      ReviewPane.jsx         # StatusRing, animated summary counters, edge-case banners, grouped items
      StatusBadge.jsx        # colour + text + aria-hidden icon
      StatusRing.jsx         # SVG donut of Confirmed / Unclear / Missing
      ThemeToggle.jsx        # sun/moon button
      icons.jsx              # inline SVG icons
    hooks/
      ripple.js              # triggerButtonRipple helper
      useReveal.js           # IntersectionObserver scroll reveal (once)
      useSpotlight.js        # useSpotlight (--mx/--my via rAF) and useTilt (--tilt-rx/--tilt-ry)
      useTheme.js            # system theme + session toggle + View Transitions circular reveal
    engine/
      analyze.js             # analyzeRequest(text, { referenceDate }) -> { items, brief, checklist, questions, meta }
      builders.js            # buildBrief, buildChecklist, buildQuestions (plain text)
      dateResolver.js        # resolveDate(quote, referenceDate) -> resolved | { invalid: true } | null
      expectedDecisions.js   # missing-decision rules with triggers and priority (21 rules)
      extractors.js          # pattern extractors returning Confirmed items
      utils.js               # constants, regex runner, dedupe, overlap handling, sorting, computeStatusRingSegments
      vagueTerms.js          # dictionary + question templates (data, easy to extend)
    data/
      samples.js             # 4 sample requests (vague-web, medium-web, detailed-web, non-web-design)
    tests/
      engine.test.js         # Vitest suite (14 tests)
```

## 5. Engine rules

- `analyzeRequest(text, { referenceDate })` is a **pure function**: no side effects, no clock access, deterministic, synchronous. `referenceDate` is a `{ year, month, day }` object (or `YYYY-MM-DD` string) supplied by the UI from the "Request received on" input (`getTodayLocalISO()` in `src/App.jsx`).
- Item shape and invariants are defined in `PRD.md` FR-2. Offsets index the **original, unmodified** text. Never trim or normalise in a way that shifts offsets.
- Confirmed items come only from explicit regex patterns in `src/engine/extractors.js`. Each extractor maps to `{ kind, status: 'confirmed', label, quote, start, end, priority, question: null, resolved: null }`.
- Vague terms (`src/engine/vagueTerms.js`): match whole words, case-insensitive, quote with the client's original casing. **Never delete or rewrite** them in the text or the brief.
  - **Needs decision:** `modern` currently uses `kind: 'other'` (`priority: 3`) rather than `kind: 'design'` so `"Build a modern website quickly"` still triggers `Missing: Branding assets / design references` per `PRD.md` Section 9 AC 1.
- Dedupe overlapping matches: prefer the longer, more specific match; an Unclear item and a Confirmed item must not share the same range.
- Missing items follow the table in `PRD.md` FR-6, adding a decision **only** when its trigger applies and the request does not already settle it. Do not add a Missing item when an Unclear item already covers that kind.
- **Questions have no cap.** Build one question per Unclear item, one per Missing item, and one per calculated date that has `assumption: true` or `inPast: true`. Never slice, truncate or limit the list. Sort by priority then position. Do not add unrelated filler questions.
- Questions are short, one sentence, quote the client's term where relevant, and never contain an assumed answer.
- Brief and checklist builders read **Confirmed items only** (plus verbatim Unclear quotes under "Needs clarification"). Missing and empty fields print `To be confirmed`.
- Keep patterns in readable data structures with a comment for each. Prefer many small simple patterns over one giant regex.
- **10,000-character limit** (`MAX_REQUEST_LENGTH = 10000`, `WARNING_REQUEST_LENGTH = 9000` in `src/engine/utils.js`). Guard against pathological input. Avoid regexes with nested quantifiers. Analysis of 10,000 characters must finish in under 300 ms.

## 6. Date resolver rules (`dateResolver.js`)

Follow the table in `PRD.md` FR-4. Key points:

- Output `display` as `Friday, 11 December 2026`. Ranges: `Monday, 14 December 2026 to Sunday, 20 December 2026`.
- Do all arithmetic on integer year/month/day or UTC-constructed dates. Format with `Intl.DateTimeFormat('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'UTC' })` on a UTC date. Never let the local time zone shift the day.
- Bare weekday or "this <weekday>": nearest such weekday **strictly after** the reference date. "next <weekday>": that weekday in the following Monday-to-Sunday week. Both set `assumption: true`.
- Missing year: earlier months advance to `ref.year + 1`; **Needs decision:** same-month earlier dates without a year (e.g. `"5 December"` on `2026-12-10`) currently keep `ref.year` (`inPast: true`) to satisfy Section 10 test 10 rather than advancing to next year.
- Numeric dates are day-first (Indian convention); `assumption: true` when both numbers are 12 or below.
- "next week" / "this week": a Monday-to-Sunday range, `assumption: true`.
- "in/within N days/weeks/months": exact calculation, `assumption: false` (months clamp to month end).
- Validate calendar dates (no 31 February). Invalid returns `{ invalid: true }` and `analyze.js` converts it to an Unclear item with a question.
- A resolved date before the reference date sets `inPast: true`.
- Vague words (`ASAP`, `soon`, `urgent`, `quickly`, `quick`, `fast`, `end of the week`) are **never** resolved.
- `basis` text: `Calculated from <weekday, day month year> (request received date)`.
- Never write a calculated date into the original text pane or replace the client's quote.

## 7. UI rules

- Two views on one page: `input` and `result`. No routing.
- Status colours: Confirmed green, Unclear amber, Missing red. **Always** accompany with a text label (`Confirmed`, `Unclear`, `Missing`). Icons are `aria-hidden="true"`.
- The "no assumptions" notice is always visible and not dismissible.
- Date items show the client's quote first, then a `DateChip` reading `Calculated: Friday, 11 December 2026` with the basis in smaller text. If `assumption` is true, add `— Interpretation assumed`. If `inPast`, add `This date has already passed.`
- Original text is rendered as React text nodes split into segments. **Never** use `dangerouslySetInnerHTML`.
- Highlight toggles via the `StatusBadge` button (`aria-pressed`). One highlight at a time. Scroll `<mark>` into view *(note: `OriginalPane.jsx` currently passes `behavior: 'smooth'` without checking `prefers-reduced-motion`)*.
- Edits to brief / checklist / questions live in React state and survive until Reset. Re-analysing after edits (including changing the reference date) triggers an inline `role="alertdialog"` confirmation before overwriting.
- Questions text shows a total count (`Questions for the client (N total)`) and three group headings: `Scope and deadline`, `Content and delivery`, `Other details`, with continuous numbering across groups.
- Copy buttons are separate per section, plain text, with an `aria-live="polite"` `"Copied"` message.
- Responsive from 360 px; two columns on desktop (`>= 900px`), stacked on mobile.
- Tone of all copy: plain, short, honest. No marketing fluff, no emojis in UI text.

## 8. Visual design rules (colour, animation, dark mode)

Implement `PRD.md` FR-15, FR-16, FR-17, FR-18. Current implementation details:

**Tokens and themes**
- CSS variables on `:root`, `[data-theme="light"]`, and `[data-theme="dark"]` in `src/styles.css` include `--header-h`, `--gap`, `--vt-x`, `--vt-y`, `--vt-r`, `--bg-start`/`--bg-mid`/`--bg-end`, `--surface`, `--surface-scrolled`, `--surface-solid`, `--surface-muted`, `--border`, `--border-strong`, `--text`, `--text-muted`, `--primary`, `--primary-hover`, `--focus`, `--grad-start`/`--grad-mid`/`--grad-end`, `--accent-cyan`, `--accent-teal`, `--spotlight-color`, `--selection-bg`/`--selection-text`, `--scroll-track`/`--scroll-thumb`, `--blob-1`/`--blob-2`/`--blob-3`, status tokens (`--confirmed-*`, `--unclear-*`, `--missing-*` including `*-stroke` and `*-glow`), `--calc-*`, `--notice-*`, `--danger-*`, `--warn-text`, `--shadow`, `--header-shadow`, `--primary-glow`, `--radius-card`.
- Inline script in `index.html` sets `data-theme` from `window.matchMedia('(prefers-color-scheme: dark)')` before first paint without storage.
- `useTheme.js` + `ThemeToggle.jsx` flip theme for the session, set `aria-pressed` and `aria-label`, follow system changes until toggled, and use `document.startViewTransition` when available and motion is allowed.

**Effects and layout**
- Feature classes sit under `[data-fx="on"]` on `.app-shell` (`.fx-spotlight`, `.fx-grad-border`, `.fx-scan-beam`, `.fx-status-ring`, `.fx-reveal`, `.fx-ripple`, `.fx-tilt`, `.fx-sticky-header`, `.fx-sparkles`, `.fx-scrollbars`, `.fx-title-shimmer`, `.fx-grain`).
  - **Known bug:** `<BackgroundFX />` is a sibling of `.app-shell` in `src/App.jsx`, so `[data-fx='on'] .fx-grain.grain-overlay` does not match `.grain-overlay` and `[data-fx='on'] .fx-scrollbars` does not match `.app-shell` itself.
- `AppShell.jsx` is a flex column (`min-height: 100vh; min-height: 100dvh;`), keeps `<header>` and `<footer>` natural height with safe-area insets, uses `main { flex: 1 0 auto; }`, and syncs `--header-h` via `ResizeObserver` on mount/resize (never on scroll).
- Grids/flex containers holding cards use `align-items: start`; `.result-layout` uses `minmax(0, 1fr) minmax(0, 1fr)` at `min-width: 900px` with sticky `.original-pane` (`top: calc(var(--header-h) + var(--gap))`; `max-height: calc(100dvh - var(--header-h) - 2 * var(--gap))`).
- Request textarea uses `rows={8}`, `resize: vertical`, `max-height: 60dvh`; `EditableSection` textareas auto-size up to `min(24rem, 48dvh)` and scroll inside.
- Under `(hover: none), (max-width: 640px)`: spotlight, tilt, and scan beam are disabled; `.bg-blob-3` is hidden and blur shrinks.
- Under `@media (prefers-reduced-motion: reduce)`: CSS animations and transitions are disabled, counters show final values immediately, and JS pointer/reveal/ripple/view-transition effects skip motion.

## 9. Messages (use exactly)

- Empty input: `Paste a project request to begin.`
- Too long: `Request is too long (max 10,000 characters). Paste one request at a time.`
- Already detailed: `This request is already detailed. Only minor gaps remain.`
- Little detected: `We found very little structure in this text. Check that it is a project request.`
- Notice: `BriefReady never assumes. Anything the client did not state is marked To be confirmed.`
- Placeholder: `To be confirmed`
- Date confirmation question: `You said "<quote>". We read this as <display>. Is that correct?`
- Past date: `This date has already passed.`

## 10. Testing (Vitest, `src/tests/engine.test.js`)

Reference date: **2026-12-10 (Thursday)**. Covered in `src/tests/engine.test.js` (14 tests total):
1. Invariant: for every Confirmed/Unclear item, `quote === text.slice(start, end)`.
2. Missing items have null quote and offsets.
3. `"Build a modern website quickly"` produces the acceptance-criteria output in `PRD.md` section 9.
4. Checklist contains no Unclear or Missing content.
5. Vague terms remain in the original and appear verbatim in `"Needs clarification"`.
6. Detailed sample (`detailed-web`) produces zero priority 1/2 Missing items and sets `alreadyDetailed: true`.
7. Length boundaries: empty, whitespace-only, 10,000 accepted, 10,001 rejected.
8. Determinism: two runs with the same text and reference date are deeply equal.
9. Source scan: no `localStorage`, `sessionStorage`, `indexedDB`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `document.cookie`, or `dangerouslySetInnerHTML` in `src/` (excluding `engine.test.js`) or `index.html`.
10. Date cases (`2026-12-10`): `"by Friday"`, `"15 December"`, `"in 2 weeks"`, `"within 3 days"`, `"tomorrow"`, `"end of the month"`, `"next week"`, `"31 February"` (Unclear), `"ASAP"` (Unclear, no date), `"5 December"` (`inPast: true`), and confirmation question check.
11. Uncapped questions: count equals Unclear + Missing + date confirmations (`> 10`).
12. Time-zone invariance across `Asia/Kolkata`, `UTC`, and `America/Los_Angeles` via Node subprocesses.
13. Status ring helper (`computeStatusRingSegments`): sums to full circumference when total `> 0`, handles total `0` without dividing by zero, and orders `confirmed`, `unclear`, `missing`.
14. Extra coverage test: `medium-web` & `non-web-design` samples, unstructured text (`littleDetected`), and 10,000-char analysis under 300 ms.

## 11. Workflow

1. Read `PRD.md`, `README.md`, and this file.
2. Verify changes after each step with `npm run lint`, `npm run test`, and `npm run build`.
3. Verify the UI in a real browser in both light and dark modes across all 4 samples, highlighting, editing, copy, reset, reference date, keyboard-only, reduced motion, and all 7 viewports in `PRD.md` FR-18.
4. Keep commits small with clear messages (`feat:`, `fix:`, `style:`, `test:`, `docs:`).

## 12. Current state and next tasks

- **Finished:** Core engine (`src/engine/*`), 14 Vitest tests, React UI components (`src/components/*`), effects hooks (`src/hooks/*`), light/dark theme tokens and layout CSS (`src/styles.css`), production build (`vite build`), and privacy source scan (`0` forbidden APIs).
- **Remaining:** Fix the 3 code/CSS issues noted in `PRD.md` Section 15, resolve **Needs decision** items, complete live Chrome verification across both themes and all 7 viewports, and deploy to Vercel.

**Suggested next 5 tasks (in priority order):**
1. **Enable Chrome remote debugging and run full browser QA:** verify both themes, contrast, keyboard-only use, reduced motion, all 13 effects, and layout stability at `360x640`, `390x844`, `768x1024`, `1366x768`, `1920x1080`, `2560x1080`, and `800x400`.
2. **Fix the `[data-fx="on"]` scope bug in `App.jsx` / `AppShell.jsx` / `styles.css`:** place `data-fx="on"` on `<html>` (or include `BackgroundFX` under `[data-fx="on"]`) so `.fx-grain.grain-overlay` renders and `.app-shell.fx-scrollbars` matches.
3. **Fix reduced-motion `scrollIntoView` in `src/components/OriginalPane.jsx`:** pass `behavior: prefersReducedMotion() ? 'auto' : 'smooth'` when scrolling `<mark>` into view.
4. **Resolve open "Needs decision" items in `PRD.md` Section 14:** confirm `oxlint` + `@types/*` vs `eslint`, `"5 December"` same-month past-date rule, `"modern"` kind (`other` vs `design`), `StatusRing` animation style, and sticky header behaviour at `800x400`.
5. **Deploy to Vercel and update `README.md`:** deploy from GitHub (`https://github.com/KapishRawat2007/Brief-Ready.git`), verify the live site against `PRD.md` Section 9 AC 11, and replace the Vercel URL placeholder in `README.md`.

## 13. When in doubt

Choose the more conservative behaviour: leave a point as To be confirmed rather than guess. Ask before adding dependencies or features.
