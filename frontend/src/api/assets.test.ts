import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadPresets } from './assets'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('loadPresets', () => {
  it('returns the presets from the server', async () => {
    const presets = [{ name: 'Daily standup', itemCount: 4 }]
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(presets), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadPresets()).resolves.toEqual(presets)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/assets/presets')
  })

  it('passes the abort signal on to fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('[]', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()

    await loadPresets(controller.signal)

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal)
  })

  it('throws with the HTTP status when the server answers with an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 500 })))

    await expect(loadPresets()).rejects.toThrow('Could not load presets (HTTP 500).')
  })
})
