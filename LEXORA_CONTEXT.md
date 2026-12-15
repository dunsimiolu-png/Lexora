# Lexora — Project Context

> **Purpose of this document:** everything a fresh AI coding agent (or a new
> developer) needs to continue work on Lexora without the original
> conversation. It describes the *actual* current state of the code.
> Implemented features and planned features are labelled as such throughout —
> do not treat anything marked “planned” as existing.
>
> **Last updated:** after Phase 3 (My Vocabulary). Next planned phase:
> Phase 4 — polish & cleanup.

---

## 1. Product vision, purpose and planned features

**Lexora** is a vocabulary-learning web application whose goal is not just
helping users memorise definitions, but learning to **use words correctly in
real-world contexts**.

### Target experience

- Add and save vocabulary words with definitions, pronunciation, synonyms,
  collocations and example sentences.
- Organise words into themed **collections**.
- Practise saved words in contextual exercises: fill-in-the-blank,
  sentence-building, scenario quizzes, word arrangement.
- Write your own sentences and receive feedback on word usage.
- Track mastery and study streaks to sustain a daily habit.

### Experience principles (approved direction)

- Modern, engaging, inspired by Duolingo's UX patterns (clear next action,
  immediate feedback, progress bars, streaks) — **not a clone**, no mascot or
  cartoon styling.
- Professional SaaS polish, friendly rounded typography, vibrant but
  controlled accents.
- Learning content takes priority over decorative dashboard analytics.
- **No fake functionality:** anything not yet built is shown as a disabled
  button with a visible “Soon” pill, or routed to a clearly labelled
  “Coming soon” placeholder page. Never add a control that silently does
  nothing.

### Business model (planned, not implemented)

- **Free:** save words, manage collections, view definitions, basic revision.
- **Premium:** AI-generated scenarios, personalised exercises, AI sentence
  assessment, advanced analytics.

No billing, accounts, or feature-gating exist in the code yet.

### Feature status at a glance

| Feature | Status |
|---|---|
| App shell + sidebar navigation (Dashboard / My Vocabulary / placeholders) | ✅ Implemented (Phase 1) |
| Dashboard greeting, due count, Word in Focus, today strip | ✅ Implemented (Phase 2) |
| Pronunciation via browser `speechSynthesis` | ✅ Implemented (Phase 2) |
| Practice scenario list on Dashboard | ⚠️ Preview only — buttons disabled “Soon” |
| My Vocabulary page (summary, search/filter/sort, table, pagination, expandable detail) | ✅ Implemented (Phase 3) |
| Collections page | ✅ Implemented (post-Phase-6 slice: create/delete, word lists) |
| Practice Centre page | ✅ Implemented (post-Phase-6 slice: MCQ, type-the-word, fill-the-blank) |
| Learning Progress page | ✅ Implemented (post-Phase-6 slice: derived from schedules + review log) |
| Save Word / Begin Review / Add Word / Import Words | Begin Review ✅ (Phase 6); Add Word ✅ (post-Phase-6 slice); Save Word / Import Words ⚠️ still “Soon” |
| Word detail view | ✅ Implemented (post-Phase-6 slice; term click in table) |
| Review/practice flows (quiz, fill-in-blank, sentence building) | ✅ Review (Phase 6) + quiz/fill-in-blank/type (post-Phase-6 slice); sentence-building ❌ |
| Collections management (create/edit words) | ✅ Create/delete collections (post-Phase-6 slice); edit/rename ❌ |
| Authentication, database, persistence | ⚠️ Local persistence ✅ (localStorage, post-Phase-6 slice); Supabase schema drafted (`lexora/supabase/schema.sql`), auth/accounts ❌ |
| Free/Premium gating, billing | ❌ Not built (planned) |
| AI features (scenarios, sentence feedback) | ❌ Not built (planned, Premium) |

---

## 2. Technology stack, dependencies and architecture

### Layout warning (important)

The working folder given to agents is `…/Desktop/Lexora/`, but **the actual
application lives in the nested `Lexora/lexora/` folder**. Always run npm
commands from inside `lexora/`. The outer folder contains a stray
`package.json` + `node_modules/` (Tailwind installed there by mistake before
Phase 0, then corrected inside the app). The outer folder is **not** part of
the app and its cleanup is a separate, pending task — do not install anything
there and do not move the app up a level.

### Stack (all inside `lexora/`)

| Layer | Choice | Version / notes |
|---|---|---|
| Framework | React + React DOM | `^19.3.1` |
| Build tool | Vite (`@vitejs/plugin-react`, Oxc) | `^8.4.3` (+ `@vitejs/devtools*` `^0.9.2`, `devtools.apply = 'serve'`) |
| Language | TypeScript | `~6.0.3`, strict (see §7) |
| Styling | Tailwind CSS **v4** via `@tailwindcss/vite` | `^4.3.5` — CSS-first config (`@theme` in `index.css`), **no** `tailwind.config.js`, no CDN play script |
| Icons | Lucide (`lucide-react`) | `^1.91.0` — direct imports only; Material Symbols from the Stitch exports were rejected |
| Fonts | Plus Jakarta Sans via Google Fonts `<link>` in `index.html` | weights 400–800 + italic 400 |
| Lint | ESLint (`@eslint/js`, `typescript-eslint`, `react-hooks`, `react-refresh`) | `^10` / `^8.75` / `^7` / `^0.5` |
| Scripts | `npm run dev` · `npm run build` (`tsc -b && vite build`) · `npm run lint` · `npm run preview` | run from `lexora/` |

**Explicitly not used yet:** router, state library, context, forms library,
Supabase, any backend, localStorage persistence. Dependencies should only be
added when a phase genuinely needs them (“avoid unnecessary dependencies” is
a standing requirement).

### Architecture

