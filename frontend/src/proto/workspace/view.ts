import { createContext, useContext } from 'react'

export type View = 'board' | 'calendar'

// Which view of the workspace is showing. It lives above both the sidebar and the page, since either can switch it.
export const ViewContext = createContext<{ view: View; setView: (view: View) => void }>({
  view: 'board',
  setView: () => {},
})

export function useView() {
  return useContext(ViewContext)
}
