import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UserContext } from '../context/UserContext'
import { render } from '../test/render'
import ProfileMenu from './ProfileMenu'

const identity = { userId: 'user-1', username: 'alice', displayName: 'Alice Doe' }

function setup(compact = false, logout = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)) {
  const user = userEvent.setup()
  render(
    <UserContext.Provider value={{ identity, logout }}>
      <ProfileMenu compact={compact} />
    </UserContext.Provider>,
  )
  return { logout, user }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('ProfileMenu', () => {
  it('shows the names and user ID when opened, with focus on Copy ID', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Alice Doe' }))

    const popup = screen.getByRole('dialog', { name: 'Your profile' })
    expect(popup.textContent).toContain('@alice')
    expect(popup.textContent).toContain('user-1')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copy ID' }))
  })

  it('Escape closes it and puts focus back on the profile button', async () => {
    const { user } = setup()
    const button = screen.getByRole('button', { name: 'Alice Doe' })

    await user.click(button)
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('a click outside closes it', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Alice Doe' }))
    await user.click(document.body)

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Log out calls logout', async () => {
    const { logout, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Alice Doe' }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(logout).toHaveBeenCalledTimes(1)
  })

  it('Log out shows that it is working and cannot be clicked twice', async () => {
    const { user } = setup(false, vi.fn(() => new Promise<void>(() => {})))

    await user.click(screen.getByRole('button', { name: 'Alice Doe' }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    const button = screen.getByRole('button', { name: 'Logging out…' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })

  it('a failed log out says the user is still logged in and lets them try again', async () => {
    const logout = vi.fn<() => Promise<void>>().mockRejectedValue(new Error('Failed to fetch'))
    const { user } = setup(false, logout)

    await user.click(screen.getByRole('button', { name: 'Alice Doe' }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect((await screen.findByRole('alert')).textContent).toContain("you're still logged in")
    const button = screen.getByRole('button', { name: 'Log out' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)

    await user.click(button)
    expect(logout).toHaveBeenCalledTimes(2)
  })

  it('reopening the menu clears an old log out failure', async () => {
    const { user } = setup(false, vi.fn<() => Promise<void>>().mockRejectedValue(new Error('Failed to fetch')))
    const profile = screen.getByRole('button', { name: 'Alice Doe' })

    await user.click(profile)
    await user.click(screen.getByRole('button', { name: 'Log out' }))
    await screen.findByRole('alert')
    await user.keyboard('{Escape}')
    await user.click(profile)

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('Copy ID copies the user ID and says so', async () => {
    const { user } = setup()
    // userEvent.setup() puts its own clipboard in place, so the spy goes on after it.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)

    await user.click(screen.getByRole('button', { name: 'Alice Doe' }))
    await user.click(screen.getByRole('button', { name: 'Copy ID' }))

    expect(writeText).toHaveBeenCalledWith('user-1')
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy()
  })

  it('says to copy the ID by hand when the browser does not allow copying', async () => {
    const { user } = setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))

    await user.click(screen.getByRole('button', { name: 'Alice Doe' }))
    await user.click(screen.getByRole('button', { name: 'Copy ID' }))

    expect(await screen.findByText(/Select the ID above and copy it by hand/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeTruthy()
  })

  it('the compact button names the user for screen readers', () => {
    setup(true)

    expect(screen.getByRole('button', { name: 'Profile: Alice Doe' })).toBeTruthy()
  })
})
