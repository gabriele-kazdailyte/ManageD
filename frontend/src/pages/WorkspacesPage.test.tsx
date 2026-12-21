import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UserContext } from '../context/UserContext'
import { WorkspaceListProvider } from '../context/WorkspaceListContext'
import { render } from '../test/render'
import WorkspacesPage from './WorkspacesPage'

const identity = { userId: 'user-1', username: 'alice', displayName: 'Alice Doe' }
const fetchMock = vi.fn<typeof fetch>()

function json(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function setup(handlers: Record<string, () => Response> = {}) {
  let workspaces: { id: string; name: string; ownerId: string | null }[] = [{ id: 'w1', name: 'Launch', ownerId: identity.userId }]
  fetchMock.mockImplementation(async (input, init) => {
    const key = `${init?.method ?? 'GET'} ${String(input).split('?')[0]}`
    if (handlers[key]) {
      return handlers[key]()
    }
    if (key === 'GET /api/workspaces') {
      return json(200, workspaces)
    }
    if (key === 'DELETE /api/workspaces/w1') {
      workspaces = []
      return new Response(null, { status: 204 })
    }
    throw new Error(`Unexpected request: ${key}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  render(
    <UserContext.Provider value={{ identity, logout: async () => {} }}>
      <WorkspaceListProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<WorkspacesPage />} />
            <Route path="/workspaces/:workspaceId" element={<p>Opened a workspace</p>} />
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
  fetchMock.mockReset()
})

describe('WorkspacesPage (Home)', () => {
  it('greets the user and lists their workspaces', async () => {
    setup()

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Alice Doe')
    expect(await screen.findByRole('link', { name: /Launch/ })).toBeTruthy()
  })

  it('deletes a workspace only after the dialog is confirmed', async () => {
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Launch' }))

    const dialog = await screen.findByRole('dialog', { name: 'Delete workspace?' })
    expect(dialog.textContent).toContain('This action cannot be undone')
    expect(fetchMock).not.toHaveBeenCalledWith('/api/workspaces/w1', expect.anything())

    await user.click(within(dialog).getByRole('button', { name: 'Delete workspace' }))

    await waitFor(() => expect(screen.queryByRole('link', { name: /Launch/ })).toBeNull())
  })

  it('offers Delete only on workspaces the user owns, or that have no owner', async () => {
    setup({
      'GET /api/workspaces': () =>
        json(200, [
          { id: 'mine', name: 'Mine', ownerId: identity.userId },
          { id: 'theirs', name: 'Theirs', ownerId: 'someone-else' },
          { id: 'old', name: 'Old', ownerId: null },
        ]),
    })

    expect(await screen.findByRole('button', { name: 'Delete Mine' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete Old' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Delete Theirs' })).toBeNull()
    expect(screen.getByRole('link', { name: /Theirs/ })).toBeTruthy()
  })

  it('cannot be closed in any way while the workspace is being deleted', async () => {
    let finishDelete = () => {}
    const deleting = new Promise<Response>((resolve) => {
      finishDelete = () => resolve(new Response(null, { status: 204 }))
    })
    const user = setup({ 'DELETE /api/workspaces/w1': () => deleting as unknown as Response })
    await user.click(await screen.findByRole('button', { name: 'Delete Launch' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete workspace?' })
    expect(dialog.querySelector('.mantine-Modal-close')).not.toBeNull()

    await user.click(within(dialog).getByRole('button', { name: 'Delete workspace' }))

    await waitFor(() => expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(true))
    expect(dialog.querySelector('.mantine-Modal-close')).toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Delete workspace?' })).toBeTruthy()

    finishDelete()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('cancelling the dialog keeps the workspace', async () => {
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Launch' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete workspace?' })

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('link', { name: /Launch/ })).toBeTruthy()
  })

  it('creates a workspace from the New workspace card and opens it', async () => {
    const user = setup({ 'POST /api/workspaces': () => json(201, { id: 'w2', name: 'Roadmap' }) })

    await user.click(await screen.findByRole('button', { name: 'New workspace' }))
    await user.type(await screen.findByLabelText('Workspace name'), 'Roadmap')
    await user.click(screen.getByRole('button', { name: 'Create workspace' }))

    expect(await screen.findByText('Opened a workspace')).toBeTruthy()
  })

  it('keeps password managers away from the workspace name field', async () => {
    const user = setup()

    await user.click(await screen.findByRole('button', { name: 'New workspace' }))
    const field = await screen.findByLabelText('Workspace name')

    expect(field.getAttribute('autocomplete')).toBe('off')
    expect(field.getAttribute('data-bwignore')).toBe('true')
    expect(field.getAttribute('data-1p-ignore')).toBe('true')
    expect(field.getAttribute('data-lpignore')).toBe('true')
  })

  it('asks for a name before creating a workspace', async () => {
    const user = setup()

    await user.click(await screen.findByRole('button', { name: 'New workspace' }))
    await user.click(await screen.findByRole('button', { name: 'Create workspace' }))

    expect(screen.getByText('Enter a workspace name.')).toBeTruthy()
  })
})
