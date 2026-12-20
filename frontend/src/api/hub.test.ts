import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpError } from '@microsoft/signalr'
import { hubErrorMessage, isUnauthorized } from './hub'

describe('hubErrorMessage', () => {
  it('returns the text after the HubException marker', () => {
    const error = new Error("An unexpected error occurred invoking 'UpdateAsset' on the server. HubException: Title can't be empty.")

    expect(hubErrorMessage(error, 'fallback')).toBe("Title can't be empty.")
  })

  it('uses the last marker when the message has several', () => {
    const error = new Error('HubException: first HubException: second')

    expect(hubErrorMessage(error, 'fallback')).toBe('second')
  })

  it('returns an ordinary error message as it is', () => {
    expect(hubErrorMessage(new Error('Connection closed.'), 'fallback')).toBe('Connection closed.')
  })

  it('uses the fallback for a generic server error', () => {
    const error = new Error("An unexpected error occurred invoking 'UpdateAsset' on the server.")

    expect(hubErrorMessage(error, 'Could not save.')).toBe('Could not save.')
  })

  it('uses the fallback for an error with no message', () => {
    expect(hubErrorMessage(new Error(''), 'Could not save.')).toBe('Could not save.')
  })

  it('uses the fallback when the thrown value is not an Error', () => {
    expect(hubErrorMessage('boom', 'Could not save.')).toBe('Could not save.')
    expect(hubErrorMessage(undefined, 'Could not save.')).toBe('Could not save.')
  })
})

describe('createWorkspaceConnection', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('builds a connection that has not started yet', async () => {
    vi.stubEnv('VITE_BACKEND_ORIGIN', 'http://localhost:5093')
    vi.resetModules()
    const { createWorkspaceConnection } = await import('./hub')

    const connection = createWorkspaceConnection()

    expect(connection.state).toBe('Disconnected')
    expect(connection.baseUrl).toBe('http://localhost:5093/hubs/workspace')
  })
})

describe('isUnauthorized', () => {
  it('recognizes a 401 HttpError', () => {
    expect(isUnauthorized(new HttpError('Unauthorized', 401))).toBe(true)
    expect(isUnauthorized(new HttpError('Server error', 500))).toBe(false)
  })

  it('recognizes the 401 inside the negotiation error SignalR throws when starting', () => {
    const error = new Error("Failed to complete negotiation with the server: Error: Unauthorized: Status code '401'")

    expect(isUnauthorized(error)).toBe(true)
  })

  it('is false for other failures', () => {
    expect(isUnauthorized(new Error('Failed to fetch'))).toBe(false)
    expect(isUnauthorized("Status code '401'")).toBe(false)
  })
})
