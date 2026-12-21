/* eslint-disable react-refresh/only-export-components */
import { render as rtlRender, type RenderOptions } from '@testing-library/react'
import { MantineProvider, Modal, mergeThemeOverrides } from '@mantine/core'
import type { ReactElement, ReactNode } from 'react'
import { theme } from '../theme'

// Dialogs close at once in tests, instead of fading out over 150 ms.
const testTheme = mergeThemeOverrides(theme, {
  components: { Modal: Modal.extend({ defaultProps: { transitionProps: { duration: 0 } } }) },
})

function Providers({ children }: { children: ReactNode }) {
  return (
    <MantineProvider theme={testTheme} forceColorScheme="light" env="test">
      {children}
    </MantineProvider>
  )
}

// Like Testing Library's render, with the Mantine provider around the component.
export function render(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return rtlRender(ui, { wrapper: Providers, ...options })
}
