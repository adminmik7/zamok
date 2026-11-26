# Editor draft survives lock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep unsaved editor fields across phone lock / app background and restore them after unlock.

**Architecture:** An encrypted draft is written to a separate Preferences key whenever the app backgrounds or locks, before `Vault.lock()` drops the key. After unlock, `main.js` reads the draft and reopens the editor with its fields. The draft is removed on Save, confirmed Cancel, Delete, and `resetAll()`.

**Tech Stack:** Vanilla JS, Capacitor Preferences with localStorage fallback, AES-GCM via `src/core/crypto.js`, Vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-11-25-editor-draft-design.md`

## Global Constraints

- No comments in application code.
- No new dependencies.
- Russian UI copy; existing editor guard and lock policy stay unchanged.
- Do not install on a phone or publish to GitHub without permission.

## Review Focus

- Draft must be encrypted at rest; no plaintext password in storage.
- `lockVault()` must await the draft write before dropping the vault key.
- Draft for a new record must not show the "Удалить запись" button after restore.
- Restored draft must override stored item fields, not the other way around.
- `resetAll()` must remove the draft so a master-password reset cannot leave old secrets behind.

---

### Task 1: Encrypted draft storage in Vault

**Files:**
- Modify: `src/core/store.js:4,169-179,192-267`
- Test: `tests/store.test.js`

- [ ] **Step 1: Write the failing tests**

Add tests: (a) `saveDraft`/`readDraft` round-trip after unlock and raw storage does not contain the typed secret; (b) `clearDraft()` and `resetAll()` remove it; (c) `readDraft()` returns null after `lock()` and after a fresh vault with no draft.

- [ ] **Step 2: Run them and verify they fail** — `npx vitest run tests/store.test.js -t "draft"` (methods missing).

- [ ] **Step 3: Implement**

Add `DRAFT_KEY = 'zamok_draft_v1'`; `removeNative(key)` wrapper around `Preferences.remove` + `removeRaw`; add `DRAFT_KEY` to `resetAll()`; add `Vault.saveDraft(payload)` (requires unlocked, `encryptJson(this.key, payload)` → `writeNative`), `Vault.readDraft()` (returns null on missing/corrupt data), `Vault.clearDraft()` (`removeNative`).

- [ ] **Step 4: Run the tests and verify they pass** — `npx vitest run tests/store.test.js -t "draft"`.

### Task 2: Expose editor payload

**Files:**
- Modify: `src/ui/screens/editor.js:556`
- Test: `tests/ui.test.js` (editor describe block)

- [ ] **Step 1: Write a failing test asserting `view.getPayload()` returns the current title value after typing.**
- [ ] **Step 2: Run it and verify it fails.**
- [ ] **Step 3: Add `getPayload: collectPayload` to the returned object.**
- [ ] **Step 4: Run it and verify it passes.**

### Task 3: Wire background/lock persistence and unlock restoration

**Files:**
- Modify: `src/main.js:100-170,503-599,631-771,1557-1576`
- Test: `tests/editor-guard.test.js`

- [ ] **Step 1: Write failing integration tests**: (a) typing in the editor, dispatching `visibilitychange` with `document.hidden = true`, then unlocking shows the editor with the typed value; (b) confirming "Не сохранять" removes the stored draft.

- [ ] **Step 2: Run them and verify they fail.**

- [ ] **Step 3: Implement**

Replace `editorUnsaved` with `editorView`; add `persistEditorDraft()` (only when `state.screen === 'editor'`, `editorView.isDirty()`, `vault.unlocked`) and `restoreEditorDraft()` (read draft, merge over stored item, `openEditor(draft.id, {}, draft)`, toast «Черновик восстановлен»). Make `lockVault()` async with `await persistEditorDraft()` first; update its three call sites. Call `persistEditorDraft()` from `handleBackgroundState()` as soon as a background delay is known. Call `restoreEditorDraft()` after both unlock paths; if nothing restored, keep the existing list render. Clear draft on confirmed Cancel, successful Save, Delete. Extend `openEditor(id, preset, restored)` so restored new drafts do not get a delete button.

- [ ] **Step 4: Run the tests and verify they pass.**

### Task 4: Verification

- [ ] **Step 1: `npm test`** — all tests pass.
- [ ] **Step 2: `npm run build`** — success.
- [ ] **Step 3: No commit** (no request; network share has dubious git ownership).

## Execution notes

Implemented in this session with TDD. Added `tests/editor-draft.test.js` for the full lock → unlock → restore → discard flow, plus draft storage tests in `tests/store.test.js` and a `getPayload()` test in `tests/ui.test.js`. `probe` assertion in the integration test verifies the draft payload is correct at rest. Verified: `npm test` — 271 passed across 21 files; `npm run build` — success. No commit was made.
