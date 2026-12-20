import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addMember, listMembers } from '../api/workspaces'
import { UserContext } from '../context/UserContext'
import { render } from '../test/render'
import ShareMenu from './ShareMenu'

vi.mock('../api/workspaces', () => ({ listMembers: vi.fn(), addMember: vi.fn() }))

const identity = { userId: 'u1', username: 'alice', displayName: 'Alice' }

beforeEach(() => {
  vi.mocked(listMembers).mockResolvedValue([
    { id: 'u1', displayName: 'Alice' },
    { id: 'u2', displayName: 'Bob' },
  ])
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

async function setup() {
  const user = userEvent.setup()
  render(
    <UserContext.Provider value={{ identity, logout: async () => {} }}>
      <ShareMenu workspaceId="w1" />
    </UserContext.Provider>,
  )
  await user.click(await screen.findByRole('button', { name: 'Share and members (2)' }))
  return { user, popup: await screen.findByRole('dialog', { name: 'Workspace members' }) }
}

describe('ShareMenu', () => {
  it('shows the member count on the button and lists the members, marking the current user', async () => {
    const { popup } = await setup()

    expect(within(popup).getByText('Bob')).toBeTruthy()
    expect(within(popup).getByText('(you)')).toBeTruthy()
  })

  it('adds a member by username and lists them', async () => {
    vi.mocked(addMember).mockResolvedValue({ member: { id: 'u3', displayName: 'Carol' }, outcome: 'added' })
    const { user, popup } = await setup()

    await user.type(within(popup).getByLabelText('Add a member by their username'), 'carol')
    await user.click(within(popup).getByRole('button', { name: 'Add' }))

    expect(addMember).toHaveBeenCalledWith('w1', 'carol')
    expect(await within(popup).findByText(/Carol was added/)).toBeTruthy()
    expect(within(popup).getByText('Carol')).toBeTruthy()
  })

  it('says so when the person is already a member', async () => {
    vi.mocked(addMember).mockResolvedValue({ member: { id: 'u2', displayName: 'Bob' }, outcome: 'alreadyMember' })
    const { user, popup } = await setup()

    await user.type(within(popup).getByLabelText('Add a member by their username'), 'bob')
    await user.click(within(popup).getByRole('button', { name: 'Add' }))

    expect(await within(popup).findByText('Bob is already a member.')).toBeTruthy()
  })

  it('shows the server answer when the person cannot be added', async () => {
    vi.mocked(addMember).mockRejectedValue(new Error('No user has that username.'))
    const { user, popup } = await setup()

    await user.type(within(popup).getByLabelText('Add a member by their username'), 'nobody')
    await user.click(within(popup).getByRole('button', { name: 'Add' }))

    expect((await within(popup).findByRole('alert')).textContent).toBe('No user has that username.')
  })

  it('keeps password managers away from the username field', async () => {
    const { popup } = await setup()

    const field = within(popup).getByLabelText('Add a member by their username')
    expect(field.getAttribute('autocomplete')).toBe('off')
    expect(field.getAttribute('data-bwignore')).toBe('true')
    expect(field.getAttribute('data-1p-ignore')).toBe('true')
    expect(field.getAttribute('data-lpignore')).toBe('true')
  })

  it('asks for a username before sending anything', async () => {
    const { user, popup } = await setup()

    await user.click(within(popup).getByRole('button', { name: 'Add' }))

    expect(within(popup).getByRole('alert').textContent).toBe('Enter a username.')
    expect(addMember).not.toHaveBeenCalled()
  })
})
