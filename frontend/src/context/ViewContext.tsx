import { createContext, useContext } from 'react'

export type WorkspaceView = 'board' | 'calendar'

type ViewContextValue = {
  view: WorkspaceView
  setView: (view: WorkspaceView) => void
}

// Which view of a workspace is showing. The sidebar switches it and the workspace page reads it.
export const ViewContext = createContext<ViewContextValue>({ view: 'board', setView: () => {} })

export function useView() {
  return useContext(ViewContext)
}
