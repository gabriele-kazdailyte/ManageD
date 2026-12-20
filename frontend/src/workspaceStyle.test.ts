import { describe, expect, it } from 'vitest'
import { chipColors, iconLetter, WS_TILES } from './workspaceStyle'

describe('iconLetter', () => {
  it('returns the first letter in capitals', () => {
    expect(iconLetter('marketing')).toBe('M')
  })

  it('ignores spaces at the start', () => {
    expect(iconLetter('  design team')).toBe('D')
  })

  it('falls back to W for an empty or blank name', () => {
    expect(iconLetter('')).toBe('W')
    expect(iconLetter('   ')).toBe('W')
  })
})

describe('WS_TILES', () => {
  it('has a background and a text colour for every tile', () => {
    expect(WS_TILES.length).toBeGreaterThan(0)

    for (const tile of WS_TILES) {
      expect(tile.bg).toMatch(/^var\(--ws-/)
      expect(tile.fg).toMatch(/^var\(--ws-/)
    }
  })
})

describe('chipColors', () => {
  it('gives the same list the same colours every time', () => {
    expect(chipColors('asset-1')).toEqual(chipColors('asset-1'))
  })

  it('always returns a background and a text colour', () => {
    for (const id of ['a', 'b', 'asset-42', '9f8e7d6c-0000-4000-8000-000000000000']) {
      expect(chipColors(id).bg).toMatch(/^#[0-9a-f]{6}$/)
      expect(chipColors(id).fg).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
