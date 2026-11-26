import { beforeEach, describe, expect, it, vi } from 'vitest'

const { schedule } = vi.hoisted(() => ({
  schedule: vi.fn(async () => ({ notifications: [] }))
}))

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    schedule,
    addListener: vi.fn(),
    requestPermissions: vi.fn()
  }
}))

const { showUpdateNotification } = await import('../src/platform/native.js')

describe('showUpdateNotification', () => {
  beforeEach(() => {
    globalThis.Capacitor = { isNativePlatform: () => true }
    schedule.mockClear()
  })

  it('schedules the notice without requesting exact-alarm permission', async () => {
    await showUpdateNotification('1.20.0', 'https://example.com/zamok-1.20.0.apk')

    const notification = schedule.mock.calls[0][0].notifications[0]
    expect(notification.isExactNotification).toBe(false)
    expect(notification.body).toContain('1.20.0')
  })
})
