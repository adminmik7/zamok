import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { state } = vi.hoisted(() => ({
  state: {
    verifyIdentity: () => Promise.resolve(),
    calls: [],
    secureValue: null,
    secureValues: {},
    secureError: null,
    plainValue: null,
    saveError: null
  }
}))

function pluginError(message, code) {
  return Object.assign(new Error(message), { code })
}

vi.mock('@capgo/capacitor-native-biometric', () => ({
  AccessControl: { NONE: 0, BIOMETRY_CURRENT_SET: 1, BIOMETRY_ANY: 2 },
  NativeBiometric: {
    verifyIdentity: (options) => {
      state.calls.push({ method: 'verifyIdentity', ...options })
      return state.verifyIdentity()
    },
    setData: (options) => {
      state.calls.push({ method: 'setData', ...options })
      state.secureValues[options.key] = options.value
      return state.saveError ? Promise.reject(state.saveError) : Promise.resolve()
    },
    getData: (options) => {
      state.calls.push({ method: 'getData', ...options })
      return state.plainValue
        ? Promise.resolve({ value: state.plainValue })
        : Promise.reject(pluginError('not found', 21))
    },
    getSecureData: (options) => {
      state.calls.push({ method: 'getSecureData', ...options })
      if (state.secureError) return Promise.reject(state.secureError)
      const value = state.secureValues[options.key] ?? state.secureValue
      return value
        ? Promise.resolve({ value })
        : Promise.reject(pluginError('No protected data found', 21))
    },
    deleteData: (options) => {
      state.calls.push({ method: 'deleteData', ...options })
      return Promise.resolve()
    }
  }
}))

const {
  biometricAuthenticate,
  clearSecretMemory,
  deleteServerToken,
  getMasterCredential,
  installApk,
  getServerToken,
  saveMasterCredential,
  saveServerToken,
  shareFile
} = await import('../src/platform/native.js')

describe('biometricAuthenticate', () => {
  beforeEach(() => {
    state.calls = []
    state.verifyIdentity = () => Promise.resolve()
  })

  it('resolves true when verifyIdentity succeeds', async () => {
    await expect(biometricAuthenticate()).resolves.toBe(true)
    expect(state.calls[0]).toMatchObject({ negativeButtonText: 'Отмена' })
  })

  it('resolves false when verifyIdentity is cancelled or fails', async () => {
    state.verifyIdentity = () => Promise.reject(new Error('USER_CANCEL'))
    await expect(biometricAuthenticate()).resolves.toBe(false)
  })

  it('blurs the app while the system prompt is open', async () => {
    let release = null
    state.verifyIdentity = () => new Promise((resolve) => { release = resolve })

    const pending = biometricAuthenticate()
    await Promise.resolve()
    await Promise.resolve()

    const overlay = document.getElementById('privacy-blur-overlay')
    expect(overlay).toBeTruthy()
    expect(overlay.classList.contains('is-active')).toBe(true)

    release()
    await expect(pending).resolves.toBe(true)
    expect(overlay.classList.contains('is-active')).toBe(false)
  })

  it('drops the caret from the password field while the prompt is open', async () => {
    let release = null
    state.verifyIdentity = () => new Promise((resolve) => { release = resolve })
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()

    const pending = biometricAuthenticate()
    await Promise.resolve()
    await Promise.resolve()

    expect(document.activeElement).not.toBe(input)

    release()
    await pending
    expect(document.activeElement).toBe(input)

    input.remove()
  })

  it('removes the blur when the prompt is cancelled', async () => {
    let reject = null
    state.verifyIdentity = () => new Promise((_, fail) => { reject = fail })

    const pending = biometricAuthenticate()
    await Promise.resolve()
    await Promise.resolve()

    reject(new Error('USER_CANCEL'))
    await expect(pending).resolves.toBe(false)
    expect(document.getElementById('privacy-blur-overlay').classList.contains('is-active')).toBe(false)
  })
})

describe('protected master credential', () => {
  beforeEach(() => {
    state.calls = []
    state.secureValue = null
    state.secureValues = {}
    state.secureError = null
    state.plainValue = null
    state.saveError = null
    state.verifyIdentity = () => Promise.resolve()
    globalThis.Capacitor = { isNativePlatform: () => true }
  })

  afterEach(() => {
    delete globalThis.Capacitor
  })

  it('stores the credential under a biometric-bound key', async () => {
    await expect(saveMasterCredential('p@ss')).resolves.toBe(true)
    const write = state.calls.find((c) => c.method === 'setData' && c.key === 'zamok_master_credential')
    expect(write).toMatchObject({ value: 'p@ss', accessControl: 2, authValidityDuration: 0 })
  })

  it('reads the credential only through getSecureData', async () => {
    state.secureValue = 'p@ss'
    await expect(getMasterCredential()).resolves.toBe('p@ss')
    expect(state.calls.some((c) => c.method === 'getSecureData' && c.key === 'zamok_master_credential')).toBe(true)
    expect(state.calls.some((c) => c.method === 'getData')).toBe(false)
  })

  it('propagates plugin errors with their code', async () => {
    state.secureError = pluginError('No protected data found', 21)
    await expect(getMasterCredential()).rejects.toMatchObject({ code: 21 })
  })

  it('returns null outside a native shell', async () => {
    delete globalThis.Capacitor
    await expect(getMasterCredential()).resolves.toBe(null)
    await expect(saveMasterCredential('p@ss')).resolves.toBe(false)
  })
})

