import { describe, expect, it } from 'vitest'
import { releaseNameForTag } from '../tools/release-name.js'

describe('release naming', () => {
  it('names a tagged release Zamok with a dotted version', () => {
    expect(releaseNameForTag('v1.19.0')).toBe('Zamok 1.19.0')
  })

  it('accepts a tag without the v prefix', () => {
    expect(releaseNameForTag('1.20.1')).toBe('Zamok 1.20.1')
  })
})
