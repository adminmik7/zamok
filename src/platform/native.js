import { registerPlugin } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { Clipboard } from '@capacitor/clipboard'
import { StatusBar, Style } from '@capacitor/status-bar'
import { Keyboard, KeyboardResize } from '@capacitor/keyboard'
import { App } from '@capacitor/app'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { NativeBiometric, AccessControl } from '@capgo/capacitor-native-biometric'
import { LocalNotifications } from '@capacitor/local-notifications'
import { setPrivacyBlur } from '../ui/privacy.js'
import { classifyBiometricError } from '../core/biometric-errors.js'
import { randomBytes } from '../core/crypto.js'

// Small native helper: launches the system package installer for a downloaded
// APK and opens links in the external browser.
const Update = registerPlugin('Update')
const Screen = registerPlugin('Screen')

export async function installApk(path, sha256) {
  if (!isNative()) return { ok: false, error: 'установка доступна только в приложении' }
  if (!/^[a-f0-9]{64}$/i.test(String(sha256 ?? ''))) {
    return { ok: false, error: 'Не удалось проверить SHA-256 обновления — установка отключена' }
  }
  try {
    await Update.install({ path, sha256: String(sha256).toLowerCase() })
    return { ok: true }
  } catch (error) {
    console.error('installApk failed:', error)
    return { ok: false, error: error?.message || 'установщик не открылся' }
  }
}

export async function openExternalUrl(url) {
  if (isNative()) {
    try {
      await Update.openUrl({ url })
      return true
    } catch {
      // fall through to the web fallback
    }
  }
  try {
    window.open(url, '_blank', 'noopener')
    return true
  } catch {
    return false
  }
}

export async function downloadApk(url, filename, onProgress) {
  // The native side emits download progress through the "progress" event, so the
  // listener has to be attached before the request starts.
  const listener = onProgress
    ? await Filesystem.addListener('progress', (status) => onProgress(status))
    : null
  try {
    const result = await Filesystem.downloadFile({
      url,
      path: filename,
      directory: Directory.Cache,
      progress: true
    })
    return result?.path ?? ''
  } finally {
    await listener?.remove()
  }
}

export const isNative = () => {
  const cap = globalThis.Capacitor
  return Boolean(cap?.isNativePlatform?.())
}

const UPDATE_NOTIFICATION_ID = 1001
let updateNotificationCallback = null

export async function requestNotificationPermission() {
  if (!isNative()) return false
  try {
    const status = await LocalNotifications.requestPermissions()
    return status.granted === 'granted'
  } catch {
    return false
  }
}

export function onUpdateNotificationTap(callback) {
  updateNotificationCallback = callback
  if (!isNative()) return
  try {
    LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      if (!updateNotificationCallback) return
      const extra = event?.notification?.extra
      updateNotificationCallback(extra && typeof extra === 'object' ? extra : null)
    })
  } catch {}
}

export async function showUpdateNotification(version, releaseUrl) {
  if (!isNative()) return false
  try {
    await LocalNotifications.schedule({
      notifications: [{
        id: UPDATE_NOTIFICATION_ID,
        title: 'Zamok',
        body: `Доступна версия ${version}`,
        extra: { releaseUrl },
        actionTypeId: 'tap-to-update',
        isExactNotification: false,
      }]
    })
    return true
  } catch (error) {
    console.error('showUpdateNotification failed:', error)
    return false
  }
}

export async function hapticLight() {
  try {
    await Haptics.impact({ style: ImpactStyle.Light })
  } catch {
    void 0
  }
}

export async function hapticMedium() {
  try {
    await Haptics.impact({ style: ImpactStyle.Medium })
  } catch {
    void 0
  }
}

export async function hapticSuccess() {
  try {
    await Haptics.notification({ type: NotificationType.Success })
  } catch {
    void 0
  }
}

export async function hapticError() {
  try {
    await Haptics.notification({ type: NotificationType.Error })
  } catch {
    void 0
  }
}

export async function copyToClipboard(text) {
  try {
    await Clipboard.write({ string: text })
  } catch {
    if (navigator.clipboard) await navigator.clipboard.writeText(text)
  }
}

