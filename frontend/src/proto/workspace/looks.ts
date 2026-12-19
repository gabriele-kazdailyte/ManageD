import { createContext, useContext } from 'react'
import { Menu, Modal, Popover, TextInput, Tooltip, createTheme, type MantineColorsTuple } from '@mantine/core'

export type Hue = { bg: string; head: string; ink: string }
export type LookId = 'figteal' | 'figtype' | 'figui'

export type Look = {
  id: LookId
  name: string
  chrome: 'topbar'
  // How much colour lands on cards: none, by card type, or one hue per card.
  hueMode: 'none' | 'type' | 'cycle'
  heading: string
  // Looks that share FigJam's card shape and spacing.
  family?: 'figjam'
  // Swaps the dark buttons and accents for the teal palette.
  accent?: boolean
  // The Board / Calendar switch lives in the sidebar instead of the top bar, and the sidebar has no New workspace button.
  navViews?: boolean
  // v2: restyled calendar, dialogs, board states, resize handles and small screens.
  polish?: boolean
  // UI font stack, when it differs from the default.
  ui?: string
  hues: Hue[]
  typeHues: { todo: Hue; note: Hue }
  // Spacing and size of the canvas dots.
  dots: { gap: number; size: number }
}

const FONT_UI = "'Inter Variable', system-ui, sans-serif"
const FONT_UI_OPSZ = "'Inter Opsz', 'Inter Variable', system-ui, sans-serif"
const FONT_DISPLAY_OPSZ = "'Bricolage Opsz', 'Bricolage Grotesque Variable', system-ui, sans-serif"

const yellow: Hue = { bg: '#fff4b8', head: '#ffd84d', ink: '#4a3b00' }
const pink: Hue = { bg: '#ffdceb', head: '#ff8fbf', ink: '#5c1636' }
const blue: Hue = { bg: '#d6e8ff', head: '#6aa9ff', ink: '#0f2f63' }
const green: Hue = { bg: '#d6f6df', head: '#5fd38a', ink: '#0d4423' }
const violet: Hue = { bg: '#e6dcff', head: '#a68bff', ink: '#2c1a6b' }
const orange: Hue = { bg: '#ffe3cc', head: '#ff9f5a', ink: '#5a2a05' }

export const LOOKS: Record<LookId, Look> = {
  // Saturated FigJam cards, flat sidebar, and a typography pass: type scale, optical sizing, italics, wrapping, truncation.
  figtype: {
    id: 'figtype',
    family: 'figjam',
    navViews: true,
    name: 'v1 · Typography',
    chrome: 'topbar',
    hueMode: 'cycle',
    heading: FONT_DISPLAY_OPSZ,
    ui: FONT_UI_OPSZ,
    dots: { gap: 22, size: 1.2 },
    hues: [yellow, pink, blue, green, violet, orange],
    typeHues: { todo: blue, note: yellow },
  },
  // v6 (FigJam Bar + typography audit) in the colours of the teal mockup.
  figteal: {
    id: 'figteal',
    name: 'v0 · Teal',
    family: 'figjam',
    accent: true,
    chrome: 'topbar',
    hueMode: 'type',
    heading: FONT_DISPLAY_OPSZ,
    ui: FONT_UI_OPSZ,
    dots: { gap: 16, size: 1.3 },
    hues: [],
    typeHues: {
      todo: { bg: '#ffffff', head: '#ffffff', ink: '#1c2b2b' },
      note: { bg: '#fdf3c4', head: '#fbe9a0', ink: '#4a3b00' },
    },
  },
  // v1 plus the screens and states v1 left alone.
  figui: {
    id: 'figui',
    family: 'figjam',
    navViews: true,
    polish: true,
    name: 'v2 · Polished',
    chrome: 'topbar',
    hueMode: 'cycle',
    heading: FONT_DISPLAY_OPSZ,
    ui: FONT_UI_OPSZ,
    dots: { gap: 22, size: 1.2 },
    hues: [yellow, pink, blue, green, violet, orange],
    typeHues: { todo: blue, note: yellow },
  },
}

