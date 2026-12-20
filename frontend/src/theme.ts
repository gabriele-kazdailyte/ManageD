import { Menu, Modal, PasswordInput, Popover, TextInput, Tooltip, createTheme, type MantineColorsTuple } from '@mantine/core'

// The brand teal. Mantine's "primary" colour, so every filled button, checkbox and progress bar is teal.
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

export const FONT_UI = "'Inter Opsz', 'Inter Variable', system-ui, sans-serif"
export const FONT_DISPLAY = "'Bricolage Opsz', 'Bricolage Grotesque Variable', system-ui, sans-serif"

const LAYERED =
  '0 0 0 1px rgba(28, 43, 43, 0.06), 0 4px 8px rgba(28, 43, 43, 0.06), 0 20px 40px -12px rgba(28, 43, 43, 0.28)'

export const theme = createTheme({
  primaryColor: 'teal',
  primaryShade: 6,
  colors: { teal },
  fontFamily: FONT_UI,
  headings: { fontFamily: FONT_DISPLAY, fontWeight: '700' },
  defaultRadius: 'lg',
  black: '#1c2b2b',
  cursorType: 'pointer',
  components: {
    Button: { defaultProps: { radius: 'xl' } },
    // Overlays share the cards' shape and shadow.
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
        title: { fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' },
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
    // The same look as TextInput, so a form with both has labels and fields of one size.
    PasswordInput: PasswordInput.extend({
      defaultProps: { radius: 14 },
      styles: { label: { fontSize: 12, fontWeight: 600, marginBottom: 6 }, input: { fontSize: 14, minHeight: 40 } },
    }),
  },
})
