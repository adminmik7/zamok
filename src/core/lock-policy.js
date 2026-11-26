export const SUSPENDED_BACKGROUND_LOCK_MS = 3 * 60 * 1000

export function backgroundLockDelay({ hidden = false, isActive = true, suspended = 0 } = {}) {
  if (!hidden && isActive !== false) return null
  return suspended > 0 ? SUSPENDED_BACKGROUND_LOCK_MS : 0
}
