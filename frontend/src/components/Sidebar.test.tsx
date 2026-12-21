import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UserContext } from '../context/UserContext'
import { ViewContext, useView, type WorkspaceView } from '../context/ViewContext'
import { WorkspaceListProvider } from '../context/WorkspaceListContext'
import { render } from '../test/render'
import Sidebar from './Sidebar'

const identity = { userId: 'user-1', username: 'alice', displayName: 'Alice Doe' }

function CurrentView() {
  return <p data-testid="view">{useView().view}</p>
}

function Harness() {
  const [view, setView] = useState<WorkspaceView>('board')
  return (
    <ViewContext.Provider value={{ view, setView }}>
      <Sidebar />
      <CurrentView />
    </ViewContext.Provider>
  )
}

function setup(path: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(
        JSON.stringify([
          { id: 'w1', name: 'Launch' },
          { id: 'w2', name: 'Marketing' },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ),
  )
  const user = userEvent.setup()
  render(
    <UserContext.Provider value={{ identity, logout: async () => {} }}>
      <WorkspaceListProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="*" element={<Harness />} />
          </Routes>
        </MemoryRouter>
      </WorkspaceListProvider>
    </UserContext.Provider>,
  )
  return user
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Sidebar', () => {
  it('lists the workspaces and has no button for creating one', async () => {
    setup('/')

    expect(await screen.findByRole('link', { name: 'Launch' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Marketing' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /new workspace/i })).toBeNull()
  })

  it('calls the main page Home and marks it as the current page', async () => {
    setup('/')

    const home = await screen.findByRole('link', { name: 'Home' })
    expect(home.getAttribute('aria-current')).toBe('page')
  })

  it('shows the Board and Calendar views only inside a workspace', async () => {
    setup('/')
    await screen.findByRole('link', { name: 'Launch' })
    expect(screen.queryByRole('group', { name: 'Workspace view' })).toBeNull()

    cleanup()
    setup('/workspaces/w1')

    const views = await screen.findByRole('group', { name: 'Workspace view' })
    expect(within(views).getByRole('button', { name: 'Board' }).getAttribute('aria-pressed')).toBe('true')
    expect(within(views).getByRole('button', { name: 'Calendar' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('switching the view updates the shared view', async () => {
    const user = setup('/workspaces/w1')

    await user.click(await screen.findByRole('button', { name: 'Calendar' }))

    expect(screen.getByTestId('view').textContent).toBe('calendar')
    expect(screen.getByRole('button', { name: 'Calendar' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('marks the open workspace as the current page', async () => {
    setup('/workspaces/w2')

    const link = await screen.findByRole('link', { name: 'Marketing' })
    expect(link.getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: 'Launch' }).getAttribute('aria-current')).toBeNull()
  })

  it('keeps a name on every row when collapsed, since the text is hidden', async () => {
    const user = setup('/workspaces/w1')
    await screen.findByRole('link', { name: 'Launch' })

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))

    expect(screen.getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Board' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Calendar' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Launch' }).getAttribute('aria-label')).toBe('Launch')
    expect(screen.getByRole('link', { name: 'Marketing' }).getAttribute('aria-label')).toBe('Marketing')
  })

  it('collapses to icons and expands again', async () => {
    const user = setup('/')
    await screen.findByRole('link', { name: 'Launch' })

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))

    expect(screen.getByRole('complementary', { name: 'Workspaces' }).hasAttribute('data-collapsed')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(screen.getByRole('complementary', { name: 'Workspaces' }).hasAttribute('data-collapsed')).toBe(false)
  })
})
