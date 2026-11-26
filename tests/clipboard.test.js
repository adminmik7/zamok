import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { copyToClipboard, clearClipboard } = vi.hoisted(() => ({
  copyToClipboard: vi.fn(async () => {}),
  clearClipboard: vi.fn(async () => {})
}))

vi.mock('../src/platform/native.js', () => ({ copyToClipboard, clearClipboard }))

const { cancelClipboardClear, copySecret, flushClipboard } = await import('../src/platform/clipboard.js')

const tick = async () => {
  for (let index = 0; index < 6; index += 1) await Promise.resolve()
}

describe('clipboard manager', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    copyToClipboard.mockClear()
    clearClipboard.mockClear()
    cancelClipboardClear()
  })

  afterEach(() => {
    cancelClipboardClear()
    vi.useRealTimers()
  })

  it('resets the timer when another secret is copied', async () => {
    await copySecret('first', { clearMs: 1000 })
    vi.advanceTimersByTime(600)
    await copySecret('second', { clearMs: 1000 })
    await tick()

    vi.advanceTimersByTime(600)
    await tick()
    expect(clearClipboard).not.toHaveBeenCalled()

    vi.advanceTimersByTime(400)
    await tick()
    expect(clearClipboard).toHaveBeenCalledTimes(1)
  })

  it('clears at once on lock and drops the pending callback', async () => {
    const onClear = vi.fn()
    await copySecret('secret', { clearMs: 1000, onClear })

    await flushClipboard()
    vi.advanceTimersByTime(2000)
    await tick()

    expect(clearClipboard).toHaveBeenCalledTimes(1)
    expect(onClear).not.toHaveBeenCalled()
  })

  it('does not schedule a clear for empty values', async () => {
    await expect(copySecret('', { clearMs: 1000 })).resolves.toBe(false)
    vi.advanceTimersByTime(2000)
    await tick()
    expect(clearClipboard).not.toHaveBeenCalled()
  })
})
