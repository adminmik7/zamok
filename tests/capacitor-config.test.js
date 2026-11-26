import { describe, expect, it } from 'vitest'
import config from '../capacitor.config.ts'

describe('android webview input', () => {
  it('keeps the native WebView input connection for keyboard suggestions', () => {
    expect(config.android.captureInput).toBe(false)
  })
})
