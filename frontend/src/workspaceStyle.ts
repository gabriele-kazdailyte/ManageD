export const WS_TILES = [
  { bg: 'var(--ws-teal-bg)', fg: 'var(--ws-teal-text)' },
  { bg: 'var(--ws-mid-bg)', fg: 'var(--ws-mid-text)' },
  { bg: 'var(--ws-mint-bg)', fg: 'var(--ws-mint-text)' },
  { bg: 'var(--ws-blue-bg)', fg: 'var(--ws-blue-text)' },
]

export function iconLetter(name: string) {
  return name.trim().charAt(0).toUpperCase() || 'W'
}

// The light colours a calendar chip takes from the list it belongs to, so chips of one list look alike.
const CHIP_COLORS = [
  { bg: '#e3eeee', fg: '#1f4a4d' },
  { bg: '#d9f3e3', fg: '#1f6b4a' },
  { bg: '#e3f1f6', fg: '#1d5f7a' },
  { bg: '#fdf3c4', fg: '#4a3b00' },
]

export function chipColors(assetId: string) {
  let hash = 0
  for (const char of assetId) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }

  return CHIP_COLORS[hash % CHIP_COLORS.length]
}