export async function clearClipboard() {
  try {
    // Overwrite with random data first for security, then clear
    const random = randomBytes(16)
    const bin = Array.from(random).map((b) => String.fromCharCode(b)).join('')
    await Clipboard.write({ string: bin })
    // Immediately overwrite with empty string
    await Clipboard.write({ string: '' })
  } catch {
    void 0
  }
}

export async function setupStatusBar(theme = 'dark') {
  const light = theme === 'light'
  try {
    await StatusBar.setStyle({ style: light ? Style.Light : Style.Dark })
    await StatusBar.setBackgroundColor({ color: light ? '#f4f6fb' : '#0b0d12' })
  } catch {
    void 0
  }
}

export async function setupKeyboard() {
  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Native })
    await Keyboard.setAccessoryBarVisible({ isVisible: false })
  } catch {
    void 0
  }
}

export function onAppStateChange(handler) {
  try {
    App.addListener('appStateChange', ({ isActive }) => handler(isActive))
  } catch {
    void 0
  }
}

export function onBackButton(handler) {
  try {
    App.addListener('backButton', handler)
  } catch {
    void 0
  }
}

export async function exitApp() {
  try {
    await App.exitApp()
  } catch {
    void 0
  }
}

export async function biometricsAvailable() {
  try {
    const result = await NativeBiometric.isAvailable({ useFallback: false })
    return Boolean(result?.isAvailable)
  } catch {
    return false
  }
}

async function withPrivacyBlur(action) {
  const focused = document.activeElement
  const hadFocus = focused && typeof focused.focus === 'function' && document.contains(focused)
  setPrivacyBlur(true)
  if (hadFocus) focused.blur()
  try {
    return await action()
  } finally {
    setPrivacyBlur(false)
    if (hadFocus && document.contains(focused)) focused.focus()
  }
}

export async function biometricAuthenticate(reason = 'Разблокировать хранилище') {
  try {
    await withPrivacyBlur(() => NativeBiometric.verifyIdentity({
      reason,
      title: 'Zamok',
      subtitle: 'Подтвердите личность',
      description: 'Введите отпечаток или PIN',
      negativeButtonText: 'Отмена'
    }))
    return true
  } catch {
    return false
  }
}

const MASTER_CREDENTIAL_KEY = 'zamok_master_credential'
const LEGACY_SERVER_TOKEN_KEY = 'zamok_github_token'
const serverTokenKey = (profile) =>
  profile ? `zamok_github_token_${String(profile).trim()}` : LEGACY_SERVER_TOKEN_KEY
let serverTokenMemory = null
let serverTokenMemoryKey = null

const PROTECTED_WRITE_OPTIONS = {
  accessControl: AccessControl.BIOMETRY_ANY,
  authValidityDuration: 0,
  title: 'Zamok',
  negativeButtonText: 'Отмена'
}

const SECURE_READ_OPTIONS = {
  title: 'Zamok',
  subtitle: 'Подтвердите личность',
  description: 'Введите отпечаток или PIN',
  negativeButtonText: 'Отмена'
}

export async function saveMasterCredential(password) {
  if (!isNative()) return false
  try {
    await withPrivacyBlur(() => NativeBiometric.setData({
      ...PROTECTED_WRITE_OPTIONS,
      key: MASTER_CREDENTIAL_KEY,
      value: password
    }))
    return true
  } catch {
    return false
  }
}

export async function getMasterCredential() {
  if (!isNative()) return null
  return withPrivacyBlur(async () => {
    const result = await NativeBiometric.getSecureData({
      ...SECURE_READ_OPTIONS,
      key: MASTER_CREDENTIAL_KEY
    })
    return result?.value ?? null
  })
}

export async function deleteMasterCredential() {
  if (!isNative()) return
  try {
    await NativeBiometric.deleteData({ key: MASTER_CREDENTIAL_KEY })
  } catch {
    void 0
  }
}

export async function setSecureScreen(enabled) {
  if (!isNative()) return { ok: false, web: true }
  try {
    const result = await Update.setSecureScreen({ enabled: Boolean(enabled) })
    return { ok: true, enabled: Boolean(result?.enabled) }
  } catch {
    return { ok: false }
  }
}

export async function setCheckoutMode(enabled) {
  if (!isNative()) return false
  try {
    const result = await Screen.setCheckoutMode({ enabled: Boolean(enabled) })
    return Boolean(result?.enabled)
  } catch {
    return false
  }
}

