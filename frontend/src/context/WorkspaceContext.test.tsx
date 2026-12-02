import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWorkspace, WorkspaceContext, type WorkspaceContextValue } from './WorkspaceContext'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useWorkspace', () => {
  it('throws when it is used outside a WorkspaceProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() => renderHook(() => useWorkspace())).toThrow('useWorkspace must be used within a WorkspaceProvider.')
  })

  it('returns the value from the provider', () => {
    const value: WorkspaceContextValue = {
      assets: [],
      viewers: [],
      isLoading: false,
      error: null,
      connectionStatus: 'connected',
      createAsset: vi.fn(),
      deleteAsset: vi.fn(),
      updateAsset: vi.fn(),
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
    )

    const { result } = renderHook(() => useWorkspace(), { wrapper })

    expect(result.current).toBe(value)
  })
})
