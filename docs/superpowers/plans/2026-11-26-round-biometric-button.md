# Round biometric button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the full-width labelled biometric button on the unlock screen into a round icon-only button without changing its behaviour.

**Architecture:** `unlockScreen()` in `src/ui/screens/unlock.js` builds the button with the `el()` helper and Tailwind classes. Replace only that button's markup: keep `onBiometric` and the same position below the submit button; add `aria-label` as the accessible name so tests can find it without visible text. No native, crypto, or global style changes.

**Tech Stack:** Vanilla DOM via `el()`/`icon()`, Tailwind utility classes, Vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-11-26-round-biometric-button-design.md` (short design approved in conversation)

## Global Constraints

- No comments in application code.
- Do not install the app on a phone without permission.
- Do not publish to GitHub without an explicit request.
- Russian UI copy; `aria-label` stays "Войти по биометрии".
- No new dependencies, no version-number changes.

## Review Focus

- Button without `biometricsReady` must stay absent — existing creation-mode test covers this.
- Icon-only button must still have an accessible name — asserted via `aria-label`.
- Button must stay centred in the card and not stretch to full width — asserted via `mx-auto` and `w-12` classes.
- Clicking the round button must still call `onBiometric` — no change to its handler.
- Existing password/submit behaviour and tests must be unaffected — full suite run at the end.

---

### Task 1: Round biometric button

**Files:**
- Modify: `src/ui/screens/unlock.js:122-130`
- Test: `tests/ui.test.js:1455-1469`

**Interfaces:**
- Consumes: `unlockScreen({ mode, onSubmit, onBiometric, onReset, biometricsReady })` returning `{ element, focus }`; `el()`/`icon()`/`ICONS.fingerprint` from `../dom.js`.
- Produces: same `unlockScreen` signature; the biometric button has `aria-label="Войти по биометрии"`, no text child, and the fingerprint `svg` inside.

- [ ] **Step 1: Write the failing tests**

Replace the biometric lookup in `tests/ui.test.js` ('shows icons on unlock and biometric buttons') and add a round-shape test:

```js
    const biometric = buttons.find(
      (node) => node.getAttribute('aria-label') === 'Войти по биометрии'
    )

    expect(submit.querySelector('svg')).toBeTruthy()
    expect(biometric.querySelector('svg')).toBeTruthy()
    expect(biometric.textContent).toBe('')
  })

  it('makes the biometric button round and centred', () => {
    const view = unlockScreen({
      mode: 'unlock',
      onSubmit: vi.fn(),
      onBiometric: vi.fn(),
      biometricsReady: true
    })
    const biometric = [...view.element.querySelectorAll('button')].find(
      (node) => node.getAttribute('aria-label') === 'Войти по биометрии'
    )

    expect(biometric.classList.contains('rounded-full')).toBe(true)
    expect(biometric.classList.contains('mx-auto')).toBe(true)
    expect(biometric.classList.contains('h-12')).toBe(true)
    expect(biometric.classList.contains('w-12')).toBe(true)
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/ui.test.js -t "biometric"`
Expected: FAIL — no button has that `aria-label`, so `biometric` is `undefined`.

- [ ] **Step 3: Implement the round button**

In `src/ui/screens/unlock.js`, replace the `biometricsReady` button with:

```js
      ? el('button', {
          'aria-label': 'Войти по биометрии',
          class:
            'mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-500 text-white shadow-soft transition active:scale-[0.98] hover:bg-accent-400',
          onclick: async () => {
            await onBiometric()
          }
        }, [icon(ICONS.fingerprint, 'w-6 h-6')])
      : null
```

Keep the exact `aria-label` value "Войти по биометрии". Keep `onBiometric()` and the position below `submit` unchanged.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/ui.test.js -t "biometric"`
Expected: PASS for both tests.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: all tests PASS.

- [ ] **Step 6: Commit**

The human partner explicitly asked to commit everything despite the network share. Git `safe.directory` was configured globally; stage all pending project changes except the `.superpowers/` scratch ledger and commit them.

## Execution notes

- RED: `npx vitest run tests/ui.test.js -t "biometric"` → 2 failed (button with `aria-label` missing).
- GREEN: same command → 2 passed.
- Full suite: `npm test` → 288 passed in 22 files.
- Git: network share with dubious ownership; `git config --global --add safe.directory '//192.168.0.56/dev/zamok'` applied on user request.
