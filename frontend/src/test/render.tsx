/* eslint-disable react-refresh/only-export-components */
import { render as rtlRender, type RenderOptions } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { ReactElement, ReactNode } from 'react'
import { theme } from '../theme'

function Providers({ children }: { children: ReactNode }) {
  return (
    <MantineProvider theme={theme} forceColorScheme="light" env="test">
      {children}
    </MantineProvider>
  )
}

// Like Testing Library's render, with the Mantine provider around the component.
export function render(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return rtlRender(ui, { wrapper: Providers, ...options })
}
