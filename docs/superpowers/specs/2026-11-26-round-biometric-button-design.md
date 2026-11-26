# Round biometric button — short design

Approved in conversation on 2026-11-26.

Intent: the unlock screen shows a full-width cyan button with a fingerprint icon and the label "Войти по биометрии". The user wants that button round, with only the icon inside and no visible label; its behaviour must stay the same.

Chosen approach: keep the button in its current position below the "Разблокировать" button, change it to `h-12 w-12 rounded-full` with the fingerprint icon centred, and put the label into `aria-label` so the button still has an accessible name and tests can find it. Rejected: removing only the text while keeping the rectangular shape (not round), and moving the button next to the password field (changes screen layout not asked for).

Design:
- `src/ui/screens/unlock.js`: replace the biometric button with a centred round accent button, `aria-label="Войти по биометрии"`, fingerprint icon `w-6 h-6`, no text child; `onBiometric` call unchanged.
- `tests/ui.test.js`: find the biometric button by `aria-label` instead of `textContent`, assert it contains an SVG, no text, and the round/centring classes.
- No changes to global styles, native code, crypto, or version numbers.

Constraints: Russian UI copy, no comments in application code, no new dependencies, no phone install or GitHub publish without permission.

Size: small — one UI file plus one test file.