export async function getDeviceIdentifier() {
  if (!isNative()) return null
  try {
    const result = await Update.getDeviceId()
    return result?.deviceId || null
  } catch {
    return null
  }
}

export async function saveServerToken(token, profile) {
  const key = serverTokenKey(profile)
  serverTokenMemory = token || null
  serverTokenMemoryKey = serverTokenMemory ? key : null
  if (!token) return false
  if (!isNative()) return false
  try {
    await withPrivacyBlur(() => NativeBiometric.setData({
      ...PROTECTED_WRITE_OPTIONS,
      key,
      value: token
    }))
    if (key !== LEGACY_SERVER_TOKEN_KEY) {
      try {
        await NativeBiometric.deleteData({ key: LEGACY_SERVER_TOKEN_KEY })
      } catch {
        void 0
      }
    }
    return true
  } catch {
    return false
  }
}

async function migrateLegacyServerToken(key) {
  const confirmed = await biometricAuthenticate('Подтвердите биометрию для переноса токена')
  if (!confirmed) return null
  try {
    const legacy = await NativeBiometric.getData({ key: LEGACY_SERVER_TOKEN_KEY })
    if (!legacy?.value) return null
    await NativeBiometric.deleteData({ key: LEGACY_SERVER_TOKEN_KEY })
    await NativeBiometric.setData({
      ...PROTECTED_WRITE_OPTIONS,
      key,
      value: legacy.value
    })
    return legacy.value
  } catch {
    return null
  }
}

export async function getServerToken(profile) {
  const key = serverTokenKey(profile)
  if (serverTokenMemory && serverTokenMemoryKey === key) return serverTokenMemory
  if (!isNative()) return null
  try {
    const result = await withPrivacyBlur(() => NativeBiometric.getSecureData({
      ...SECURE_READ_OPTIONS,
      key
    }))
    serverTokenMemory = result?.value || null
    serverTokenMemoryKey = serverTokenMemory ? key : null
    return serverTokenMemory
  } catch (error) {
    if (key !== LEGACY_SERVER_TOKEN_KEY && classifyBiometricError(error) === 'legacy') {
      try {
        const legacy = await withPrivacyBlur(() => NativeBiometric.getSecureData({
          ...SECURE_READ_OPTIONS,
          key: LEGACY_SERVER_TOKEN_KEY
        }))
        if (legacy?.value) {
          await NativeBiometric.setData({ ...PROTECTED_WRITE_OPTIONS, key, value: legacy.value })
          await NativeBiometric.deleteData({ key: LEGACY_SERVER_TOKEN_KEY })
          serverTokenMemory = legacy.value
          serverTokenMemoryKey = key
          return serverTokenMemory
        }
      } catch {
        void 0
      }
    }
    serverTokenMemory = classifyBiometricError(error) === 'legacy' ? await migrateLegacyServerToken(key) : null
    serverTokenMemoryKey = serverTokenMemory ? key : null
    return serverTokenMemory
  }
}

export function clearSecretMemory() {
  serverTokenMemory = null
  serverTokenMemoryKey = null
}

export async function deleteServerToken(profile) {
  const key = serverTokenKey(profile)
  clearSecretMemory()
  if (!isNative()) return
  for (const item of new Set([key, LEGACY_SERVER_TOKEN_KEY])) {
    try {
      await NativeBiometric.deleteData({ key: item })
    } catch {
      void 0
    }
  }
}

export async function shareFile(filename, content, title = 'Zamok — резервная копия') {
  if (isNative()) {
    try {
      await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8
      })
      const { uri } = await Filesystem.getUri({ path: filename, directory: Directory.Cache })
      await Share.share({ title, files: [uri], dialogTitle: title })
      // Clean up temporary file from cache after sharing
      try {
        await Filesystem.deleteFile({ path: filename, directory: Directory.Cache })
      } catch {
        void 0
      }
      return true
    } catch {
      // fall back to a browser download
    }
  }
  // Show warning for plain JSON export (data is encrypted but file format is not)
  if (filename.endsWith('.json')) {
    console.warn('Zamok: Экспортируемый файл .json не зашифрован — данные внутри защищены шифрованием, но сам файл не защищен')
  }
  const type = filename.endsWith('.json') ? 'application/json' : 'application/octet-stream'
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
