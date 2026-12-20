import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch, reportSessionEnded, setSessionEndedHandler } from './session'

const fetchMock = vi.fn<typeof fetch>()
const sessionEnded = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  setSessionEndedHandler(sessionEnded)
})

afterEach(() => {
  setSessionEndedHandler(null)
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  sessionEnded.mockReset()
})

describe('apiFetch', () => {
  it('passes the request on and returns the response', async () => {
    const response = new Response('[]', { status: 200 })
    fetchMock.mockResolvedValue(response)
    const init = { method: 'POST', body: '{}' }

    await expect(apiFetch('/api/workspaces', init)).resolves.toBe(response)
    expect(fetchMock).toHaveBeenCalledWith('/api/workspaces', init)
    expect(sessionEnded).not.toHaveBeenCalled()
  })

  it('reports an ended session on a 401, and still returns the response', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }))

    const response = await apiFetch('/api/workspaces')

    expect(response.status).toBe(401)
    expect(sessionEnded).toHaveBeenCalledTimes(1)
  })

  it('does not treat other errors as an ended session', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }))

    await apiFetch('/api/workspaces/x/members')

    expect(sessionEnded).not.toHaveBeenCalled()
  })
})

describe('reportSessionEnded', () => {
  it('does nothing when no handler is registered', () => {
    setSessionEndedHandler(null)

    expect(() => reportSessionEnded()).not.toThrow()
    expect(sessionEnded).not.toHaveBeenCalled()
  })
})
