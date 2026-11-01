import { describe, expect, it, beforeEach } from 'vitest'
import { clearFailures, registerFailure, remainingLockMs } from '../src/core/attempt-limit.js'
import { Vault } from '../src/core/store.js'

beforeEach(() => {
  localStorage.clear()
})

describe('attempt limit', () => {
  it('does not lock before the fifth failure', () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect(registerFailure('master', 1000)).toBe(0)
    }
    expect(remainingLockMs('master', 1000)).toBe(0)
  })

  it('locks after five failures and expires', () => {
    for (let attempt = 0; attempt < 5; attempt += 1) registerFailure('master', 1000)
    expect(remainingLockMs('master', 1000)).toBe(30000)
    expect(remainingLockMs('master', 31000)).toBe(0)
  })

  it('doubles the delay on further failures', () => {
    for (let attempt = 0; attempt < 5; attempt += 1) registerFailure('master', 1000)
    expect(registerFailure('master', 31000)).toBe(60000)
    expect(remainingLockMs('master', 31000)).toBe(60000)
  })

  it('clears after a successful attempt', () => {
    for (let attempt = 0; attempt < 5; attempt += 1) registerFailure('master', 1000)
    clearFailures('master')
    expect(remainingLockMs('master', 1000)).toBe(0)
  })
})

describe('vault password policy', () => {
  it('rejects a master password shorter than eight characters', async () => {
    await expect(new Vault().create('short')).rejects.toBeTruthy()
  })
})
