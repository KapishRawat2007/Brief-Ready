# BriefReady: Product Requirements Document (v1.2)

Team Khotey Sikkey, SRHU.  
Document version: **1.2 (audited)**  
Last updated: **10 December 2026**

## Changelog

- **v1.0:** Initial v1 scope (5,000-character limit, capped 10 questions, rule-based Confirmed/Unclear/Missing extraction, editable brief/checklist/questions, copy buttons, quote highlighting, 4 samples).
- **v1.1:** Raised limit to 10,000 characters, removed question cap, added `dateResolver.js` with "Request received on" reference date, visual redesign, and session-only light/dark mode.
- **v1.2:** Added 13 visual effects (`FR-16`) and layout stability rules (`FR-18`) to prevent vertical stretching.
- **Current state (audited 10 December 2026):** Code for v1.0–v1.2 is implemented on branch `feature` (`1b01368`). Engine logic, lint (`oxlint`), Vitest (`14/14` passing), production build, and forbidden-API scan (`0` hits) are verified. Live browser checks across themes, effects, and the 7 viewports are **Unverified** because Chrome remote debugging (`DevToolsActivePort`) was unavailable during the audit.

---

## 1. Problem

Freelancers and small teams receive project requests through chat or email. These messages often leave out pages, features, content, deadline or definition of done. When the builder guesses, client and builder end up expecting different results. Example: "Build a modern website quickly" does not say how many pages, what the site must do, who supplies content, or what "quickly" means.

## 2. Product

BriefReady is a website where a user pastes one project request and receives a draft brief. It separates confirmed requirements from unclear wording and missing decisions, quotes the original request, and produces a deliverables checklist and questions for the client. The user can edit and copy the result. No integrations.

**Core principle:** never present an assumption as a fact. Anything not stated by the client is shown as **To be confirmed**. Anything the tool works out itself (such as a calendar date from "by Friday") is labelled **Calculated** and always appears beside the client's own quote.

## 3. Users

| User | Need |
|---|---|
| Freelancers (developers, designers, writers, editors) | Know exactly what was agreed before starting; avoid rework and disputes |
| Small teams / studios | Consistent intake of requests from several clients |
| Students and early-career freelancers | Spot gaps they may not know to ask about |
| Clients (indirect) | Receive a clear list of questions |

## 4. Goals and non-goals

**Goals (v1)**
- Turn one pasted request into a labelled review, brief, checklist and questions in seconds.
- Make every label traceable to a quoted phrase.
- Turn date words into real calendar dates with weekdays, clearly marked as calculated.
- Ask every question a freelancer genuinely needs answered, with no arbitrary cap.
- Look polished, colourful and lively, in both light and dark mode.
- Work with no sign-up, no backend, no stored data.

**Non-goals (v1): do NOT build these**
- History of past requests; learning dictionary; any persistence (no `localStorage`, `sessionStorage`, `IndexedDB`, cookies). This includes the theme choice.
- Reply merging (pasting client answers to update statuses).
- Platform-ready export: separate Email / WhatsApp formats, PDF or Markdown download.
- Accounts, backend, database, LLM calls, third-party integrations.
- Multi-language support (English only; Hinglish is future scope).
- Animation libraries, icon packages, UI kits, web fonts from external servers.
- Canvas or WebGL particle systems, 3D libraries, video or large image backgrounds.

## 5. Scope map (feature list numbers)