```
App.tsx ── derives stats/streak/featured word ONCE from sample data (module level)
   │        owns `activePage: PageKey` state (no router yet)
   ▼
AppShell ── Sidebar (nav + derived badges + streak) + centred <main> container
   │
   ├─ DashboardPage ── WordInFocus · TodayStrip · PracticePreview
   ├─ VocabularyPage ── VocabSummary · VocabToolbar · VocabTable · Pagination
   └─ PlaceholderPage ── for collections / practice / progress
```

- **Data flows down as props.** `App.tsx` computes everything derived and
  passes typed props (`stats`, `featuredWord`, …) to pages/shell. Components
  do not import the dataset directly (except `PracticePreview`, which imports
  the static `practiceKindLabels` map).
- **Types are storage-agnostic** (`src/types/vocabulary.ts`): the same shapes
  can later describe Supabase rows, so swapping the mock data layer for a
  fetch layer should not require UI changes.
- **No router yet:** page switching is `useState<PageKey>` in `App.tsx`.
  Deep-linkable URLs are deferred until auth exists.

---

## 3. Design system (approved, implemented in `src/index.css`)

Tailwind v4 `@theme` tokens — these generate the utility classes. Flat colour
only: **no gradients, no glassmorphism.**

### Colour palette

| Token | Value | Usage |
|---|---|---|
| `--color-lexora` | `#3563E9` | Primary cobalt: buttons, active nav, highlights |
| `--color-lexora-dark` | `#172554` | Dark brand navy (headings accents, selection) |
| `--color-lexora-pressed` | `#2B50C8` | Primary button bottom edge / hover |
| `--color-lexora-soft` | `#EEF3FE` | Active nav pill, icon chips, soft fills |
| `--color-lexora-bg` | `#F8FAFF` | App background, hover washes |
| `--color-lexora-success` / `-soft` | `#22A06B` / `#E4F5EC` | “Mastered”, success progress |
| `--color-lexora-yellow` / `-soft` | `#FFC857` / `#FFF3D6` | “Learning”, streak, “Soon” pills |
| `--color-lexora-error` / `-soft` | `#E45B64` / `#FDECEC` | Error/destructive (reserved; barely used yet) |
| `--color-amber-ink` | `#7A5200` | Dark amber text on yellow tints (“Learning” pill, “Soon” pills) |
| `--color-flame` | `#D98E00` | Flame icon accent (streak) |
| `--color-ink-primary` | `#1B2440` | Main text |
| `--color-ink-secondary` | `#55617A` | Secondary text |
| `--color-ink-muted` | `#66718C` | Captions, table headers |
| `--color-surface` | `#FFFFFF` | Cards, sidebar |
| `--color-border-subtle` | `#E3E9F5` | All hairline borders/dividers |

Example classes: `bg-lexora`, `text-ink-secondary`, `border-border-subtle`,
`bg-lexora-yellow-soft`, `text-lexora-success`.

Resolved in Phase 4: the former arbitrary values `#7A5200` / `#D98E00` are
now the `--color-amber-ink` / `--color-flame` tokens above (`text-amber-ink`,
`text-flame`). No arbitrary hex colours remain in `src/` (grep-verified).

### Typography

- `--font-sans`: **“Plus Jakarta Sans”**, `ui-sans-system, system-ui, …` —
  everything. Headings are extrabold + `tracking-tight`; body is 400/500;
  semibold/bold for emphasis. There is **no serif** anywhere (the editorial
  serif look of one Stitch export was explicitly rejected).
- `--font-mono`: system mono stack — used only for IPA transcriptions,
  dates and tabular numbers (`tabular-nums`).
- Base layer sets body background/colour/font + font smoothing and a cobalt
  `::selection`.

### Shape, shadow, motion

- Corners: `rounded-xl` controls/pills, `rounded-2xl` cards, `rounded-full`
  pills/progress. One shadow only: `--shadow-card`
  (`0 1px 2px rgb(23 37 84/.06), 0 1px 3px rgb(23 37 84/.04)` → `shadow-card`).
- Primary buttons have a chunky `border-b-4 border-lexora-pressed` edge that
  compresses on press (`active:translate-y-0.5 active:border-b-2`) — the
  restrained Duolingo-style tactile feedback.
- Transitions are colour/transform only, `duration-150`; progress fills
  `duration-500`; all disabled under `motion-reduce:`.
- Focus: `focus-visible:ring-2 ring-lexora` (+ `ring-offset-lexora-bg` on
  buttons).
- Layout: sidebar `w-64` sticky on `lg`; below `lg` it becomes a top bar with
  horizontally scrolling nav. Content container `max-w-6xl` centred —
  identical on every page so screens feel like one product.
- **Card restraint:** at most 2–3 surfaces per screen, each functional.
  No stat-card grids, no decorative charts.

### UI primitives (`src/components/ui/`)

- **`Button`** — variants `primary | secondary | ghost`, sizes `sm | md | lg`,
  optional leading Lucide `icon`, extends native button attributes.
  `soon` prop ⇒ force-disabled + amber “Soon” pill + `title="Coming soon"`.
- **`StatusPill`** — `new` cobalt/`Sparkles`, `learning` amber/`GraduationCap`,
  `mastered` green/`BadgeCheck`.
- **`ProgressBar`** — `value` clamped 0–100, tones `primary | success |
  warning`, sizes `sm | md`, optional `%` readout, proper
  `role="progressbar"` ARIA.

---

## 4. Logo and brand identity decisions

- **Logomark (implemented):** a cobalt rounded square (`size-9 rounded-xl
  bg-lexora`) containing a white extrabold **“L”**, followed by the wordmark
  **LEXORA** (extrabold, tight tracking) and a micro-label
  “VOCABULARY LEARNING” (11px, uppercase, muted). Defined inline in
  `Sidebar.tsx` — there is **no separate logo SVG asset yet**.
