# Agent notes

Notes from the daily code-improvement agent (Claude, run on a schedule for Preston).
Each run adds a dated entry. The newest date is how the agent picks which repo to work on next.

## 2026-12-16

Checks run before pushing: `npm ci`, `npm run lint`, `npm test` (68 → 79 tests), `npm run build`,
and a headless-Chromium pass over the built site (`vite preview`): plan, library, settings and about pages render
with no console errors, plus a scenario for each change below (decimal minutes then reload, a damaged lesson in
storage, classroom timer with a fake clock, chime context tracking, a blocked lazy chunk then a retry, no
CompressionStream, print without afterprint).

Changes:
- Data loss fix: typing a decimal (e.g. 2.5) into a stage's minutes saved a non-integer, which fails `StageSchema`.
  On the next visit `loadPlans` returned `[]` and the save effect wrote `[]` over the whole library. The input now
  goes through `wholeMinutes` (whole number, 0 or more).
- `loadPlans` parses lessons one at a time: readable ones load, damaged ones are copied to
  `esl-planner:plans:unreadable` instead of being erased by the next save.
- Classroom mode: the main button says Resume (not Start) after time is up and paused (`started` flag); a
  0-minute stage no longer gives a NaN progress width (`stageProgress`).
- Chime: one AudioContext is opened on the Start press (a user gesture) and reused, so browsers don't keep it
  suspended; closed on exit.
- `retryableLazy` replaces `lazy()` for ClassroomMode and Handouts: after a failed download, dismissing the note
  lets the next open fetch the chunk again (checked: Chromium re-fetches a failed dynamic import).
- Share link: if `encodeShare` fails (no CompressionStream in older browsers) a note says so instead of nothing happening.
- Handouts: the `print-handouts` class is removed when the panel closes, since some browsers never fire
  `afterprint` and the class hides `.app` in print.

Ideas for later:
- The set-aside lessons in `esl-planner:plans:unreadable` are only reachable from devtools. A "Download unreadable
  lessons" link in My lessons (shown only when the key exists) would let a teacher recover them.
- Opening a share link in a browser without DecompressionStream says the link is "damaged"; it could say the
  browser is too old instead.
- Library card dates show day and month only; lessons from an earlier year are ambiguous, and an imported
  `updatedAt` that isn't a date shows "Invalid Date".
- Classroom mode still has no component tests (needs a DOM library such as happy-dom: propose first).

## 2026-12-10

Checks run before pushing: `npm ci`, `npm run lint`, `npm test` (59 → 68 tests), `npm run build`,
and a headless-Chromium pass over the built site (`vite preview`): plan, library, settings and about pages render
with no console errors, plus a scenario for each change below (blocked storage, 5 MB+ file, overlapping backup,
blank topic, oversized share link, a ClassroomMode chunk that fails to download).

Changes:
- Settings: `onSave` now returns whether storage accepted the write; a refused save shows "Not saved…" instead of "Saved".
- Library import: files over 5 MB are refused before reading (`MAX_IMPORT_BYTES`, also checked in `parseImport`),
  and failed imports use the red error style with `role="alert"` instead of the green confirm style.
- Library import: if a backup contains lessons already in the library (same id), a confirm asks whether to replace
  them; Cancel keeps the saved versions and imports only new ones (`splitImport` in storage.ts).
- Lesson form: `validateRequest` returns the failing `field`; that input gets `aria-invalid`, `aria-describedby`
  pointing at the message, a red border, and focus. Note: class size and length also have native `min`/`max`, so
  "Generate plan" (a submit button) shows the browser's own bubble for those; the app's check covers "Generate with AI".
- Share links: decoding stops once the JSON passes 1 MB (`MAX_SHARE_JSON_BYTES`), so a short crafted link can't
  decompress into hundreds of MB.
- Classroom mode and Handouts are lazy chunks; a failed download used to unmount the whole app (no error boundary).
  `LoadBoundary` now shows a note and keeps the plan on screen.

Ideas for later:
- `lazy()` caches a failed import, so after a chunk fails the button keeps failing until reload. A retrying
  loader (re-calling `import()` on the next open) would recover once the connection is back.
- In classroom mode, after time is up and paused, the main button says "Start" but continues counting overtime;
  "Resume" or resetting the stage might be clearer.
- The chime's AudioContext is created from a timer, not a click; some browsers keep it suspended. Creating it on
  the first Start press would make the chime more reliable.
- Classroom mode still has no component tests (needs a DOM library such as happy-dom: propose first).

## 2026-12-04

Checks run before pushing: `npm ci`, `npm run lint`, `npm test` (47 → 59 tests), `npm run build`,
and a headless-Chromium pass over the built site (`vite preview`): plan, library, settings and about pages,
generate → save → library, plus a scenario for each change below. No console errors.

Changes:
- Storage: `savePlans` / `saveSettings` no longer throw when localStorage is full or blocked. Before, the
  throw happened inside an effect and blanked the whole app; now a red-pen note suggests exporting a backup.
  `ErrorNote` gained an optional `hint` prop (pass `null` for non-AI errors).
- Settings: `loadSettings` keeps only valid values, so a model removed from `AI_MODELS` falls back to the default.
- AI: the lazily loaded `claudeGenerator` chunk is imported inside the try, so a failed download (offline,
  or an old tab after a deploy) shows an error instead of a skeleton that spins forever.
- Form: plain-language messages for lesson length and class size (validation rules unchanged, so stored and
  shared plans still parse), and a topic of only spaces is rejected. `validateRequest` is exported for tests.
- Library: the search box has an accessible name; the no-results state quotes the search and has a
  "Clear search and filters" button.
- Classroom mode: the screen wake lock is requested again when the tab becomes visible (browsers drop it
  when the tab is hidden), and a late-arriving lock is released after closing.
- Downloads: the blob URL is revoked a second after `click()` instead of straight away (Safari could cancel it).

Ideas for later:
- Settings shows "Saved" even if storage refused the write; it could show the failure inline too.
- Library import replaces plans with the same id without asking; a "replace N existing lessons?" confirm
  would protect edits made since the backup.
- Imported backup files have no size check; a very large file could freeze the tab while parsing.
- The lesson form's error is a single message; marking the offending field with `aria-invalid` and
  `aria-describedby` would help screen-reader users.
- Classroom mode has no component tests (vitest runs in Node without a DOM). Adding jsdom or happy-dom
  would be a new dev dependency, so propose it first.