| # | Feature | In v1? | Status | Evidence / Note |
|---|---|---|---|---|
| 1 | Request input, empty check, length limit (**10,000 characters**) | Yes | Unverified | Engine limits verified (`engine.test.js` test 7); live textarea, amber/red counter, and error banner not verified in Chrome. |
| 2 | Detail extraction (including **calendar date + weekday**) | Yes | Partial | Engine extraction and UTC date math verified (`engine.test.js` tests 1, 3, 10, 12); `DateChip` UI not verified in Chrome; see FR-4 deviation on same-month past dates. |
| 3 | Vague-term flagging (kept, never removed) | Yes | Done | Verified in `vagueTerms.js` and `engine.test.js` tests 3, 4, 5. |
| 4 | Missing-detail questions, ranked, **uncapped** | Yes | Done | Verified in `expectedDecisions.js`, `builders.js`, and `engine.test.js` tests 3, 11. |
| 5 | Before / after side-by-side review | Yes | Unverified | Implemented in `App.jsx` and `styles.css`; not verified in Chrome. |
| 6 | Editing brief, checklist, questions (in memory until reset) | Yes | Unverified | Implemented in `App.jsx` and `EditableSection.jsx`; not verified in Chrome. |
| 7 | Platform-ready copying (Email / WhatsApp formats) | **No** | Not started | Intentionally out of scope in v1; verified absent from `src/`. |
| 8 | Confirmed / Unclear / Missing labels with quotes | Yes | Done | Quote/offset invariants verified in `engine.test.js` tests 1, 2; badge rendering unverified in Chrome. |
| 9 | Unsettled-decision detection | Yes | Done | Verified in `expectedDecisions.js` and `engine.test.js` tests 3, 6. |
| 10 | Checklist from confirmed details only | Yes | Done | Verified in `builders.js` and `engine.test.js` test 4. |
| 11 | "To be confirmed" placeholders | Yes | Done | Verified in `builders.js` and `engine.test.js` test 5. |
| 12 | Prioritised client questions | Yes | Done | Verified in `builders.js`, `utils.js`, and `engine.test.js` tests 3, 11. |
| 13 | Separate copy buttons (single plain-text format) | Yes | Unverified | Implemented in `CopyButton.jsx` and `EditableSection.jsx`; clipboard behaviour not verified in Chrome. |
| 14 | Source highlighting | Yes | Partial | Segment splitting implemented in `OriginalPane.jsx`; `scrollIntoView({ behavior: 'smooth' })` ignores `prefers-reduced-motion`; not verified in Chrome. |
| 15 | Colour + text status labels | Yes | Unverified | Implemented in `StatusBadge.jsx` and `styles.css`; live contrast/rendering not verified in Chrome. |
| 16 | "No assumptions" notice | Yes | Unverified | Implemented in `NoAssumptionsNotice.jsx`; live visibility not verified in Chrome. |
| 17 | Sample requests | Yes | Unverified | 4 samples verified in `samples.js` and `engine.test.js`; UI buttons not verified in Chrome. |
| 18 | Download .txt / .md | **No** | Not started | Intentionally out of scope in v1; verified absent from `src/`. |
| 19 | Clear / reset button | Yes | Unverified | Implemented in `RequestInput.jsx` and `App.jsx`; not verified in Chrome. |
| 20 | Privacy-first: nothing stored | Yes | Done | Source scan across 32 files found `0` storage/network/`dangerouslySetInnerHTML` hits (`engine.test.js` test 9 + audit script). |
| 21 | Edge-case handling | Yes | Partial | Empty, whitespace, 10,000/10,001, unstructured, and detailed edge cases verified in `engine.test.js`; HTML-as-plain-text rendering in UI unverified in Chrome. |
| New | Visual redesign: colour, animation, effects | Yes | Partial | Implemented in `styles.css`, `hooks/*`, and components; `.fx-grain` overlay is non-functional due to selector placement (`data-fx="on"` on `.app-shell` vs sibling `BackgroundFX`); live motion unverified in Chrome. |
| New | Dark mode (light / dark toggle) | Yes | Unverified | Pre-paint script in `index.html`, `useTheme.js`, and `ThemeToggle.jsx` implemented without storage; flash-free paint and contrast not verified in Chrome. |
| New | "Request received on" reference date | Yes | Unverified | Implemented in `ReferenceDate.jsx` and `App.jsx`; `analyzeRequest` integration verified in tests; UI date input not verified in Chrome. |
| New | Additional visual effects (FR-16, v1.2) | Yes | Partial | All 13 effects coded and `StatusRing` math unit-tested (`engine.test.js` test 13); grain overlay selector bug (`display: none`), `StatusRing` uses scale/opacity instead of stroke draw, and live effects unverified in Chrome. |
| New | Layout stability: no top or bottom stretching (FR-18) | Yes | Unverified | CSS rules implemented in `AppShell.jsx`, `BackgroundFX.jsx`, and `styles.css`; none of the 7 viewports verified in Chrome. |
| Plan | History + learning dictionary | **No** | Not started | Intentionally out of scope in v1; verified absent from `src/`. |
| Plan | Reply merging | **No** | Not started | Intentionally out of scope in v1; verified absent from `src/`. |

## 6. User flow

1. Open the site. The interface follows the system light or dark setting. The notice "BriefReady never assumes. Anything the client did not state is marked To be confirmed." is visible.
2. Paste a request (or load a sample). Optionally change **Request received on** (defaults to today). Click **Analyse**.
3. The result slides in: original text on the left (read-only, with highlights), review on the right, with animated summary counters.
4. Review items grouped as Confirmed, Unclear, Missing. Click an item's label to highlight its phrase in the original text. Date items show the client's quote plus a **Calculated** chip, for example `Friday, 11 December 2026`.
5. Edit the brief, checklist and questions.
6. Click **Copy** on any of the three sections (plain text).
7. **Edit request** returns to the input with the text kept. **Reset** clears everything. The theme toggle switches light and dark at any time.

## 7. Functional requirements

### FR-1 Input
**Status:** Unverified — *Evidence:* `RequestInput.jsx`, `ReferenceDate.jsx`, and `App.jsx` implement the 10,000-char limit (amber warning from 9,000, red at 10,000+), exact validation messages, and `<input type="date">`. Engine boundary checks pass in `engine.test.js` test 7, but live DOM interaction was not verified in Chrome.

- Textarea, max **10,000 characters**, live counter that changes colour near the limit (amber from 9,000, red at the limit). Over the limit: block Analyse and show "Request is too long (max 10,000 characters). Paste one request at a time."
- Empty or whitespace only: show "Paste a project request to begin." No analysis runs.
- **Analyse**, **Clear**, sample picker (4 samples).
- **Request received on** date input (`<input type="date">`), default today's local date. It is the reference date for all date calculations. It is not stored.

### FR-2 Item model
**Status:** Done — *Evidence:* Verified in `src/engine/analyze.js`, `src/engine/utils.js`, and `src/tests/engine.test.js` tests 1, 2, and 10.

```
Item {
  id: string,
  kind: 'deliverable' | 'feature' | 'constraint' | 'deadline' | 'budget'
      | 'responsibility' | 'content' | 'pages' | 'done' | 'design' | 'platform'
      | 'format' | 'other',
  status: 'confirmed' | 'unclear' | 'missing',
  label: string,            // short human text, e.g. "Deadline"
  quote: string | null,     // exact phrase from the request; null only for missing
  start: number | null,     // char offsets into the ORIGINAL text
  end: number | null,
  priority: 1 | 2 | 3,      // 1 = scope/deadline, 2 = content/done/budget/format, 3 = other details
  question: string | null,  // for unclear, missing, and assumption-based calculated dates
  resolved: null | {        // only for date items the resolver could calculate
    startISO: 'YYYY-MM-DD',
    endISO: 'YYYY-MM-DD' | null,   // set for ranges such as "next week"
    display: string,               // e.g. "Friday, 11 December 2026"
    basis: string,                 // e.g. "Calculated from 10 December 2026 (request received date)"
    assumption: boolean,           // true if an interpretation was needed (see FR-4)
    inPast: boolean
  }
}
```
Invariants (must be unit-tested):
- Confirmed and Unclear items always have `quote === text.slice(start, end)` exactly.
- Missing items have `quote = null`, `start = end = null`.
- No Confirmed item may contain information not present in the text. `resolved` is the only derived content, and it must always be rendered with its `basis`.

