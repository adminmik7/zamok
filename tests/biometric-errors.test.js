import { describe, expect, it } from 'vitest'
import { classifyBiometricError, BIOMETRIC_ERROR_MESSAGES } from '../src/core/biometric-errors.js'

describe('classifyBiometricError', () => {
  it.each([
    [1, 'unavailable'],
    [2, 'lockout'],
    [3, 'not-enrolled'],
    [4, 'lockout'],
    [10, 'failed'],
    [11, 'cancel'],
    [15, 'cancel'],
    [16, 'cancel'],
    [21, 'legacy']
  ])('maps code %i to %s', (code, kind) => {
    expect(classifyBiometricError({ code })).toBe(kind)
  })

  it('falls back to unknown for missing or codeless errors', () => {
    expect(classifyBiometricError(null)).toBe('unknown')
    expect(classifyBiometricError(new Error('boom'))).toBe('unknown')
  })
})

describe('BIOMETRIC_ERROR_MESSAGES', () => {
  it('has a message for every classification', () => {
    for (const kind of ['cancel', 'failed', 'unavailable', 'not-enrolled', 'lockout', 'legacy', 'unknown']) {
      expect(BIOMETRIC_ERROR_MESSAGES[kind]).toBeTruthy()
    }
  })
})
