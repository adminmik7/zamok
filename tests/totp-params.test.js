import { describe, expect, it, vi } from 'vitest'

const { generateTotp } = vi.hoisted(() => ({
  generateTotp: vi.fn(async () => ({ code: '123456', remaining: 30, period: 30 }))
}))

vi.mock('../src/core/otp.js', () => ({ generateTotp }))

const { detailScreen } = await import('../src/ui/screens/detail.js')

const base = {
  id: '1',
  type: 'otp',
  title: 'Код',
  totpSecret: 'ABC',
  category: 'other',
  favorite: false,
  notes: '',
  updatedAt: Date.now()
}

describe('totp detail', () => {
  it('generates the code with the parameters stored on the record', async () => {
    generateTotp.mockClear()
    const view = detailScreen({
      item: { ...base, totpDigits: 8, totpPeriod: 60, totpAlgorithm: 'SHA256' },
      onBack: vi.fn(),
      onEdit: vi.fn(),
      onOpenUrl: vi.fn()
    })

    await vi.waitFor(() => expect(generateTotp.mock.calls[0]).toEqual(['ABC', 8, 60, 'SHA256']))
    view.element.remove()
  })
})
