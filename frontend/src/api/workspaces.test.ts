import { afterEach, describe, expect, it, vi } from 'vitest'
import { addMember, listMembers } from './workspaces'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function mockFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('listMembers', () => {
  it('returns the members of the workspace', async () => {
    const members = [{ id: 'u1', displayName: 'Alice' }]
    const fetchMock = mockFetch(json(members))

    await expect(listMembers('ws-1')).resolves.toEqual(members)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/workspaces/ws-1/members')
  })

  it('passes the abort signal on to fetch', async () => {
    const fetchMock = mockFetch(json([]))
    const controller = new AbortController()

    await listMembers('ws-1', controller.signal)

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal)
  })

  it('escapes the workspace id in the URL', async () => {
    const fetchMock = mockFetch(json([]))

    await listMembers('a/b')

    expect(fetchMock.mock.calls[0][0]).toBe('/api/workspaces/a%2Fb/members')
  })

  it('throws the message from the problem details', async () => {
    mockFetch(json({ detail: 'Workspace not found.' }, 404))

    await expect(listMembers('ws-1')).rejects.toThrow('Workspace not found.')
  })

  it('throws a generic message when the error has no JSON body', async () => {
    mockFetch(new Response('Bad gateway', { status: 502 }))

    await expect(listMembers('ws-1')).rejects.toThrow('Could not load members (HTTP 502).')
  })

  it('throws a generic message when the problem details have no detail', async () => {
    mockFetch(json({ title: 'Not Found' }, 404))

    await expect(listMembers('ws-1')).rejects.toThrow('Could not load members (HTTP 404).')
  })
})

describe('addMember', () => {
  const member = { id: 'u2', displayName: 'Bob' }

  it('reports "added" when the server answers 201', async () => {
    const fetchMock = mockFetch(json(member, 201))

    await expect(addMember('ws-1', 'bob')).resolves.toEqual({ member, outcome: 'added' })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/workspaces/ws-1/members')
    expect(fetchMock.mock.calls[0][1]).toEqual({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'bob' }),
    })
  })

  it('reports "alreadyMember" when the server answers 200', async () => {
    mockFetch(json(member, 200))

    await expect(addMember('ws-1', 'bob')).resolves.toEqual({ member, outcome: 'alreadyMember' })
  })

  it('throws the message from the problem details', async () => {
    mockFetch(json({ detail: 'No user with that username exists.' }, 404))

    await expect(addMember('ws-1', 'nobody')).rejects.toThrow('No user with that username exists.')
  })

  it('throws a generic message when there is no detail', async () => {
    mockFetch(new Response('', { status: 500 }))

    await expect(addMember('ws-1', 'bob')).rejects.toThrow('Could not add the member (HTTP 500).')
  })
})