const TEAL_TILES = [
  { bg: '#388087', fg: '#ffffff' },
  { bg: '#6fb3b8', fg: '#1f4a4d' },
  { bg: '#c2edce', fg: '#1f6b4a' },
  { bg: '#badfe7', fg: '#1d5f7a' },
]

const TILE_HUES = [blue, yellow, pink, green, violet, orange]

// Colour of the letter tile that stands for a workspace, by its position in the list.
export function tileColors(look: Look, index: number): { bg: string; fg: string } {
  const hue = TILE_HUES[index % TILE_HUES.length]
  if (look.id === 'figteal') {
    return TEAL_TILES[index % TEAL_TILES.length]
  }
  return { bg: hue.head, fg: '#18181b' }
}

export const LOOK_ORDER: LookId[] = ['figteal', 'figtype', 'figui']

export function hueFor(look: Look, type: 'todo' | 'note', id: string): Hue {
  if (look.hueMode === 'cycle') {
    // Stable per card: a hash of the id picks the hue.
    const hash = Number.parseInt(id.replaceAll('-', '').slice(0, 8), 16) || 0
    // Notes lean yellow like real sticky notes, lists take the other hues.
    if (type === 'note') {
      return yellow
    }
    const lists = look.hues.filter((hue) => hue !== yellow)
    return lists[hash % lists.length]
  }
  return look.typeHues[type]
}

const teal: MantineColorsTuple = [
  '#eaf3f3',
  '#d5e6e8',
  '#b3d2d5',
  '#8dbbc0',
  '#68a3a9',
  '#4a9097',
  '#388087',
  '#2c6569',
  '#235155',
  '#1a3d40',
]

const ink: MantineColorsTuple = [
  '#f6f6f7',
  '#e6e6e9',
  '#d3d3d8',
  '#b6b6bd',
  '#8f8f98',
  '#6b6b74',
  '#18181b',
  '#0d0d0f',
  '#09090b',
  '#000000',
]

const LAYERED =
  '0 0 0 1px rgba(24, 24, 27, 0.06), 0 4px 8px rgba(24, 24, 27, 0.06), 0 20px 40px -12px rgba(24, 24, 27, 0.28)'

// Popovers, menus, dialogs, tooltips and inputs, so the overlays follow the same shape, type and shadow as the cards.
function polishComponents(look: Look) {
  return {
    Popover: Popover.extend({
      defaultProps: { radius: 20, offset: 10 },
      styles: { dropdown: { border: 0, boxShadow: LAYERED, padding: 16 } },
    }),
    Menu: Menu.extend({
      defaultProps: { radius: 18, offset: 10 },
      styles: {
        dropdown: { border: 0, boxShadow: LAYERED, padding: 6 },
        item: { borderRadius: 12, fontSize: 14, fontWeight: 500, padding: '9px 12px' },
        label: { fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '8px 12px 4px' },
      },
    }),
    Modal: Modal.extend({
      defaultProps: {
        radius: 28,
        padding: 'xl',
        overlayProps: { backgroundOpacity: 0.35, blur: 6 },
        transitionProps: { transition: 'pop', duration: 150 },
      },
      styles: {
        content: { boxShadow: LAYERED },
        title: { fontFamily: look.heading, fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' },
      },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: { radius: 10, color: 'dark' },
      styles: { tooltip: { fontSize: 12, fontWeight: 500, padding: '6px 10px' } },
    }),
    TextInput: TextInput.extend({
      defaultProps: { radius: 14 },
      styles: { label: { fontSize: 12, fontWeight: 600, marginBottom: 6 }, input: { fontSize: 14, minHeight: 40 } },
    }),
  }
}

export function themeFor(look: Look) {
  return createTheme({
    primaryColor: 'ink',
    primaryShade: 6,
    colors: { ink: look.accent ? teal : ink },
    fontFamily: look.ui ?? FONT_UI,
    headings: { fontFamily: look.heading, fontWeight: '700' },
    defaultRadius: 'lg',
    black: '#18181b',
    cursorType: 'pointer',
    components: {
      Button: { defaultProps: { radius: 'xl' } },
      ...(look.polish ? polishComponents(look) : {}),
    },
  })
}

export const LookContext = createContext<Look>(LOOKS.figteal)

export function useLook() {
  return useContext(LookContext)
}