### FR-3 Extraction (Confirmed)
**Status:** Done — *Evidence:* Verified in `src/engine/extractors.js` and `src/tests/engine.test.js` tests 1, 3, 6, and sample tests.

Rule-based patterns for: deliverables (website, landing page, app, logo, poster, video, report, article, blog post, etc. with verbs like build, create, design, write, edit); explicit page counts and named pages; features (login, payment, contact form, admin panel, search, blog, dashboard, gallery...); constraints ("must", "should", "only", "no more than", named technologies, "mobile-friendly"); platforms and technologies (React, WordPress, Android, iOS...); dates; budget (₹, Rs, $, "budget of"); responsibilities and content ("I will provide...", "you will..."); delivery formats (PDF, PNG, MP4, source files...); done-criteria ("done when", "approved by", "sign-off").

### FR-4 Calendar dates and weekdays
**Status:** Partial — *Evidence:* `src/engine/dateResolver.js` and `src/engine/analyze.js` pass unit tests 10 and 12 (including 3 time zones). However, `resolveNamedMonthDate` resolves same-month earlier dates without a year (such as `"5 December"` on `2026-12-10`) in the reference year (`inPast: true`, matching `AGENT.md` section 10 item 10) instead of the nearest occurrence on or after the reference date (`Needs decision`), and `DateChip.jsx` UI rendering is unverified in Chrome.

The date resolver (`src/engine/dateResolver.js`) takes the quote and a reference date and returns `resolved`. The reference date comes from the **Request received on** input, passed into `analyzeRequest(text, { referenceDate })` (the engine never reads the clock itself).

Output format: **`Friday, 11 December 2026`** (weekday, day, month name, year). Ranges: `Monday, 14 December 2026 to Sunday, 20 December 2026`.

| Client wording | Resolution | `assumption` |
|---|---|---|
| `15 December`, `15th Dec 2026`, `December 15`, `2026-12-15` | That date; weekday added. If no year: the nearest occurrence on or after the reference date | true if the year was missing |
| `15/12/2026`, `15-12-26` | Day-first (Indian convention). If the first number is above 12 it is unambiguous; if the second is above 12 and the first is 12 or below, read as month-first | true if both numbers are 12 or below |
| `today`, `tonight` | Reference date | false |
| `tomorrow`, `day after tomorrow` | Reference date +1 / +2 | false |
| `Friday`, `by Friday`, `this Friday` | Nearest such weekday strictly after the reference date | true |
| `next Friday` | That weekday in the following Monday-to-Sunday week | true |
| `in 3 days`, `within 3 days`, `in 2 weeks`, `within 2 weeks` | Reference date + N days / weeks | false |
| `in 2 months`, `within 2 months` | Same day-of-month N calendar months later (clamped to month end) | false |
| `end of the month`, `end of this month`, `end of next month` | Last day of that month | false |
| `next week`, `this week` | Range: Monday to Sunday of that week | true |
| `end of the week`, `soon`, `ASAP`, `urgent`, `quickly` | **Not resolved.** Vague words stay Unclear | n/a |

Rules:
- Validate real calendar dates (no 31 February). Invalid: no resolution, treated as Unclear with a question.
- If the resolved date is before the reference date, set `inPast: true` and show "This date has already passed" next to it, and add a question.
- Do date arithmetic on year / month / day integers or UTC-constructed dates and format with `Intl.DateTimeFormat('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'UTC' })` (or equivalent) so the time zone can never shift the day.
- Every item with `resolved.assumption === true` or `inPast === true` generates a **confirmation question**, for example `You said "by Friday". We read this as Friday, 11 December 2026. Is that correct?`
- Items with `assumption === false` are shown as Calculated but need no extra question.
- The client's quote is always shown first; the calculated date is secondary and always labelled with its `basis`.

### FR-5 Vague terms (Unclear)
**Status:** Done — *Evidence:* Verified in `src/engine/vagueTerms.js` and `src/tests/engine.test.js` tests 3, 4, and 5.

A dictionary of vague terms (data file, easy to extend): modern, simple, clean, nice, good, professional, attractive, beautiful, user-friendly, easy, fast, quick/quickly, soon, asap, urgent, cheap, affordable, minimal, sleek, premium, creative, catchy, basic, standard, a few, some, many, "like <brand>". Each match is an Unclear item with the exact quote and a clarifying question template. Vague terms are **flagged and kept**, never deleted or reworded. Matching is case-insensitive on whole words.

### FR-6 Missing decisions
**Status:** Done — *Evidence:* All 21 triggers implemented in `src/engine/expectedDecisions.js` and verified in `src/tests/engine.test.js` tests 3, 6, and 11.

Expected-decisions list. A decision is added **only when its trigger applies to the detected project type and the request does not already settle it**.

