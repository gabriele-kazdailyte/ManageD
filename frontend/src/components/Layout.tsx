import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { ViewContext, type WorkspaceView } from '../context/ViewContext'
import Sidebar from './Sidebar'
import './Layout.css'

function Layout() {
  const [view, setView] = useState<WorkspaceView>('board')

  return (
    <ViewContext.Provider value={{ view, setView }}>
      <div id="app">
        <Sidebar />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </ViewContext.Provider>
  )
}

export default Layout
