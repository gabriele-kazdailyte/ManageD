import { describe, expect, it } from 'vitest'
import { iconLetter, WS_TILES } from './workspaceStyle'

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
