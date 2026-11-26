# Editor draft survives lock/background — short design

Approved in conversation on 2026-11-25.

Intent: entering a new record or editing an existing one and then locking the phone / backgrounding the app loses all typed fields after unlock. Typed data must survive and be offered back to the user.

Chosen approach: persist an encrypted draft and restore it into the editor after the vault is unlocked. Rejected: auto-committing a real record (partial input could overwrite valid data, "Отмена" would be meaningless) and keeping the draft only in memory (lost if Android kills the process; decrypted secrets would remain after lock).

Design:
- `src/core/store.js`: new key `zamok_draft_v1`, methods `Vault.saveDraft(payload)`, `Vault.readDraft()`, `Vault.clearDraft()` using the vault key via `encryptJson`/`decryptJson`; `resetAll()` removes the key too. Corrupt/unreadable draft is ignored, never blocks unlock.
- `src/ui/screens/editor.js`: return `getPayload: collectPayload` in addition to `{ element, focus, isDirty }`.
- `src/main.js`: keep the editor view instead of only `isDirty`; snapshot the payload into the draft when the app goes to background (`visibilitychange` / `appStateChange`) and before every `lockVault()`. `lockVault()` becomes async so encryption finishes before the key is dropped.
- After successful password or biometric unlock, if a draft exists, open the editor with stored item fields overridden by the draft; show toast «Черновик восстановлен». Clear the draft on successful Save, confirmed Cancel, Delete, and `resetAll()`.
- Limitation: an abrupt process death without a background event cannot be covered.

Constraints: Russian UI copy, no comments in application code, no new dependencies, no phone install or GitHub publish without permission.
