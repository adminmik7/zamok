import { describe, expect, it } from 'vitest'

const byText = (root, text) => [...root.querySelectorAll('button')].find((node) => node.textContent.includes(text))
const byAria = (root, label) => root.querySelector(`button[aria-label="${label}"]`)

async function waitFor(check, timeout = 8000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    const result = check()
    if (result) return result
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('waitFor timeout')
}

describe('new record focus', () => {
  it('does not focus an input when a new card record opens', async () => {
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
    await waitFor(() => byText(root, 'Банковская карта'))
    byText(root, 'Банковская карта').click()
    await waitFor(() => byAria(root, 'Отмена'))

    expect(root.contains(document.activeElement)).toBe(false)
  })
})