- **Favicon:** still the stock Vite template icon (`public/favicon.svg`,
  purple bolt) — *outstanding issue*, replace with the Lexora mark.
- **Voice:** neutral and encouraging. Greetings never invent a user name
  (“Welcome back”, not “Good morning, Elena” — the Stitch exports used two
  different fake personas, Elena Vance / Sophia Mercer; both were dropped,
  and there is intentionally **no profile/avatar block** until auth exists).
- **Mascot:** none, by decision. No cartoon imagery anywhere.
- The original Google Stitch exports (single-file HTML, Tailwind v3 CDN,
  Material Symbols, mutually inconsistent navy/serif themes) were used only
  for layout/content structure — **not** copied stylistically.

---

## 5. Project folder structure and important files

```
Lexora/                          ← agent cwd / “project root” for this file
├─ LEXORA_CONTEXT.md             ← this document
├─ package.json, node_modules/   ← STRAY (pre-Phase-0 mistake). Do not use;
│                                  cleanup pending as a separate task.
└─ lexora/                       ← THE APPLICATION (run all npm here)
   ├─ index.html                 ← title “Lexora”, meta description, fonts
   ├─ package.json / package-lock.json
   ├─ vite.config.ts             ← react() + tailwindcss() plugins
   ├─ tsconfig*.json, eslint.config.js
   ├─ public/
   │   ├─ favicon.svg            ← stock Vite icon (TODO: replace)
   │   └─ icons.svg              ← stock template sprite (unused)
   └─ src/
       ├─ main.tsx               ← mounts App, imports index.css
       ├─ index.css              ← Tailwind v4 @import + @theme + base layer
       ├─ App.tsx                ← page state, derives stats, composes pages
       ├─ App.css                ← ⚠️ ORPHANED template CSS, no longer
       │                           imported. Delete in cleanup (see §10).
       ├─ assets/                ← hero.png, react.svg, vite.svg (unused
       │                           template assets, pending cleanup)
       ├─ types/vocabulary.ts    ← all domain types (§2, §8)
       ├─ data/mockVocabulary.ts ← sample dataset + derivation helpers (§8)
       ├─ components/
       │   ├─ ui/                ← Button.tsx · StatusPill.tsx · ProgressBar.tsx
       │   ├─ layout/            ← AppShell.tsx · Sidebar.tsx · PageHeader.tsx
       │   └─ dashboard/         ← WordInFocus.tsx · TodayStrip.tsx ·
       │                           PracticePreview.tsx
       │   └─ vocabulary/          ← VocabSummary.tsx · VocabToolbar.tsx ·
       │                           VocabTable.tsx · Pagination.tsx
       ├─ utils/                 ← pronounce.ts · highlightTerm.tsx (shared)
       └─ pages/                 ← DashboardPage.tsx · VocabularyPage.tsx ·
                                   PlaceholderPage.tsx
```

Important: `src/App.css` and `src/assets/*` are leftovers from the Vite
template. `App.tsx` no longer imports `App.css`; deleting them was
permission-guarded during Phases 1–2, so they remain as a cleanup task.

---

## 6. Implementation history

### Phase 0 — Foundation ✅

- Installed inside `lexora/` only: `tailwindcss` + `@tailwindcss/vite`
  (`^4.3.5`, devDependencies) and `lucide-react` (`^1.91.0`, dependencies).
  Fixed the broken state where Tailwind was only installed in the outer
  folder. `vite.config.ts` already had the correct plugins — unchanged.
- Completed `src/index.css` (`@import "tailwindcss"` + full `@theme` token
  set in §3 + base layer) and `index.html` (title `Lexora`, meta
  description, Plus Jakarta Sans links).
- Build: ✅ pass (CSS 8.65 kB · JS 221.91 kB).

### Phase 1 — Types, data, UI primitives, shell, navigation ✅

- `types/vocabulary.ts`, `data/mockVocabulary.ts` (see §8).
- UI primitives `Button`, `StatusPill`, `ProgressBar`; layout `AppShell`,
  `Sidebar`, `PageHeader`.
- Navigation via `PageKey` state in `App.tsx`; Dashboard and Vocabulary
  pages existed as labelled stubs; Collections / Practice Centre /
  Learning Progress routed to `PlaceholderPage`.
- Build ✅ (CSS 21.06 kB · JS 245.66 kB), ESLint ✅.

### Phase 2 — Dashboard ✅

- `WordInFocus`: featured word *equivocal* with pronunciation
  (`speechSynthesis`, en-GB, ~0.9 rate; button disabled if the API is
  unavailable), highlighted example sentence, collocations, synonyms,
  “Don’t confuse with *vague*”, mastery bar (78%).
- `TodayStrip`: streak (4-day), studied 6 of 7 days, due 4, mastered 6/16,
  average mastery 62%, mastered-words progress (38%).
- `PracticePreview`: the 3 sample scenarios with disabled “Start · Soon”
  buttons under a “Coming soon” label.
- Header actions **Save Word** and **Begin Review (4)** are disabled “Soon”
  buttons (the flows don’t exist yet).
- Build ✅ (CSS 24.78 kB · JS 254.91 kB), ESLint ✅. Rendered output was also
  verified in the browser via accessibility snapshot at `localhost:5173`
  (correct derived figures, no console errors; screenshots were
  permission-denied, so no pixel comparison was made).

### Phase 3 — My Vocabulary ✅

- `VocabSummary`: slim inline strip (Total / New / Learning / Mastered from
  derived stats) + mastered-progress bar — not stat cards.
- `VocabToolbar`: search (term/definition/phonetic, ⌘K/Ctrl+K focuses the
  input — wired, not decorative), collection select, sort select
  (date newest / A–Z / mastery high→low), status tabs with counts derived
  after search+collection filtering, “Showing X of Y entries” (`aria-live`).
