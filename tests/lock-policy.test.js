import { describe, expect, it } from 'vitest'
import { backgroundLockDelay, SUSPENDED_BACKGROUND_LOCK_MS } from '../src/core/lock-policy.js'

describe('background lock policy', () => {
  it('does not lock while the app is visible and active', () => {
    expect(backgroundLockDelay({ hidden: false, isActive: true, suspended: 0 })).toBeNull()
  })

  it('locks at once in the background without suspended flows', () => {
    expect(backgroundLockDelay({ hidden: true, isActive: true, suspended: 0 })).toBe(0)
    expect(backgroundLockDelay({ hidden: false, isActive: false, suspended: 0 })).toBe(0)
  })

  it('defers the lock while a system flow is suspended', () => {
    expect(backgroundLockDelay({ hidden: true, isActive: true, suspended: 1 })).toBe(SUSPENDED_BACKGROUND_LOCK_MS)
    expect(backgroundLockDelay({ hidden: false, isActive: false, suspended: 2 })).toBe(SUSPENDED_BACKGROUND_LOCK_MS)
  })
})
