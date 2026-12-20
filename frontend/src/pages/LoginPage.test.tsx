import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '../test/render'
import LoginPage from './LoginPage'

const fetchMock = vi.fn<typeof fetch>()

function setup() {
  vi.stubGlobal('fetch', fetchMock)
  const onLoggedIn = vi.fn()
  const user = userEvent.setup()
  render(<LoginPage onLoggedIn={onLoggedIn} />)
  return { onLoggedIn, user }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

describe('LoginPage', () => {
  it('asks for the missing fields next to them and sends nothing', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByText('Enter your username.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('checks the sign-up rules before asking the server', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Create one' }))

    await user.type(screen.getByLabelText('Username'), 'a b')
    await user.type(screen.getByLabelText('Display name'), 'Alice')
    await user.type(screen.getByLabelText('Password'), 'short')
    await user.type(screen.getByLabelText('Confirm password'), 'different')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Use 3 to 32 letters, digits or underscores.')).toBeTruthy()
    expect(screen.getByText('Use at least 8 characters.')).toBeTruthy()
    expect(screen.getByText('The passwords do not match.')).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps the username but clears the passwords when switching forms', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText('Username'), 'alice')
    await user.type(screen.getByLabelText('Password'), 'secret-password')

    await user.click(screen.getByRole('button', { name: 'Create one' }))

    expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('alice')
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  })

  it('shows the server answer and clears the password when logging in fails', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: 'That username or password is wrong.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/problem+json' },
      }),
    )
    const { onLoggedIn, user } = setup()
    await user.type(screen.getByLabelText('Username'), 'alice')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')

    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect((await screen.findByRole('alert')).textContent).toContain('wrong')
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
    expect(onLoggedIn).not.toHaveBeenCalled()
  })

  it('says the server cannot be reached when the request cannot be sent', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const { user } = setup()
    await user.type(screen.getByLabelText('Username'), 'alice')
    await user.type(screen.getByLabelText('Password'), 'correct horse battery')

    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Unable to reach the server')
  })
})