- `VocabTable`: Word / Pronunciation / POS (`adj.`/`adv.` abbreviations) /
  Definition (2-line clamp) / Collection chip / `StatusPill` / Added date
  (`en-GB` format) / Actions. Only real actions: pronunciation
  (`utils/pronounce`) and expand — the expanded panel shows the highlighted
  example, synonyms, confusing-with note, collocations, mastery bar and
  due/not-due state. Secondary columns hide on small screens; table scrolls
  horizontally. Empty state offers a working “Clear filters”.
- `Pagination`: real, 8 per page, compact ellipsis logic, disabled at ends.
- `VocabularyPage` owns all filter state and derives
  searched → status-counts → status-filtered → sorted → paged lists with
  `useMemo`; any filter change resets page and expansion. **Add Word** and
  **Import Words** are disabled “Soon” buttons.
- Shared `utils/pronounce.ts` + `utils/highlightTerm.tsx` extracted from
  `WordInFocus` (Dashboard behaviour unchanged, verified by snapshot).
- Build ✅ (CSS 29.26 kB · JS 269.65 kB), ESLint ✅. Browser click-through
  to the Vocabulary page was permission-denied, so rendering was verified
  only via module loading (all vocabulary modules served 200, no console
  errors) plus the post-refactor Dashboard snapshot.

### Phase 4 — Polish & cleanup ✅ (orphan deletions then completed on approval)

- **Browser check:** Dashboard re-verified by text/accessibility snapshot
  (sane bounding boxes, no console errors) before and after the changes.
  Screenshots remain permission-denied in this tooling, and navigating to
  My Vocabulary inside the preview tab still fails (locator click times out
  waiting for the sidebar button to be “stable”; JS/keyboard activation is
  permission-denied and was not bypassed) — so the Vocabulary page is
  verified by code review + build, **not** yet by eye in-browser. Please
  click through it manually once.
- **Fixes:** `Button` — `title` is now destructured explicitly (the trailing
  `{...rest}` spread previously overrode the “Coming soon” title on `soon`
  buttons) and the redundant `aria-disabled` was removed. `VocabToolbar` —
  search hint changed `⌘K` → `Ctrl K` (handler still accepts ⌘/Ctrl; input
  right padding widened so the longer hint fits). `VocabularyPage` — added
  an sr-only `<h2>` inside the workspace section for heading hierarchy.
- **Tokens:** `--color-amber-ink` (`#7A5200`) and `--color-flame` (`#D98E00`)
  added to `@theme`; all 7 arbitrary-colour usages replaced across
  `Button`, `StatusPill`, `Sidebar`, `TodayStrip`, `PracticePreview`,
  `VocabTable`, `PlaceholderPage`.
- **Favicon:** stock Vite bolt replaced with a clean Lexora mark — cobalt
  rounded square with a white geometric “L” (`lexora/public/favicon.svg`).
- **Deletions:** the Phase 4 delete attempt was permission-denied, but the
  user then explicitly approved the exact list and it was executed:
  `lexora/src/App.css`, `lexora/src/assets/hero.png`, `react.svg`,
  `vite.svg`, `lexora/public/icons.svg`, `lexora/vite-dev.log` and the
  emptied `lexora/src/assets/` folder are **gone** (verified on disk;
  grep finds zero remaining references). Rebuild after deletion ✅
  (CSS 28.85 kB — smaller without the template CSS — JS 269.69 kB), ESLint ✅.
- **Git:** initialised at the **outer project root** `Lexora/` on branch
  `main` (`LEXORA_CONTEXT.md` + `.gitignore` + `lexora/` untracked; **no
  commit made** — none was instructed). New root `.gitignore` ignores
  `node_modules/`, `dist/`, `*.log` and the stray root `/package.json` +
  `/package-lock.json` (anchored); the existing `lexora/.gitignore` is kept.
  Verified with `git status` / `git check-ignore`.
- Build ✅ (CSS 29.32 kB · JS 269.69 kB), ESLint ✅ 0 warnings.

### Phase 5 — Review flow ✅

- **State lifted:** `App` now owns `words` via `useState(sampleWords)`;
  stats/featured word are derived from state each render. Ratings update
  mastery live across Dashboard/Vocabulary. Still nothing persists across
  reload (sample-data caveat, stated in the UI completion screen).
- `ReviewPage` (`src/pages/ReviewPage.tsx`): entered from Dashboard
  “Begin Review (n)” (no longer a Soon button; disabled plainly at 0 due).
  Queue = due words snapshotted on mount (`useState` initializer of ids),
  so clearing a due flag mid-session never disturbs order. Card flow:
  term/phonetic/POS + pronunciation → “Reveal meaning” → definition +
  highlighted example + mastery bar → self-rate **Again −15 / Good +10 /
  Easy +20** (`reviewRatingDeltas` + pure `applyReviewRating` in
  `mockVocabulary.ts`; clamp 0–100; reaching 80+ clears `dueForReview`).
- `ReviewRating` type added to `types/vocabulary.ts`; `PageKey` gained
  `'review'` (no sidebar item; `badgeFor` default covers it).
  `getFeaturedWord(words)` now takes the word list.
- Completion screen: per-rating counts, before→after mastery per word,
  “Back to Dashboard”. Exit keeps ratings already applied.
- Build ✅ (CSS 30.54 kB · JS 277.61 kB), ESLint ✅. Browser: user drove
  the running preview into the review session (Word 1 of 4,
  “perspicacious”, Reveal shown) — entry flow human-verified; automated
  clicks remain tooling-blocked.
- **Superseded by Phase 6:** the percentage deltas and boolean
  `dueForReview` were replaced entirely (user tested Phase 5 and found it
  quiz-like). Kept here as history; rollback point is commit `5b4f1a3`.

