import { clearClipboard, copyToClipboard } from './native.js'

let clearTimer = null
let clearOnExpiry = null

export function cancelClipboardClear() {
  if (clearTimer) clearTimeout(clearTimer)
  clearTimer = null
  clearOnExpiry = null
}

export async function copySecret(text, { clearMs = 30000, onClear } = {}) {
  const value = String(text ?? '')
  if (!value) return false
  await copyToClipboard(value)
  cancelClipboardClear()
  clearOnExpiry = typeof onClear === 'function' ? onClear : null
  if (clearMs > 0) {
    clearTimer = setTimeout(async () => {
      clearTimer = null
      const callback = clearOnExpiry
      clearOnExpiry = null
      await clearClipboard()
      callback?.()
    }, clearMs)
  }
  return true
}

export async function flushClipboard() {
  cancelClipboardClear()
  await clearClipboard()
}
