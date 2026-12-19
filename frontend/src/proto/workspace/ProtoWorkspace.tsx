import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import '@fontsource-variable/inter'
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource-variable/bricolage-grotesque'
import '@mantine/core/styles.layer.css'
import { WorkspaceProvider } from '../../context/WorkspaceProvider'
import Picker from './Picker'
import Overview from './Overview'
import Shell from './Shell'
import ProtoSidebar from './Sidebar'
import { ViewContext, type View } from './view'
import { LOOKS, LOOK_ORDER, LookContext, themeFor } from './looks'
import './proto.css'
import './shell.css'
import './type.css'
import './v2.css'

function readVariant() {
  const value = Number.parseInt(new URLSearchParams(window.location.search).get('v') ?? '', 10)
  const index = LOOK_ORDER.findIndex((id) => LOOKS[id].num === value)
  return index >= 0 ? index : 0
}

// Throwaway harness: three looks for the workspace page behind a live picker.
export default function ProtoWorkspace() {
  const { workspaceId } = useParams()
  const [current, setCurrent] = useState(readVariant)
  const [view, setView] = useState<View>('board')

  const select = (index: number) => {
    if (index < 0 || index >= LOOK_ORDER.length) {
      return
    }
    setCurrent(index)
    const url = new URL(window.location.href)
    url.searchParams.set('v', String(LOOKS[LOOK_ORDER[index]].num))
    window.history.replaceState(null, '', url)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      const number = Number.parseInt(event.key, 10)
      const byNumber = LOOK_ORDER.findIndex((id) => LOOKS[id].num === number)
      if (byNumber >= 0) {
        select(byNumber)
      } else if (event.key === 'ArrowRight') {
        select((current + 1) % LOOK_ORDER.length)
      } else if (event.key === 'ArrowLeft') {
        select((current - 1 + LOOK_ORDER.length) % LOOK_ORDER.length)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const look = LOOKS[LOOK_ORDER[current]]

  return (
    <MantineProvider theme={themeFor(look)} forceColorScheme="light">
      <LookContext.Provider value={look}>
        <ViewContext.Provider value={{ view, setView }}>
        <div className="pw-app" data-look={look.id} data-family={look.family ?? look.id} data-layout={look.chrome === 'topbar' ? 'bar' : undefined} key={look.id}>
          <ProtoSidebar variant={look.num} />
          <main className="pw-main">
            {workspaceId ? (
              <WorkspaceProvider key={workspaceId} workspaceId={workspaceId}>
                <Shell workspaceId={workspaceId} />
              </WorkspaceProvider>
            ) : (
              <Overview variant={look.num} />
            )}
          </main>
        </div>
        </ViewContext.Provider>
      </LookContext.Provider>
      <Picker names={LOOK_ORDER.map((id) => LOOKS[id].name)} current={current} onChange={select} />
    </MantineProvider>
  )
}
