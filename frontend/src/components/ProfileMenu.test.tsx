import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UserContext } from '../context/UserContext'
import ProfileMenu from './ProfileMenu'

const identity = { userId: 'user-1', username: 'alice', displayName: 'Alice Doe' }

function setup(compact = false) {
  const logout = vi.fn()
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

  it('the compact button names the user for screen readers', () => {
    setup(true)

    expect(screen.getByRole('button', { name: 'Profile: Alice Doe' })).toBeTruthy()
  })
})