### Phase 6 — Anki-inspired spaced-repetition redesign ✅

- **Why:** user tested Phase 5 and rejected percentage-based ratings.
  Approved redesign: flashcard-first recall with four self-ratings
  (Again/Hard/Good/Easy), real scheduling (due dates, intervals, ease),
  explicit card states. Simplified SM-2 (not FSRS — deferred; the
  scheduler module boundary allows a later swap). No persistence/backend
  this phase; in-memory only, reset on reload (stated in the UI).
- **Pure scheduler** `src/lib/reviewScheduler.ts` (+ types in
  `src/types/review.ts`): no React, no clock reads — every function takes
  injected `now`; ISO timestamps; exact-ms day math; no mutation.
  Exports: `createReviewSchedule`, `previewRatings`, `applyRating(wordId,
  schedule, rating, now)` → `{ schedule, log }`, `isDue`,
  `buildReviewQueue`, `getMasteryPercent`, `getCardStatus`,
  `formatIntervalLabel`, `cardStateLabel`. Preview and apply share one
  internal `transition`, so previewed intervals always equal applied ones.
- **Algorithm:** 10-minute learning step; new-card graduation Hard/Good
  1d, Easy 4d; review Hard `round(I×1.2)`, Good `round(I×EF)`, Easy
  `round(I×EF×1.3)`; relearning graduation 50%/80%/100% of retained
  interval (mins 1d/1d/4d). Ease start 2.5, clamp 1.3–2.8 (Hard −0.15,
  lapse −0.2, Easy +0.15); interval cap 365d. States `new | learning |
  review | relearning` are distinct (relearning retains its interval +
  lapse count; never conflated with new).
- **Derived display metric:** `getMasteryPercent(schedule)` — new 0,
  learning 15, relearning 35, review `clamp(round(35 + 55·I/(I+20) +
  min(10, reps·2)), 0, 99)`. Labelled “Review progress” /
  “Memory strength estimate” — explicitly *not* objective mastery, and
  never feeds scheduling. `getCardStatus`: new / mastered (≥80) / learning.
- **Tests:** dev-only `vitest` added (`npm test`, 45 tests across
  `reviewScheduler`, `reviewRatings`, `formatDateTime`, `persistence`,
  `practice` suites and `useReviewSession` hook tests): all 16 state×rating
  transitions with exact intervals/ease/due offsets, ease/interval
  clamps, due inclusivity, preview≡apply + no-mutation, queue order,
  Again step due-times, mastery formula points, schedule-invariant
  rejection, rating-key mapping, shared date formatting. All pass.
- **Session hook** `src/hooks/useReviewSession.ts`: snapshots targeted
  set at start (due by dueAt, then new by addedAt); progress = unique
  completed vs targeted, attempts tracked separately; Again never
  completes — card held on its 10-min step, re-inserted only when due
  (re-evaluated at rating transitions, no polling); session completes
  when no displayable cards remain and reports held cards. Keyboard:
  Space/Enter reveal (native button activation preserved), 1–4 rate.
- **Components** `src/components/review/`: `Flashcard` (front recall;
  back = definition/example/synonyms/collocations/confusion note, raw
  scheduling numbers in collapsed “Scheduling details”), `RatingBar`
  (four ratings with live interval previews + key hints), `SessionSummary`
  (elapsed, completed vs targeted, attempts, first-attempt recall, pass
  rate, new learned, lapses, matured, held cards, attempt list).
  `ReviewPage` rewritten as a thin shell over the hook. Subtle
  `--animate-card-in` token in `index.css` (`motion-reduce:animate-none`).
- **Integration:** `App` owns `words` (each embeds a `ReviewSchedule`).
  The scheduler returns a log draft with every rating's outcome, but no
  central history is collected yet — collecting it (with an `id`) is
  part of the persistence phase (schedule→per-user `review_state`,
  log→`review_log` when Supabase arrives); an earlier write-only
  history state was removed in the hardening pass. `handleReviewWord`
  applies via scheduler and returns the outcome. `getVocabularyStats(words, now)` gained
  `sessionCount` (due + new) alongside separate `dueCount`/`newCount`.
- **Consumers migrated** off `mastery`/`dueForReview`/`getMasteryStatus`/
  `applyReviewRating` (all deleted): Dashboard subtitle + Begin Review
  count (`sessionCount`, due/new still itemised), `WordInFocus`
  (“Memory strength estimate”), `TodayStrip` (“Avg. memory strength”),
  `VocabTable` (status pill, “Review progress” bar, next-review text,
  state·interval·ease line), `VocabularyPage` status counts + sort by
  derived percent, toolbar sort label “Review progress (High to Low)”.
  Seed schedules in `mockVocabulary.ts` are relative to page load so the
  demo always has 4 due + 3 new.
- **Verification:** `npm test` ✅ 45/45; build ✅ (CSS 34.47 kB · JS
  324.13 kB); ESLint ✅. Browser (text snapshots): Dashboard “4 due +
  3 new”, Begin Review (7), equivocal estimate 64%; session front/back
  with correct previews (advocate 10m/4d/7d/9d; equivocal 10m/14d/29d/38d;
  new card 10m/1d/1d/4d); Again held a card without completing it;
  completed session summary showed 3/4, 4 attempts, 75% first-attempt
  recall, 2 new learned, 1 matured, held card with due time; Vocabulary
  detail showed next-review date + interval/ease. Committed together
  with the hardening pass (see §12). Rollback point `5b4f1a3`.

---

## 7. Important technical decisions and conventions

1. **Tailwind v4 is CSS-first.** Theme = `@theme` tokens in `index.css`.
   Never reintroduce `tailwind.config.js` or the CDN play script.