describe('server token storage', () => {
  beforeEach(() => {
    state.calls = []
    state.secureValue = null
    state.secureValues = {}
    state.secureError = null
    state.plainValue = null
    state.saveError = null
    state.verifyIdentity = () => Promise.resolve()
    clearSecretMemory()
    globalThis.Capacitor = { isNativePlatform: () => true }
  })

  afterEach(() => {
    clearSecretMemory()
    delete globalThis.Capacitor
  })

  it('saves the token under a biometric-bound key', async () => {
    await expect(saveServerToken('gh_tok')).resolves.toBe(true)
    const write = state.calls.find((c) => c.method === 'setData' && c.key === 'zamok_github_token')
    expect(write).toMatchObject({ value: 'gh_tok', accessControl: 2, authValidityDuration: 0 })
  })

  it('caches the token in memory until cleared', async () => {
    state.secureValue = 'gh_tok'
    await expect(getServerToken()).resolves.toBe('gh_tok')
    state.secureError = pluginError('boom', 1)
    await expect(getServerToken()).resolves.toBe('gh_tok')
    clearSecretMemory()
    await expect(getServerToken()).resolves.toBe(null)
  })

  it('migrates a legacy token after one live biometric check', async () => {
    state.secureError = pluginError('No protected data found', 21)
    state.plainValue = 'legacy_tok'
    await expect(getServerToken()).resolves.toBe('legacy_tok')
    expect(state.calls.some((c) => c.method === 'verifyIdentity')).toBe(true)
    const write = state.calls.find(
      (c) => c.method === 'setData' && c.key === 'zamok_github_token' && c.accessControl === 2
    )
    expect(write?.value).toBe('legacy_tok')
    expect(state.calls.some((c) => c.method === 'deleteData' && c.key === 'zamok_github_token')).toBe(true)
  })

  it('never reads a legacy token without biometric confirmation', async () => {
    state.secureError = pluginError('No protected data found', 21)
    state.plainValue = 'legacy_tok'
    state.verifyIdentity = () => Promise.reject(pluginError('USER_CANCEL', 16))
    await expect(getServerToken()).resolves.toBe(null)
    expect(state.calls.some((c) => c.method === 'setData' && c.value === 'legacy_tok')).toBe(false)
  })

  it('stores the token under a profile specific key', async () => {
    await expect(saveServerToken('tok-a', 'zamok-a')).resolves.toBe(true)
    expect(state.calls.some((c) => c.method === 'setData' && c.key === 'zamok_github_token_zamok-a')).toBe(true)
  })

  it('does not reuse a token cached for another profile', async () => {
    await saveServerToken('tok-a', 'zamok-a')
    clearSecretMemory()

    await expect(getServerToken('zamok-a')).resolves.toBe('tok-a')
    clearSecretMemory()
    await expect(getServerToken('zamok-b')).resolves.toBeNull()
  })

  it('moves a legacy token into the profile key', async () => {
    state.plainValue = 'legacy_tok'
    await expect(getServerToken('zamok-a')).resolves.toBe('legacy_tok')
    expect(state.calls.some((c) => c.method === 'setData' && c.key === 'zamok_github_token_zamok-a')).toBe(true)
    expect(state.calls.some((c) => c.method === 'deleteData' && c.key === 'zamok_github_token')).toBe(true)
  })

  it('deletes the profile key and the legacy key', async () => {
    await deleteServerToken('zamok-a')
    const deleted = state.calls.filter((c) => c.method === 'deleteData').map((c) => c.key)
    expect(deleted).toContain('zamok_github_token_zamok-a')
    expect(deleted).toContain('zamok_github_token')
  })
})

describe('installApk', () => {
  it('refuses to install without a verified sha256', async () => {
    globalThis.Capacitor = { isNativePlatform: () => true }
    const result = await installApk('/cache/update.apk', '')
    expect(result.ok).toBe(false)
    expect(result.error).toContain('SHA-256')
    delete globalThis.Capacitor
  })
})

describe('shareFile', () => {
  it('falls back to a download link outside a native shell', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:backup')
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    await expect(shareFile('backup.json', '{}')).resolves.toBe(true)

    expect(URL.createObjectURL).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
    click.mockRestore()
  })
})
