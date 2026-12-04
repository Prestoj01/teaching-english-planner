# Agent notes

Notes from the daily code-improvement agent (Claude, run on a schedule for Preston).
Each run adds a dated entry. The newest date is how the agent picks which repo to work on next.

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