2. **TypeScript is strict in ways that bite:**
   `verbatimModuleSyntax` ⇒ type-only imports **must** use `import type`;
   `noUnusedLocals/noUnusedParameters` ⇒ no dead imports;
   `erasableSyntaxOnly` ⇒ **no enums, no parameter properties** — union
   string types instead (e.g. `MasteryStatus`).
3. **Mastery status is derived, never stored** (§8) so pills/counts/tabs
   cannot disagree with percentages.
4. **All statistics are derived** by helpers in `data/mockVocabulary.ts`
   (`getVocabularyStats`, `getStreakDays`, `getCollectionById`,
   `getFeaturedWord`); status/percent derivation lives in the pure
   scheduler (`getCardStatus`, `getMasteryPercent`, §6 Phase 6).
   Components receive numbers via
   props. Never hardcode counts (the Stitch exports’ 418/486 contradictions
   are the cautionary tale).
5. **No fake functionality.** Unbuilt actions use `Button soon` (disabled +
   “Soon” pill + tooltip) or the `PlaceholderPage`. Real functionality only:
   navigation, and `speechSynthesis` pronunciation.
6. **Lucide icons directly**, no wrapper component. Size convention: 19px
   sidebar nav, 18px button (`md`), 13px inside pills, `strokeWidth`
   2–2.5 (2.5 for active nav). Icons are `aria-hidden="true"`.
7. **Component conventions:** PascalCase file per component in the matching
   folder (`ui/`, `layout/`, `dashboard/`, next `vocabulary/`); named
   `export interface XProps` beside each component; function components;
   props are typed — avoid `any`.
8. **One `PageKey` source of truth** in `Sidebar.tsx`:
   `'dashboard' | 'vocabulary' | 'collections' | 'practice' | 'progress' | 'review'`
   (`'review'` has no sidebar item; it is reached from Begin Review).
9. **Styling:** prefer design tokens over arbitrary values; the exceptions
   noted in §3 (`#7A5200`, `#D98E00`) should be tokenised when next touched.
   Flat colour only — no gradients/glassmorphism.
10. **Verification gate for every phase:** `npm run build` **and**
    `npm run lint` from `lexora/` must pass before reporting the phase done.
    Run commands from `lexora/`, never the outer folder.

---

## 8. Sample data and derived statistics

File: `src/data/mockVocabulary.ts` — clearly commented as placeholder data
to be replaced by a Supabase data layer with identical shapes later.

### Contents

- **Collections (3):** Executive Communication (6 words),
  Academic Synthesis (5), Policy & Diplomacy (5).
- **Words (16):** perspicacious, equivocal, ostensibly, reconcile, laconic,
  meticulous, pragmatic, resolute, eloquent, advocate, ambivalent,
  corroborate, diverge, nuance, sustain, tentative. Every word has `term`,
  IPA `phonetic`, `partOfSpeech`, `definition`, `exampleSentence`,
  `synonyms[]`, `collocations[]`, optional `confusingWith {term, note}`,
  `collectionId`, embedded `schedule` (Phase 6 `ReviewSchedule`, seeded
  relative to page load), ISO `addedAt` (2026-11-29 … 2026-12-14).
- **Featured word:** `featuredWordId = 'equivocal'` (interval 12d, due;
  memory-strength estimate 64%).
- **Practice scenarios (3):** Executive Briefing: Hedging & Precision
  (scenario-quiz, 6 min), Academic Critique & Synthesis (word-arrangement,
  4 min), Client Negotiation & Diplomacy (scenario-quiz, 5 min).
  `practiceKindLabels` maps kind → display label.
- **Weekly activity (7 days, Mon…Sun, last = today):** minutes
  32/48/0/40/28/18/22, completed except Wednesday.

### Derivation rules (exact)

- Status/percent are derived from each word's `schedule` by the pure
  scheduler (§6 Phase 6): `getCardStatus` → `new` if state `new`,
  `mastered` if `getMasteryPercent ≥ 80`, else `learning`.
- `getVocabularyStats(words, now)` → `{ totalWords, newCount,
  learningCount, masteredCount, dueCount, sessionCount, masteredRate
  (0–1), averageMastery (rounded mean estimate) }`. Seed values:
  **total 16 · new 3** (laconic, nuance, tentative) · **learning 7**
  (perspicacious, equivocal, resolute, advocate, ambivalent, diverge,
  sustain) · **mastered 6** (ostensibly, reconcile, meticulous,
  pragmatic, eloquent, corroborate) · **due 4** (perspicacious,
  equivocal, advocate, diverge) · **session 7** (due + new) ·
  **masteredRate 6/16 ≈ 38% · averageMastery 56%**.
- `getStreakDays(days)`: consecutive `completed` days counting backwards
  from the last entry → currently **4** (Thu–Sun; Wed breaks the run).
  Completed days this week = **6 of 7**.
- `getFeaturedWord()` throws if `featuredWordId` is missing from the data
  (guards against inconsistent edits to the sample file).

---

## 9. Build and lint results

All commands run from `lexora/`:

| Phase | `npm run build` (`tsc -b && vite build`) | `npm run lint` (ESLint) |
|---|---|---|
| Phase 0 | ✅ Pass — CSS 8.65 kB, JS 221.91 kB, 381 ms | — (not run) |
| Phase 1 | ✅ Pass — CSS 21.06 kB, JS 245.66 kB | ✅ Pass, 0 warnings |
| Phase 2 | ✅ Pass — CSS 24.78 kB, JS 254.91 kB | ✅ Pass, 0 warnings |
| Phase 3 | ✅ Pass — CSS 29.26 kB, JS 269.65 kB | ✅ Pass, 0 warnings |
| Phase 4 | ✅ Pass — CSS 29.32 kB, JS 269.69 kB | ✅ Pass, 0 warnings |
| Phase 5 | ✅ Pass — CSS 30.54 kB, JS 277.61 kB | ✅ Pass, 0 warnings |
| Phase 6 + post-slice | ✅ Pass — CSS 34.47 kB, JS 324.13 kB; `npm test` ✅ 45/45 (Vitest) | ✅ Pass, 0 warnings |