| Decision | Priority | Asked when |
|---|---|---|
| What exactly is to be delivered | 1 | no deliverable found |
| Number of pages / screens | 1 | website or app request with no page count or named pages (not for "landing page") |
| Features / functionality | 1 | website, app or software request with no features |
| Deadline | 1 | no date found and no deadline-type vague term |
| Platform / technology preference | 2 | website, app or software with no platform or technology named |
| Content provider (text, images, logo) | 2 | content is involved and no responsibility is stated |
| Content volume (word count, number of posts or items) | 2 | writing or content deliverable with no quantity |
| Delivery format and source files | 2 | design, video, writing or editing deliverable with no format named |
| Video length and number of videos | 2 | video deliverable with no length or count |
| Definition of done | 2 | no done-criteria |
| Budget | 2 | none found |
| Branding assets / design references | 3 | website, app, design or video request |
| Devices and browsers (mobile, responsive) | 3 | website or app with no device statement |
| Payment gateway / third-party services | 3 | payment, booking or e-commerce feature mentioned without a named service |
| Target audience | 3 | website, app, content or video request |
| Language(s) | 3 | website or content request with no language stated |
| Hosting / domain / deployment | 3 | website or web app |
| Number of revision rounds | 3 | always |
| Who approves the work (point of contact) | 3 | always |
| Payment terms / milestones | 3 | none stated |
| Support or maintenance after delivery | 3 | website or app |

Do not add a Missing item when an Unclear item already covers the same kind (for example "ASAP" covers the deadline).

### FR-7 Questions (no cap)
**Status:** Done — *Evidence:* Uncapped grouping and continuous numbering verified in `src/engine/builders.js`, `src/engine/utils.js`, and `src/tests/engine.test.js` tests 3 and 11 (editor display unverified in Chrome).

- Built from **every** Unclear item, **every** Missing item, and every calculated date needing confirmation (FR-4). Nothing is dropped, truncated or limited by count.
- Sorted by priority (1 first), then by position in the request.
- Displayed in three groups with headings and numbering continuing across groups: **Scope and deadline** (priority 1), **Content and delivery** (priority 2), **Other details** (priority 3). Show the total count.
- One short sentence each, quoting the client's term where relevant: `You said "modern". Can you share 1 or 2 example sites or describe the look?`
- Never contain an assumed answer.
- Only ask what is relevant (FR-6 triggers). Do not pad with unrelated questions.

### FR-8 Brief
**Status:** Done — *Evidence:* Verified in `src/engine/builders.js` and `src/tests/engine.test.js` tests 4 and 5 (editor display unverified in Chrome).

Editable plain-text draft with sections: Project, Deliverables, Features, Constraints, Deadline, Budget, Responsibilities and content, Definition of done, Needs clarification. Built from Confirmed items only. Every unresolved field reads **To be confirmed**. "Needs clarification" lists Unclear quotes exactly as written.

Deadline line example (reference date 10 December 2026):
```
Deadline: "by Friday" (client's words)
  Calculated: Friday, 11 December 2026 (from request received on Thursday, 10 December 2026). Confirm with client.
```
Footer: "Draft generated from the client's request. Items marked To be confirmed were not stated. Calculated dates were worked out by BriefReady and need confirmation."

### FR-9 Checklist
**Status:** Done — *Evidence:* Verified in `src/engine/builders.js` and `src/tests/engine.test.js` test 4 (editor display unverified in Chrome).

Editable plain-text list (`- [ ] item`) built **only** from Confirmed deliverables, features and constraints. A deadline with a calculated date may appear as `- [ ] Deliver by "by Friday" (Calculated: Friday, 11 December 2026)`. If nothing is confirmed: "No confirmed deliverables yet (To be confirmed)".

### FR-10 Editing
**Status:** Unverified — *Evidence:* Implemented in `src/App.jsx` and `src/components/EditableSection.jsx` using React state and an inline `role="alertdialog"` overwrite banner; live editing and overwrite confirmation not verified in Chrome.

Brief, checklist and questions are editable text areas. Edits persist in memory while the user stays on the page and until Reset. Re-running Analyse (including by changing the reference date) after edits asks for confirmation before overwriting. Nothing is written to browser storage.

### FR-11 Copy
**Status:** Unverified — *Evidence:* Implemented in `src/components/CopyButton.jsx` using `navigator.clipboard.writeText`, textarea fallback, and `aria-live="polite"`; live clipboard copy and icon animation not verified in Chrome.

Three separate **Copy** buttons (brief, checklist, questions), plain text only. Use `navigator.clipboard.writeText` with a textarea-select fallback. After copying, the button shows an animated checkmark and "Copied", announced in an `aria-live="polite"` region.

### FR-12 Highlighting
**Status:** Partial — *Evidence:* React text segment splitting and `aria-pressed` implemented in `OriginalPane.jsx` and `StatusBadge.jsx`, but `OriginalPane.jsx` line 8 calls `scrollIntoView({ block: 'nearest', behavior: 'smooth' })` unconditionally without respecting `prefers-reduced-motion: reduce`, and live highlighting was not verified in Chrome.

Clicking an item's status label toggles highlight of its `[start, end)` range in the original pane using `<mark>` with a short pulse animation, scrolls it into view, and sets `aria-pressed`. Highlights are built by splitting text into segments (never `dangerouslySetInnerHTML`). Only one item is highlighted at a time.

### FR-13 Status display
**Status:** Unverified — *Evidence:* Implemented in `StatusBadge.jsx`, `DateChip.jsx`, `ReviewPane.jsx`, and `AnimatedCounter.jsx`; live rendering and counter animation not verified in Chrome.

Green Confirmed, amber Unclear, red Missing, always with a text label (and an icon marked `aria-hidden`). A purple/indigo **Calculated** chip marks derived dates. Summary counters at the top of the review animate from 0 to their value.

