const STORAGE_KEY = 'zamok_attempts_v1'
const FREE_ATTEMPTS = 5
const BASE_DELAY_MS = 30000
const MAX_DELAY_MS = 15 * 60 * 1000

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeAll(all) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    void 0
  }
}

function entryFor(all, key) {
  const entry = all[key]
  return entry && Number.isFinite(entry.failures) && Number.isFinite(entry.lockedUntil)
    ? entry
    : { failures: 0, lockedUntil: 0 }
}

export function remainingLockMs(key, now = Date.now()) {
  const entry = entryFor(readAll(), key)
  return entry.lockedUntil > now ? entry.lockedUntil - now : 0
}

export function registerFailure(key, now = Date.now()) {
  const all = readAll()
  const entry = entryFor(all, key)
  if (entry.lockedUntil > now) return entry.lockedUntil - now
  const failures = entry.failures + 1
  let lockedUntil = 0
  if (failures >= FREE_ATTEMPTS) {
    const delay = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** (failures - FREE_ATTEMPTS))
    lockedUntil = now + delay
  }
  all[key] = { failures, lockedUntil }
  writeAll(all)
  return lockedUntil > now ? lockedUntil - now : 0
}

export function clearFailures(key) {
  const all = readAll()
  if (!(key in all)) return
  delete all[key]
  writeAll(all)
}
