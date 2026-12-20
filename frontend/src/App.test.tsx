import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { render } from './test/render'

const alice = { id: 'user-1', username: 'alice', displayName: 'Alice Doe' }

const fetchMock = vi.fn<typeof fetch>()

type Handler = () => Response | Promise<Response>

function json(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// fetch throws a TypeError when the server can't be reached at all.
const unreachable: Handler = () => Promise.reject(new TypeError('Failed to fetch'))

// Answers each request from a "METHOD /path" table (query strings ignored), and fails the test on anything else.
function serve(handlers: Record<string, Handler>) {
  fetchMock.mockImplementation(async (input, init) => {
    const path = String(input).split('?')[0]
    const key = `${init?.method ?? 'GET'} ${path}`
    const handler = handlers[key]

    if (!handler) {
      throw new Error(`Unexpected request: ${key}`)
    }

    return handler()
  })
}

const loggedIn: Record<string, Handler> = {
  'GET /api/users/me': () => json(200, alice),
  'GET /api/workspaces': () => json(200, []),
}

function renderApp() {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const loginHeading = () => screen.findByRole('heading', { name: 'Log in to ManageD' })
const profileButton = () => screen.findByRole('button', { name: 'Alice Doe' })

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

describe('starting the app', () => {
  it('shows the login form when there is no session', async () => {
    serve({ 'GET /api/users/me': () => json(401) })

    renderApp()

    expect(await loginHeading()).toBeTruthy()
  })

  it('opens straight into the app when the session is valid', async () => {
    serve(loggedIn)

    renderApp()

    expect(await profileButton()).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Log in to ManageD' })).toBeNull()
  })

  it('offers to try again when the server is down, instead of the login form', async () => {
    serve({ 'GET /api/users/me': unreachable })
    const user = renderApp()

    expect(await screen.findByRole('heading', { name: "Can't reach the server" })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Log in to ManageD' })).toBeNull()

    serve(loggedIn)
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await profileButton()).toBeTruthy()
  })

  it('ignores and deletes the user that older versions saved in the browser', async () => {
    window.localStorage.setItem(
      'manageD.identity',
      JSON.stringify({ userId: alice.id, username: alice.username, displayName: alice.displayName }),
    )
    serve({ 'GET /api/users/me': () => json(401) })

    renderApp()

    expect(await loginHeading()).toBeTruthy()
    expect(window.localStorage.getItem('manageD.identity')).toBeNull()
  })
})

describe('logging in and out', () => {
  it('logging in shows the app', async () => {
    serve({
      'GET /api/users/me': () => json(401),
      'POST /api/users/login': () => json(200, alice),
      'GET /api/workspaces': () => json(200, []),
    })
    const user = renderApp()

    await user.type(await screen.findByLabelText('Username'), 'alice')
    await user.type(screen.getByLabelText('Password'), 'correct horse battery')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await profileButton()).toBeTruthy()
  })

  it('log out ends the session on the server and shows the login form', async () => {
    serve({ ...loggedIn, 'POST /api/users/logout': () => new Response(null, { status: 204 }) })
    const user = renderApp()

    await user.click(await profileButton())
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await loginHeading()).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/logout', { method: 'POST' })
  })

  it('stays logged in and says so when the server cannot end the session', async () => {
    serve({ ...loggedIn, 'POST /api/users/logout': unreachable })
    const user = renderApp()

    await user.click(await profileButton())
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't log out")
    expect(screen.queryByRole('heading', { name: 'Log in to ManageD' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy()
  })
})

describe('a session that ends while the app is open', () => {
  it('shows the login form, saying why, when a request gets a 401', async () => {
    // Logged out in another tab, for example: the session check passed, but the cookie is gone by the next request.
    serve({ ...loggedIn, 'GET /api/workspaces': () => json(401) })

    renderApp()

    expect(await loginHeading()).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('You were logged out. Log in again to continue.')
    expect(fetchMock).not.toHaveBeenCalledWith('/api/users/logout', expect.anything())
  })

  it('does not show that notice on a normal first visit', async () => {
    serve({ 'GET /api/users/me': () => json(401) })

    renderApp()

    expect(await loginHeading()).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('creating a workspace sends only its name', async () => {
    serve({ ...loggedIn, 'POST /api/workspaces': () => json(201, { id: 'ws-1', name: 'Roadmap' }) })
    const user = renderApp()

    // A workspace is created from the New workspace card on Home.
    await user.click(await screen.findByRole('button', { name: 'New workspace' }))
    await user.type(await screen.findByLabelText('Workspace name'), 'Roadmap')
    await user.click(screen.getByRole('button', { name: 'Create workspace' }))

    await vi.waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/workspaces', expect.objectContaining({ method: 'POST' })),
    )
    const [, init] = fetchMock.mock.calls.find(([url, request]) => url === '/api/workspaces' && request?.method === 'POST')!
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Roadmap' })
  })
})

describe('workspace owners', () => {
  it('shows Delete only on workspaces the user owns, or that have no owner', async () => {
    serve({
      ...loggedIn,
      'GET /api/workspaces': () =>
        json(200, [
          { id: 'mine', name: 'Mine', ownerId: alice.id },
          { id: 'theirs', name: 'Theirs', ownerId: 'someone-else' },
          { id: 'old', name: 'Old', ownerId: null },
        ]),
    })

    renderApp()

    expect(await screen.findByRole('button', { name: 'Delete Mine' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete Old' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Delete Theirs' })).toBeNull()
  })
})

describe('a slow server', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows nothing at first, then "Loading…" after a second', async () => {
    vi.useFakeTimers()
    fetchMock.mockReturnValue(new Promise<Response>(() => {}))

    renderApp()

    expect(screen.queryByRole('status')).toBeNull()

    await act(() => vi.advanceTimersByTimeAsync(1000))

    expect(screen.getByRole('status').textContent).toBe('Loading…')
  })
})
