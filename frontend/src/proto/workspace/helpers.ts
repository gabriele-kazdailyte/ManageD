import type { Look } from './looks'

const FIGJAM_AVATARS = ['#ffd84d', '#ff8fbf', '#6aa9ff', '#5fd38a', '#a68bff', '#ff9f5a']

export function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || 'U'
}

function hash(text: string) {
  let value = 0
  for (const char of text) {
    value = (value * 31 + char.charCodeAt(0)) >>> 0
  }
  return value
}

export function avatarColors(look: Look, name: string): { background: string; color: string } {
  const h = hash(name)
  if (look.id === 'figteal') {
    return { background: '#cfe4e4', color: '#1f4a4d' }
  }
  return { background: FIGJAM_AVATARS[h % FIGJAM_AVATARS.length], color: '#18181b' }
}

export function protoPath(variant: number, workspaceId?: string) {
  return `/proto/workspace${workspaceId ? `/${encodeURIComponent(workspaceId)}` : ''}?v=${variant}`
}
