# Year selection in date picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users choose a year directly in the custom date picker instead of paging month by month.

**Architecture:** The picker in `src/ui/components/form.js` keeps a `cursor` of {year, month} and a `selected` ISO string. Add a second view to the same modal: clicking the month/year title toggles between the day grid and a scrollable year grid; picking a year updates `cursor.year` and returns to the day grid. No new modules or dependencies.

**Tech Stack:** Vanilla DOM via `el()`/`openModal()`, Tailwind utility classes, Vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-11-25-date-picker-year-design.md` (short design approved in conversation)

## Global Constraints

- No comments in application code.
- Do not install the app on a phone without permission.
- Do not publish to GitHub without an explicit request.
- UI copy stays in Russian; existing picker behaviour (month arrows, today, clear, highlighting) must not change.

## Review Focus

- Year outside the current month navigation range (e.g. 2030 from 2026) must be reachable in one tap.
- Existing stored date (`2020-05-01`) must still open on the correct month/year and format correctly.
- Selecting a year must keep the currently displayed month and not clear `selected`.
- Returning from the year grid without choosing must restore the day grid unchanged.
- The year range must cover old passport issue dates and dates ~30 years ahead.

---

### Task 1: Year grid in the date picker

**Files:**
- Modify: `src/ui/components/form.js:84-157`
- Test: `tests/ui.test.js` (date field describe block, lines 1105-1129)

**Interfaces:**
- Consumes: `dateField({ label, value })` returning a wrapper with `.input` (hidden ISO value) and `openModal`/`closeTopModal` from `feedback.js`.
- Produces: same public interface; the modal now has a toggle button with `aria-label` "Выбрать год" / "Выбрать месяц" and year buttons labelled with the year number.

- [ ] **Step 1: Write the failing tests**

Add to `tests/ui.test.js` after the existing date field tests:

```js
  it('opens a year grid and keeps the month when a year is chosen', () => {
    const wrap = dateField({ label: 'Действителен до', value: '2020-05-01' })
    document.body.append(wrap)

    wrap.querySelector('button').click()
    const overlay = document.querySelector('.fixed.inset-0')
    const title = [...overlay.querySelectorAll('button')].find((node) => node.textContent.includes('2020'))
    title.click()

    const years = [...overlay.querySelectorAll('button')].map((node) => node.textContent.trim())
    expect(years).toContain('2030')
    expect(years).toContain('1950')

    const year = [...overlay.querySelectorAll('button')].find((node) => node.textContent.trim() === '2030')
    year.click()

    expect(overlay.textContent).toContain('Май 2030')
    const day = [...overlay.querySelectorAll('button')].find((node) => node.textContent.trim() === '12')
    day.click()

    expect(wrap.input.value).toBe('2030-05-12')
    expect(document.querySelector('.fixed.inset-0')).toBeNull()
    wrap.remove()
  })

  it('returns from the year grid to the day grid without changing the date', () => {
    const wrap = dateField({ label: 'Дата выдачи', value: '2020-05-01' })
    document.body.append(wrap)

    wrap.querySelector('button').click()
    const overlay = document.querySelector('.fixed.inset-0')
    const title = [...overlay.querySelectorAll('button')].find((node) => node.textContent.includes('2020'))
    title.click()
    title.click()

    expect(overlay.textContent).toContain('Май 2020')
    expect(overlay.textContent).not.toContain('1950')
    wrap.remove()
  })
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/ui.test.js -t "year grid"`
Expected: FAIL — the title button cannot be found / year grid never appears.

- [ ] **Step 3: Implement the year view**

In `openDatePicker` (`src/ui/components/form.js`):

- Replace `titleNode` (a `div`) with a `button` whose text is `${MONTHS[cursor.month]} ${cursor.year}`, containing `icon(ICONS.chevronDown, 'w-4 h-4 ...')`, with `aria-label` "Выбрать год" in day view and "Выбрать месяц" in year view.
- Add `let view = 'days'` and a `render()` that branches on it. In day view render the existing header arrows, weekday row and day grid. In year view render a 4-column scrollable grid of years from 1950 to `new Date().getFullYear() + 30` in descending order; highlight `cursor.year` with the accent classes used for the selected day; clicking a year sets `cursor.year`, sets `view = 'days'` and calls `render()`.
- Keep `step(delta)` operating on months in day view; hide the arrows in year view.
- Toggle `view` on title click and call `render()`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/ui.test.js -t "year grid"`
Expected: PASS for both new tests.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: all tests PASS.

- [ ] **Step 6: Commit**

No commit: the repository is a network share with dubious ownership and no commit was requested.

## Execution notes

- Added a third test: the displayed year carries `aria-current="true"` and the year grid scrolls to it on open.
- Tests that leave a modal open call `closeTopModal()` before removal so following tests see a clean DOM.
- Verified: `npm test` — 266 passed across 20 files; `npm run build` — success.
