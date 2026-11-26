# Year selection in the date picker — short design

Approved in conversation on 2026-11-25.

Intent: the custom date picker only offers month arrows, so reaching a distant year takes many taps. Users must be able to choose the year directly.

Chosen approach: make the month/year title a button that opens a scrollable grid of years; picking a year keeps the displayed month and returns to the day grid. Rejected: ±1 year arrows (crowded header, still many taps) and a typed year field (needs keyboard, foreign to the calendar).

Design:
- Title: `Месяц Год ▾`, toggles day grid / year grid; `aria-label` changes accordingly.
- Year grid: 4 columns, descending years 1950 … current year + 30, current cursor year highlighted with the accent colour; month arrows hidden in this view.
- Clicking a year sets `cursor.year`, returns to the day grid, leaves `selected` and month unchanged.
- All other picker behaviour (month arrows, "Сегодня", "Очистить", today/selected highlighting) stays as is.

Constraints: Russian UI copy, no comments in application code, no new dependencies, no phone install or GitHub publish without permission.

Size: small — one component file plus tests.
