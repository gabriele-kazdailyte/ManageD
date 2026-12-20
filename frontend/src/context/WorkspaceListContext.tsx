import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { apiFetch } from '../api/session'

export type Workspace = {
  id: string
  name: string
  // Only the owner can delete the workspace or add members. Null for workspaces made before owners existed,
  // which any member can manage.
  ownerId: string | null
}

type WorkspaceListContextValue = {
  workspaces: Workspace[]
  isLoading: boolean
  error: string | null
  reload: () => void
  deleteWorkspace: (workspaceId: string) => Promise<void>
}

const WorkspaceListContext = createContext<WorkspaceListContextValue | undefined>(undefined)

export function WorkspaceListProvider({ children }: { children: ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  const startLoad = useCallback(() => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    // The server lists the logged-in user's workspaces. App remounts this provider when a different user logs in.
    apiFetch('/api/workspaces', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Could not load workspaces (HTTP ${response.status}).`)
        }
        return response.json() as Promise<Workspace[]>
      })
      .then(setWorkspaces)
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name === 'AbortError') {
          return
        }
        setError(loadError instanceof Error ? loadError.message : 'Could not load workspaces.')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })
  }, [])

  const reload = useCallback(() => {
    setIsLoading(true)
    setError(null)
    startLoad()
  }, [startLoad])

  const deleteWorkspace = useCallback(async (workspaceId: string) => {
    const response = await apiFetch(`/api/workspaces/${encodeURIComponent(workspaceId)}`, {
      method: 'DELETE',
    })

    if (!response.ok && response.status !== 404) {
      throw new Error(`Could not delete the workspace (HTTP ${response.status}).`)
    }

    setWorkspaces((current) => current.filter((workspace) => workspace.id !== workspaceId))
  }, [])

  useEffect(() => {
    startLoad()
    return () => controllerRef.current?.abort()
  }, [startLoad])

  return (
    <WorkspaceListContext.Provider value={{ workspaces, isLoading, error, reload, deleteWorkspace }}>
      {children}
    </WorkspaceListContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspaceList() {
  const context = useContext(WorkspaceListContext)
  if (!context) {
    throw new Error('useWorkspaceList must be used within a WorkspaceListProvider.')
  }
  return context
}

// The name of a workspace, or null when the list isn't loaded yet (or there is no list, as in a bare test).
// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspaceName(workspaceId: string): string | null {
  const context = useContext(WorkspaceListContext)
  return context?.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? null
}