### FR-14 Samples, reset, edge cases
**Status:** Unverified — *Evidence:* 4 samples in `src/data/samples.js`, `handleReset` in `src/App.jsx`, and banner logic in `src/engine/analyze.js` + `ReviewPane.jsx` verified in code/tests; live sample switching, reset, and HTML-string rendering not verified in Chrome.

- 4 samples: very vague ("Build a modern website quickly"), medium with a relative date ("by Friday"), detailed with explicit dates, and a non-web one (logo or content).
- **Reset** clears input, review, edits and the reference date (back to today).
- Already-detailed request (no Missing items of priority 1 or 2): show "This request is already detailed. Only minor gaps remain."
- Almost nothing detected: show "We found very little structure in this text. Check that it is a project request."
- Text containing HTML or markup is displayed as plain text.

### FR-15 Visual design
**Status:** Unverified — *Evidence:* Tokens, gradients, glass cards, `@supports` solid fallbacks, and inline SVGs implemented in `src/styles.css` and `src/components/icons.jsx`; live rendering and visual polish not verified in Chrome.

Goal: a modern, colourful, lively look that never hurts readability or honesty of the status labels.

- **Palette (tokens as CSS variables):** primary gradient indigo to violet to pink; secondary accents cyan and teal. Status colours stay semantic: green Confirmed, amber Unclear, red Missing. Each status has a tinted background, a strong border and AA-contrast text.
- **Background:** soft gradient plus 2 to 3 large blurred colour blobs that drift slowly (decorative, `aria-hidden`, `pointer-events: none`).
- **Header / hero:** app name with gradient text, tagline, animated gradient accent line. The "no assumptions" notice is a styled pill / banner with a small shield icon.
- **Cards:** glass style (translucent surface, `backdrop-filter: blur`, subtle border, soft layered shadow, gradient top border on active cards). A solid fallback surface when `backdrop-filter` is unsupported.
- **Buttons:** primary buttons use the gradient with a hover glow and a moving shine; press scale 0.97; visible focus ring.
- **Typography:** system font stack (no external fonts). Clear hierarchy; monospace for quotes.
- **Icons:** small inline SVGs (check, question, cross, calendar, copy, sun, moon, sparkle, shield).
- **Layout:** generous spacing, rounded corners (12 to 20 px), two columns on desktop, stacked on mobile.

### FR-16 Animations and effects
**Status:** Partial — *Evidence:* Implemented across `src/styles.css`, `src/hooks/*`, and components; `computeStatusRingSegments` verified in `engine.test.js` test 13. Issues found in audit: (1) `.fx-grain.grain-overlay` in `BackgroundFX.jsx` sits outside `.app-shell[data-fx="on"]`, so `[data-fx='on'] .fx-grain.grain-overlay` never matches and grain stays `display: none`; (2) `StatusRing` animates `opacity`/`transform` (`ringDraw`) rather than SVG stroke draw; (3) `[data-fx='on'] .fx-scrollbars` does not match `.app-shell` itself; (4) `OriginalPane.jsx` smooth-scrolls unconditionally; (5) live animation and reduced-motion behaviour not verified in Chrome.

All use `transform` and `opacity` (no layout-shifting animation). Durations 150 to 450 ms with ease-out, except ambient loops (12 s or longer).

- Page load: hero text fades and rises; cards stagger in.
- Analyse: input view fades out, result view slides in; item cards stagger in using a CSS variable `--i` for delay (cap the total stagger at about 1 s for long lists).
- Summary counters count up from 0 (small custom `AnimatedCounter` using `requestAnimationFrame`, about 600 ms).
- Status badges pop in with a slight scale overshoot.
- Highlight `<mark>`: gradient background with a brief pulse when activated.
- Calculated date chip: soft shimmer once on appearance.
- Hover: cards lift slightly with a glow in their status colour.
- Copy button: checkmark draws in (SVG stroke animation), then resets after about 2 s.
- Theme toggle: sun and moon icons rotate and cross-fade; page colours transition over about 300 ms.
- Ambient: drifting background blobs, slow gradient movement on the hero accent line.
- Counter near the limit: gentle colour transition (no shaking).
- **`prefers-reduced-motion: reduce`**: disable all animations and transitions except instant state changes; counters show final values immediately; blobs are static.

#### Additional visual effects (v1.2)

All are plain CSS plus small React hooks and browser built-ins (no libraries). Every effect must sit behind a single class or attribute so it can be switched off, and must be disabled under `prefers-reduced-motion: reduce`.