Phase 2 was additionally smoke-tested in a real browser (dev server on
`localhost:5173`): correct title, zero console errors, all derived figures
rendered as in §8. Screenshot capture was permission-denied, so no pixel
comparison against the Stitch designs has been made. Phase 4 additionally
re-snapshotted the Dashboard after its changes (identical structure, HMR
clean); the Vocabulary page could not be click-verified in the preview
tooling (see §6 Phase 4).

---

## 10. Outstanding issues & unfinished features

**Known leftovers / cleanup debt**

1. ~~Orphaned template files still on disk~~ ✅ Deleted on explicit user
   approval: `lexora/src/App.css`, `lexora/src/assets/hero.png`,
   `lexora/src/assets/react.svg`, `lexora/src/assets/vite.svg`,
   `lexora/public/icons.svg`, and the emptied `lexora/src/assets/` folder.
   Verified gone; zero references remain; build + lint pass after deletion.
2. ~~`lexora/vite-dev.log` — stray log~~ ✅ Deleted with item 1 on explicit
   approval (it was also gitignored via `*.log`).
   (A dev server may already be running on `localhost:5173`, PID-locked by
   Vite — don't start a second one on the same port without `--bypass-lock`.)
3. ~~`public/favicon.svg` is still the stock Vite template icon~~ ✅ Done in
   Phase 4 — cobalt rounded square + white geometric “L”.
4. Outer folder (`Lexora/package.json`, `Lexora/node_modules/`) is stray
   scaffolding from before Phase 0. Since Phase 4 it is gitignored (root
   `.gitignore` anchors `/package.json` + `/package-lock.json`);
   physically removing it remains a **separate pending task**; the app must
   not be moved there.
5. **Git done:** initialised at the outer root `Lexora/` in Phase 4;
   root `.gitignore` created (incl. `.env*` + `!.env.example`) and the
   existing `lexora/.gitignore` kept. First commit `702e24b` created and
   pushed to `origin/main` (`github.com/dunsimiolu-png/Lexora`).
6. ~~Arbitrary-value colours `#7A5200` / `#D98E00`~~ ✅ Done in Phase 4 —
   now `--color-amber-ink` / `--color-flame` tokens; zero arbitrary hex
   colours remain in `src/`.

**Unfinished features (all disabled or placeholder — none are broken, none
pretend to work)**

- Save Word, scenario “Start”, Add Word, Import Words. (Begin Review is
  real since Phase 5; flashcard/SM-2 scheduling since Phase 6.)
- Collections / Practice Centre / Learning Progress pages (Coming Soon).
- Vocabulary workspace scope limits (by design): one word expanded at a
  time, 8 words per page, search covers term/definition/phonetic only,
  one collection per word, no editing/deleting.
- Any persistence: all state is in-memory sample data. Review schedules
  persisted locally (localStorage `lexora:v1`: words, collections,
  review log) and survive reloads on this device; a “Reset demo data”
  control on Learning Progress restores the seeds.
- Pronunciation depends on `speechSynthesis`; where unsupported the button
  renders disabled with an explanatory tooltip. Audio quality varies by OS.

**Known bugs:** none known. Build and lint are clean at every phase gate.

---

## 11. Remaining development roadmap

Phases 0–2 are done. The remaining approved sequence:

- **Phase 3 — My Vocabulary** ✅ (§12):
  summary strip + searchable/filterable/sortable word table with working
  client-side filtering over the sample data, expandable word detail,
  real pagination, disabled “Soon” Add/Import actions.
- **Phase 4 — Polish & cleanup** ✅ (§12): tokenised colours, new favicon,
  small a11y fixes, Git initialised at the outer root, and the orphaned
  template files deleted on approval (§10 items 1–2). First commit
  (`702e24b`) and push to GitHub `origin/main` completed. In-browser visual
  check of My Vocabulary still needs a manual click-through (preview
  tooling limits, §6) — or spot-check during Phase 5.
- **Phase 5 — Review flow** ✅ (§6): session over due words with
  self-ratings updating mastery live; word state lifted into `App`.
  (Its percentage model was then replaced — see Phase 6.)
- **Phase 6 — SM-2 spaced-repetition redesign** ✅ (§6): pure scheduler
  + flashcard session (Again/Hard/Good/Easy, learning steps, derived
  memory-strength estimate), Vitest coverage, Dashboard/Vocabulary
  migrated. Committed (see §12).
- **Post-Phase-6 slice** ✅ (§12): local persistence, word detail page,
  Add Word flow, real Collections (create/delete), Practice Centre
  (multiple-choice / type-the-word / fill-the-blank), Learning Progress
  analytics from the review log, error boundary, hook tests.
- **Later (not yet built):** sentence-building exercises and
  sentence-writing with feedback, Import Words, Save Word, collection
  rename/edit, Supabase auth + database replacing local storage (schema
  drafted in `lexora/supabase/schema.sql`; needs the owner's Supabase
  project keys in `lexora/.env.local`), Premium gating and AI features.

---

## 12. Phase 6 complete and committed; post-slice shipped; next: Supabase wiring (needs project keys)

**Implemented:** `VocabularyPage` is now the real Phase-3 workspace
(summary strip + toolbar + table + pagination) reusing the Phase-1/2
primitives and the sample dataset. No new dependencies; no backend;
counts remain derived (§8). Behaviour is summarised at the end of §6.

Implemented components (`src/components/vocabulary/`, mirroring `dashboard/`):

- `VocabSummary` — one slim inline strip: Total / New / Learning / Mastered
  (derived) + mastered-progress bar. **Not** four stat cards.
- `VocabToolbar` — search input (matches term, definition, phonetic),
  collection `<select>` (All + the 3 collections), sort `<select>`
  (date added newest, A–Z, mastery), status tabs
  All/New/Learning/Mastered with derived counts, “Showing X of Y” label.
- `VocabTable` — Stitch columns: Word, Pronunciation (IPA, mono), POS,
  Short Definition, Collection chip, Status pill (`StatusPill`), Added
  date, Actions. Actions are only real ones: pronunciation button
  (`speechSynthesis`, same behaviour as `WordInFocus`) and an expand
  toggle revealing example sentence, synonyms, collocations,
  confusing-with note and mastery bar for that word. No fake “more
  actions” menu.
- Pagination footer — real, over the filtered results (8 per page as in
  the Stitch design), with an honest empty state (“No words match…”) and
  a working clear-filters action.
- `VocabularyPage` owns filter state (`query`, `status`, `collectionId`,
  `sort`, `page`, expanded word) and derives the visible list with
  `useMemo`; changing any filter resets to page 1. Header keeps disabled
  “Soon” **Add Word** (primary) and **Import Words** (secondary) buttons.
- Responsive: table scrolls horizontally on small screens with secondary
  columns hidden; summary strip wraps.

**Phase 4 implemented:** design tokens for the two amber colours
(`--color-amber-ink`, `--color-flame`; no arbitrary hex left in `src/`), a
Lexora favicon (cobalt rounded square + white “L”), `Button` title-prop fix,
`Ctrl K` search hint, sr-only workspace `<h2>`, and Git initialised at the
outer root (`main`, uncommitted; root `.gitignore` added, `lexora/.gitignore`
kept). Build ✅ CSS 29.32 kB · JS 269.69 kB; ESLint ✅. Behaviour detail is in
§6 “Phase 4”.

**Cleanup deletions done:** on explicit approval the orphan list from §10
items 1–2 (`src/App.css`, `src/assets/hero.png`, `react.svg`, `vite.svg`,
`public/icons.svg`, `vite-dev.log`, emptied `src/assets/`) was deleted and
verified gone with a clean rebuild (CSS 28.85 kB · JS 269.69 kB) and lint.

**Git done:** root `.gitignore` gained `.env*` + `!.env.example`; first
commit `702e24b` (“Initial commit: Lexora vocabulary app (Dashboard +
My Vocabulary)”, 36 files) created on `main` and pushed to
`origin/main` at `github.com/dunsimiolu-png/Lexora`.

**Phase 5 implemented:** the review flow (see §6 “Phase 5”) — due-word
session with Again/Good/Easy self-ratings updating mastery live in App
state; Dashboard “Begin Review” is real. Build ✅ CSS 30.54 kB ·
JS 277.61 kB; ESLint ✅. (Commit `5b4f1a3`, pushed — the Phase 6 rollback
point.)

**Phase 6 implemented:** the Anki-inspired redesign replacing Phase 5's
percentage model (see §6 “Phase 6”) — pure SM-2-style scheduler with
injected `now`, flashcard session with learning steps, derived
memory-strength estimate, Vitest suite (26 tests then; 45 after the
post-slice), Dashboard/Vocabulary migrated. Tests ✅, build ✅ (CSS
32.74 kB · JS 293.55 kB at Phase 6), ESLint ✅;
browser-verified via text snapshots (Dashboard counts, previews, held
Again card, session summary, Vocabulary detail). Committed on
approval; not pushed.

**Phase 6 hardening (acceptance-review pass, same commit):** scheduler boundary
invariants (`assertScheduleInvariants` in `reviewScheduler.ts`, enforced
in `createReviewSchedule`/`previewRatings`/`applyRating` — fail-fast on
invalid state/interval/due/ease combos instead of silent defaults;
display readers stay non-throwing), graduation transition simplified
(`repetitions = 1` is invariant for new/learning; Easy reuses
`graduate()`), one shared `utils/formatDateTime.ts` replacing four
per-component `Intl.DateTimeFormat` copies, rating↔key mapping unified
in `lib/reviewRatings.ts` (`RATING_KEYS`/`RATING_BY_KEY`, consumed by
`RatingBar` hints and the session keyboard handler), one `now` sampled
per render in `App`/`VocabTable`/`Flashcard`, and removal of the
write-only review-history state in `App` (the scheduler's log draft
remains the history record for the future persistence phase). Tests ✅
26/26 at that point (added invariant, formatter and rating-mapping
suites); build ✅;
ESLint ✅; browser smoke ✅ (Dashboard, Vocabulary, flashcard + rating
previews render on seed data with no invariant throws).

**Post-Phase-6 slice (same commit as this note):** local persistence
(`src/lib/persistence.ts`, localStorage `lexora:v1` — words incl.
schedules, collections, review log; fail-safe load with seed fallback;
versioned), real Collections page (create/delete with word
reassignment), Practice Centre (`src/lib/practice.ts` + page: multiple
choice, type-the-word, fill-the-blank; practice never touches
schedules), word detail page (term click) and Add Word dialog,
Learning Progress derived from schedules + review log (incl. reset
demo data), `ErrorBoundary` around page content, and hook tests
(`useReviewSession.test.tsx`, jsdom + Testing Library devDeps).
Supabase schema drafted at `lexora/supabase/schema.sql` with RLS;
wiring awaits the owner's project URL/anon key (`.env.example`).
Tests ✅ 45/45, build ✅, ESLint ✅, browser-verified live (persisted
rating survives reload, add-word → detail, collection create/delete,
all three practice modes, progress stats, reset).

**Next:** Supabase wiring once project keys are provided (auth +
replace local adapter; schema ready). Still out of scope until
approved: router, FSRS, Premium/AI. Import Words and Save Word remain
“Soon” placeholders.
