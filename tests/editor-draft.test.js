import { describe, expect, it } from 'vitest'
import { Vault } from '../src/core/store.js'

const byText = (root, text) => [...root.querySelectorAll('button')].find((node) => node.textContent.includes(text))
const byAria = (root, label) => root.querySelector(`button[aria-label="${label}"]`)
const draftRaw = () => localStorage.getItem('zamok_draft_v1') ?? localStorage.getItem('CapacitorStorage.zamok_draft_v1')

async function waitFor(check, timeout = 8000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    const result = check()
    if (result) return result
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('waitFor timeout')
}

async function setHidden(hidden) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('editor draft across lock', () => {
  it('restores typed fields after unlocking and clears the draft on discard', async () => {
    localStorage.clear()
    document.body.innerHTML = '<div id="app"></div>'
    await import('../src/main.js')
    const root = document.getElementById('app')

    const inputs = await waitFor(() => {
      const found = [...root.querySelectorAll('input')]
      return found.length >= 2 ? found : null
    })
    inputs[0].value = 'master-password'
    inputs[1].value = 'master-password'
    byText(root, 'Создать хранилище').click()
    await waitFor(() => byText(root, 'Добавить запись'))

    byText(root, 'Добавить запись').click()
    await waitFor(() => byText(root, 'Пароль'))
    byText(root, 'Пароль').click()
    await waitFor(() => byAria(root, 'Отмена'))
    const title = [...root.querySelectorAll('input')].find((node) => node.placeholder === 'Например, Яндекс Почта')
    title.value = 'Черновик после блокировки'

    await setHidden(true)
    await waitFor(() => byText(root, 'Разблокировать'))
    expect(byAria(root, 'Отмена')).toBeFalsy()
    expect(draftRaw()).toBeTruthy()
    const probe = new Vault()
    await probe.unlock('master-password')
    expect(await probe.readDraft()).toMatchObject({ title: 'Черновик после блокировки' })

    await setHidden(false)
    const password = await waitFor(() => root.querySelector('input[type="password"]'))
    password.value = 'master-password'
    byText(root, 'Разблокировать').click()

    await waitFor(() => byAria(root, 'Отмена'))
    const restoredTitle = [...root.querySelectorAll('input')].find((node) => node.placeholder === 'Например, Яндекс Почта')
    expect(restoredTitle.value).toBe('Черновик после блокировки')
    expect(root.textContent).not.toContain('Удалить запись')
    expect(document.body.textContent).toContain('Черновик восстановлен')

    restoredTitle.value = 'Изменено после восстановления'
    byAria(root, 'Отмена').click()
    await waitFor(() => document.body.textContent.includes('Отменить изменения?'))
    byText(document, 'Не сохранять').click()
    await waitFor(() => byText(root, 'Добавить запись'))
    expect(draftRaw()).toBeNull()
  })
})
