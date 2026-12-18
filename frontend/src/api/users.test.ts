import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getMe, logout } from './users'

const alice = { id: 'user-1', username: 'alice', displayName: 'Alice Doe' }

const fetchMock = vi.fn<typeof fetch>()

function respond(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

describe('getMe', () => {
  it('returns the user of the session', async () => {
    respond(200, alice)

    await expect(getMe()).resolves.toEqual(alice)
    expect(fetchMock).toHaveBeenCalledWith('/api/users/me', expect.anything())
  })

  it('returns null when there is no session', async () => {
    respond(401)

    await expect(getMe()).resolves.toBeNull()
  })

  it('throws when the server fails, instead of treating it as logged out', async () => {
    respond(502)

    await expect(getMe()).rejects.toThrow('Unable to reach the server')
  })

  it('passes the abort signal on', async () => {
    respond(401)
    const controller = new AbortController()

    await getMe(controller.signal)

    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal)
  })
})

describe('logout', () => {
  it('posts to the logout endpoint', async () => {
    respond(204)

    await logout()

    expect(fetchMock).toHaveBeenCalledWith('/api/users/logout', { method: 'POST' })
  })

  it('throws when the server fails', async () => {
    respond(500)

    await expect(logout()).rejects.toThrow()
  })
})