1. **Cursor spotlight:** cards show a soft radial glow that follows the pointer (CSS variables `--mx` / `--my` set from `pointermove`, throttled with `requestAnimationFrame`). Only on `(hover: hover) and (pointer: fine)` devices.
2. **Animated gradient border:** the focused request card and the Analyse button get a slowly rotating conic-gradient border (using `@property --angle`). Falls back to a static gradient border where `@property` is unsupported.
3. **Scan beam:** when Analyse is pressed, a soft gradient line sweeps once from top to bottom over the original-text pane (about 800 ms, `transform` only). Results are **not** delayed by it.
4. **Status ring:** an SVG donut in the summary shows the share of Confirmed, Unclear and Missing points. Segments draw in with a stroke animation and the centre shows the total number of points. Text counts and labels stay beside it so meaning is never colour-only. The ring maths lives in a pure helper and handles a total of zero.
5. **Scroll reveal:** the brief, checklist and questions sections fade up once as they enter the viewport (`IntersectionObserver`). If unsupported, they are simply visible.
6. **Button ripple:** buttons show a radial ripple from the click point (about 500 ms).
7. **Soft 3D tilt:** sample-request chips and summary stat cards tilt up to 4 degrees toward the pointer. Pointer devices only; `transform` only.
8. **Sticky glass header:** the header stays at the top and gains a shadow and a stronger blur after the page scrolls a few pixels. Its **height never changes** (shadow and opacity only), to avoid layout shift.
9. **Grain overlay:** a very faint noise texture (3 to 4 percent opacity, inline SVG data URI) adds depth to the background. Static, fixed, `pointer-events: none`.
10. **Theme reveal:** switching themes expands a circular reveal from the toggle button using the View Transitions API (`document.startViewTransition`) where supported; otherwise a 300 ms colour transition.
11. **Sparkles:** a small CSS-only twinkle on the logo mark and on the "already detailed" message.
12. **Styled scrollbars and selection:** thin themed scrollbars on scroll regions; text selection uses a gradient-matching colour in both themes.
13. **Gradient title shimmer:** the app name shimmers slowly (8 to 10 s loop).

Effect performance rules:
- No canvas, WebGL or particle systems; no video or large image backgrounds.
- At most two layers with `backdrop-filter` visible at once, never nested.
- `will-change` only while an animation runs.
- On narrow screens (max 640 px) or touch devices: disable spotlight and tilt, use 2 background blobs with a smaller blur radius.

### FR-17 Dark mode
**Status:** Unverified — *Evidence:* Pre-paint `<script>` in `index.html`, `[data-theme]` tokens in `src/styles.css`, `src/hooks/useTheme.js`, and `src/components/ThemeToggle.jsx` implemented without storage; first-paint flash prevention, toggle behaviour, and WCAG AA contrast across both themes not verified in Chrome.

- Two themes, `light` and `dark`, defined as CSS variable sets on `[data-theme="light"]` and `[data-theme="dark"]` on `<html>`.
- Initial theme comes from `prefers-color-scheme`, applied by a tiny inline script in `index.html` before first paint to avoid a flash. The app also follows later system changes until the user presses the toggle.
- A **theme toggle** in the header (`<button>` with `aria-label="Switch to dark mode"` / `"Switch to light mode"` and `aria-pressed`).
- The choice is **not persisted** (no `localStorage`). It resets to the system setting on reload.
- Dark theme: deep navy / indigo background, translucent glass surfaces, brighter status colours (for example green `#4ade80`, amber `#fbbf24`, red `#f87171`), all text and badges AA contrast. Blobs and gradients are re-tuned for dark so nothing looks washed out.
- Both themes must be checked for contrast of: status badges, quotes, marks, chips, disabled buttons, placeholders, focus rings and the character counter.

### FR-18 Layout stability (fix top and bottom stretching)
**Status:** Unverified — *Evidence:* Flex-column `AppShell.jsx`, fixed `BackgroundFX.jsx`, `align-items: start`, `minmax(0, 1fr)` grid, bounded textareas, `clamp()` padding, and safe-area insets implemented in `src/styles.css`; none of the 7 target viewports (`360x640`, `390x844`, `768x1024`, `1366x768`, `1920x1080`, `2560x1080`, `800x400`) were verified in Chrome.

The interface must never stretch vertically beyond its content. Required behaviour and fixes:

- **App shell:** `html`, `body` and `#root` use `min-height: 100%`. The shell is a flex column with `min-height: 100vh` and a `100dvh` override (mobile browser bars). Header and footer keep their natural height; `main` uses `flex: 1 0 auto` so the footer sits at the bottom of short pages **without stretching the content or the cards**.
- **No stretched children:** grids and flex containers that hold cards or panes use `align-items: start` (never the default `stretch`). Cards, panes and sections do not use `height: 100%` or `min-height: 100vh`.
- **Two-column result view:** `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)` with `align-items: start`. The original-text pane is `position: sticky` below the header with a `max-height` of the viewport minus header and gaps, and scrolls inside itself. A tall review list never stretches the original pane, and a short one never leaves the review pane stretched.
- **Background never stretches with page height:** do not paint the page gradient on `body` with `background-attachment: fixed` (unreliable on mobile). Use a fixed `BackgroundFX` layer (`position: fixed; inset: 0; z-index: -1`) that covers the viewport with `background-size: cover`. Blobs and grain are inside that layer, sized with `vw` / `vh` and `clamp()`, and the layer uses `overflow: clip` so it can never create scrollbars.
- **Textareas:** the request input has a fixed number of rows with `resize: vertical` and a `max-height` (about 60 percent of the viewport). Brief, checklist and questions editors auto-size to their content up to a `max-height`, then scroll inside. Nothing grows without bound.
- **Spacing:** hero and section vertical padding use `clamp()`. Do not vertically centre sections in the viewport.
- **Safe areas:** header and footer padding add `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
- **No layout shift from effects:** animations use `transform` and `opacity` only; the sticky header height is constant; counters and the status ring reserve their final size before animating; new content areas reserve space or animate in without pushing content.
- **Overflow:** `min-width: 0` on grid and flex children that hold long text or quotes, `overflow-wrap: anywhere` on quotes, and no horizontal scrollbar from 320 px.
- **Verification viewports:** 360x640, 390x844, 768x1024, 1366x768, 1920x1080, 2560x1080 and a short landscape phone 800x400, each in the input view and the result view, in light and dark mode.

## 8. Non-functional requirements

- **Privacy:** no network requests; no storage; no analytics; no external fonts or CDNs. *(Verified in code: 0 hits in source scan.)*
- **Performance:** analysis of a 10,000-character request under 300 ms on a mid-range laptop *(verified in Vitest)*; animations and effects at a smooth frame rate *(unverified in Chrome)*; no layout thrash; cumulative layout shift near zero *(unverified in Chrome)*.
- **Accessibility:** WCAG AA contrast in both themes, full keyboard use, visible focus, labels on all controls, status never colour-only, reduced-motion respected *(code reviewed; unverified in Chrome)*.
- **Responsive:** usable from 360 px wide *(unverified in Chrome)*.
- **Browser support:** current Chrome, Edge, Firefox, Safari *(unverified in browsers)*.
- **Determinism:** same text plus same reference date gives the same output *(verified in Vitest)*.

## 9. Acceptance criteria

Reference date for all tests: **Thursday, 10 December 2026**.

- [x] 1. "Build a modern website quickly" yields: Deliverable "website" (Confirmed), "modern" and "quickly" (Unclear, quoted), and Missing items for every applicable decision in FR-6 (`pages`, `features`, `deadline` covered by `"quickly"`, `platform`, `content provider`, `definition of done`, `budget`, `branding`, `devices`, `audience`, `language`, `hosting`, `revisions`, `approver`, `payment terms`, `support`). Question list has 17 uncapped questions ordered scope and deadline first. *(Verified in `engine.test.js` test 3.)*
- [x] 2. "Need it by Friday" resolves to **Friday, 11 December 2026**, labelled Calculated, with a confirmation question because `assumption` is true. *(Verified in `engine.test.js` test 10.)*
- [x] 3. "15 December" resolves to **Tuesday, 15 December 2026**; "in 2 weeks" resolves to **Thursday, 24 December 2026**; "within 3 days" resolves to **Sunday, 13 December 2026**; "tomorrow" resolves to **Friday, 11 December 2026**. *(Verified in `engine.test.js` test 10.)*
- [x] 4. "ASAP" is Unclear and has no calendar date. *(Verified in `engine.test.js` test 10.)*
- [x] 5. The checklist never contains an Unclear or Missing item. *(Verified in `engine.test.js` test 4.)*
- [ ] 6. Clicking any Confirmed or Unclear label highlights exactly the quoted text. *(Unverified in Chrome; quote offsets verified in `engine.test.js` test 1.)*
- [ ] 7. Empty input and 10,001+ characters are blocked with clear messages; exactly 10,000 characters is accepted. *(Engine boundaries verified in `engine.test.js` test 7; live UI blocking/messages unverified in Chrome.)*
- [x] 8. No `localStorage`, `sessionStorage`, `indexedDB` or `fetch` appears in the source. *(Verified by `engine.test.js` test 9 and manual scan: 0 hits across 32 files.)*
- [ ] 9. Theme toggle switches the whole UI with no unreadable text in either theme; first paint matches the system theme with no flash. *(Unverified in Chrome.)*
- [ ] 10. With reduced motion enabled, nothing animates. *(Unverified in Chrome; `OriginalPane.jsx` also calls `scrollIntoView({ behavior: 'smooth' })` unconditionally.)*
- [ ] 11. All engine unit tests pass; `npm run build` succeeds; the deployed Vercel site works. *(14/14 Vitest tests pass and `vite build` succeeds; Vercel site not yet deployed or configured in repo.)*
- [ ] 12. **Stretching fixed:** at every verification viewport in FR-18, cards, panes and editors keep natural height, footer sits at bottom on short pages, no unexplained blank band, no horizontal scrollbar, fixed background does not resize or repeat. *(Unverified in Chrome.)*
- [ ] 13. The original-text pane stays sticky and scrolls inside itself when the review list is long, and neither column stretches to match the other. *(Unverified in Chrome.)*
- [ ] 14. All 13 additional effects in FR-16 work in both themes; with reduced motion on, none animate; spotlight and tilt are off on touch devices; no layout shift. *(Unverified in Chrome; grain overlay also broken by selector mismatch.)*
- [x] 15. The status ring segments always add up to the total number of points, show text counts beside them, and handle a total of zero. *(Pure math verified in `engine.test.js` test 13; SVG rendering unverified in Chrome.)*

## 10. Success measures (planned, to be measured honestly; no numbers claimed)

Time to produce a brief; share of requests where gaps were found; user feedback on usefulness.

## 11. Build order

1. **Phase 1, minimum working product:** input (1), extraction (2), labels with quotes (8), placeholders (11), prioritised questions (12), editing (6), side-by-side view (5). Basic CSS tokens and light/dark themes from the start. *(Code implemented; engine verified; UI unverified in Chrome.)*
2. **Phase 2:** vague-term flagging (3), unsettled-decision detection (9), checklist (10), separate copy buttons (13), date resolver with reference date (FR-4), full question list. *(Code implemented; engine verified; UI unverified in Chrome.)*
3. **Phase 3:** highlighting (14), status colours (15), no-assumptions notice (16). *(Code implemented; highlight smooth-scroll issue logged; UI unverified in Chrome.)*
4. **Phase 4, visual polish:** full visual design (FR-15), animations and additional effects (FR-16), layout stability pass (FR-18), dark-mode refinement and contrast audit (FR-17), reduced-motion support. *(Code implemented; grain overlay selector bug logged; UI unverified in Chrome.)*
5. **Phase 5:** samples (17), reset (19), edge cases (21), privacy audit (20), tests, deploy. *(Unit tests and privacy audit done; browser QA and Vercel deploy pending.)*

## 12. Risks

| Risk | Mitigation |
|---|---|
| Rule-based extraction misses phrasing | Conservative: when unsure, do not mark Confirmed; leave it Missing or Unclear |
| False Confirmed (worst failure) | Invariant tests; Confirmed only from explicit patterns |
| Calculated date taken as client-confirmed | Always labelled Calculated with its basis; confirmation question for assumptions |
| Wrong "received on" date gives wrong calendar dates | Visible reference-date control; shown in brief footer |
| Time zone shifts a date by one day | Integer or UTC date arithmetic only; tests with fixed reference date |
| Animations hurt performance or accessibility | transform/opacity only; reduced-motion support; ambient loops are slow |
| Long question lists overwhelm | Grouping with headings and a total count; editing lets the user trim |
| Stretched or oversized layout on tall, wide or mobile screens | FR-18 rules; verify at the listed viewports; `align-items: start`, fixed background layer, bounded textareas |
| Too many effects slow weaker devices | Effect performance rules; limits on blur layers; disable heavy effects on touch and narrow screens |
| Scope creep into deferred features | AGENT.md forbids them; reviewer checks the scope map |

## 13. Deferred (future scope)

History and learning dictionary, reply merging, Email / WhatsApp / PDF / Markdown export, saving the theme preference, project-type templates, Hindi and Hinglish, optional LLM-assisted extraction with consent, brief version comparison.

## 14. Implementation notes and deviations

1. **Linter (`oxlint` instead of `eslint`):** `package.json` wires `"lint": "oxlint"` (installed `1.97.0` from Vite 8.4 template) and includes `@types/react` (`19.3.3`) and `@types/react-dom` (`19.3.0`), whereas `requirements.txt` specifies `eslint` and no `@types/*` packages. **Needs decision:** keep `oxlint` and template types, or switch to `eslint` and remove `@types/*`.
2. **Same-month past dates without year (`FR-4` vs `AGENT.md` section 10 item 10):** `dateResolver.js` resolves same-month earlier dates without a year (e.g. `"5 December"` when reference date is `2026-12-10`) in the reference year (`2026-12-05`, `inPast: true`), matching `AGENT.md` section 10 item 10, while `PRD.md` FR-4 states "the nearest occurrence on or after the reference date". Earlier months (e.g. `"15 January"`) advance to the next year. **Needs decision:** confirm whether same-month past dates should stay `inPast: true` in the reference year or advance to next year.
3. **Vague term `modern` kind (`FR-5` / `FR-6`):** `vagueTerms.js` assigns `modern` to `kind: 'other'` (`priority: 3`) instead of `kind: 'design'` so `"Build a modern website quickly"` still emits `Missing: Branding assets / design references` per Section 9 AC 1. Side effect: requests containing both `"modern"` and no brand assets ask both `"You said \"modern\"..."` and `"Do you have brand assets..."`. **Needs decision:** keep this split or merge under `kind: 'design'`.
4. **`StatusRing` animation (`FR-16` item 4):** `styles.css` animates `StatusRing` segments with `opacity` and `transform: scale` (`@keyframes ringDraw`) rather than SVG `stroke-dashoffset` draw-in, following the strict `transform`/`opacity`-only motion rule. **Needs decision:** keep `transform`/`opacity` fade-scale or add `stroke-dashoffset` animation.
5. **Overwrite confirmation UI (`FR-10`):** Uses an inline `role="alertdialog"` banner (`Replace edits` / `Keep my edits`) instead of `window.confirm`.
6. **`AppShell.jsx` header height sync (`FR-18`):** `AppShell.jsx` sets `--header-h` dynamically on `.app-shell` via `ResizeObserver` on mount and resize (never on scroll, and never altering the header's own height) over the `:root` fallback `8.5rem`.
7. **Non-nested `backdrop-filter` in header (`FR-16`):** `NoAssumptionsNotice` inside `<header>` uses a solid tinted background (`--notice-bg`) rather than `backdrop-filter` so the sticky scrolled header never nests two `backdrop-filter` layers.
8. **Extra helper file (`src/hooks/ripple.js`):** Button ripple logic lives in `src/hooks/ripple.js` alongside `useSpotlight.js`, `useReveal.js`, and `useTheme.js`.

## 15. Known issues

1. **Grain overlay never displays (`.fx-grain`):** `<BackgroundFX />` is rendered as a sibling of `<AppShell>` in `src/App.jsx`, while `data-fx="on"` sits on `.app-shell`. The selector `[data-fx='on'] .fx-grain.grain-overlay` in `src/styles.css` therefore never matches, leaving `.grain-overlay` at `display: none`. **Needs decision / fix:** move `data-fx="on"` onto `<html>` or wrap `BackgroundFX` inside the `[data-fx="on"]` container.
2. **Outer shell scrollbar selector mismatch:** `[data-fx='on'] .fx-scrollbars` in `src/styles.css` expects `.fx-scrollbars` to be a descendant of `[data-fx='on']`, whereas `.app-shell` carries both `data-fx="on"` and `fx-scrollbars` on the same element (inner textareas and `.original-pane` still match).
3. **Reduced-motion leak on highlight scroll (`OriginalPane.jsx`):** `markRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' })` runs smooth scrolling even when `prefers-reduced-motion: reduce` is enabled. **Needs decision / fix:** switch `behavior` to `'auto'` when reduced motion is active.
4. **Sticky header height on short viewports (`800x400`):** `.fx-sticky-header` remains `position: sticky` at all viewport heights, which on a 400 px tall landscape phone may consume roughly a third of vertical space. *(Unverified in Chrome.)*
5. **Browser & deployment checks incomplete:** Live Chrome testing (both themes, reduced motion, 7 viewports, 13 effects) and Vercel deployment have not yet run.
