import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { listMembers, type Member } from '../api/workspaces'
import { UserContext } from '../context/UserContext'
import MembersPanel from './MembersPanel'

vi.mock('../api/workspaces', () => ({ listMembers: vi.fn(), addMember: vi.fn() }))

const alice: Member = { id: 'alice', displayName: 'Alice', isOwner: true }
const bob: Member = { id: 'bob', displayName: 'Bob', isOwner: false }

async function openPanelAs(userId: string, members: Member[]) {
  vi.mocked(listMembers).mockResolvedValue(members)
  const identity = { userId, username: userId, displayName: userId }
  const user = userEvent.setup()
  render(
    <UserContext.Provider value={{ identity, logout: vi.fn() }}>
      <MembersPanel workspaceId="ws-1" />
    </UserContext.Provider>,
  )

  await user.click(await screen.findByRole('button', { name: `Members (${members.length})` }))
}

afterEach(() => {
  cleanup()
  vi.mocked(listMembers).mockReset()
})

describe('MembersPanel ownership', () => {
  it('marks the owner in the list', async () => {
    await openPanelAs('bob', [alice, bob])

    const owner = screen.getByText('Owner')
    expect(owner.closest('li')?.textContent).toContain('Alice')
    expect(screen.getAllByText('Owner')).toHaveLength(1)
  })

  it('lets the owner add members', async () => {
    await openPanelAs('alice', [alice, bob])

    expect(screen.getByLabelText('Add a member by their username')).toBeTruthy()
    expect(screen.queryByText('Only the owner can add members.')).toBeNull()
  })

  it('tells other members only the owner can add people, without the form', async () => {
    await openPanelAs('bob', [alice, bob])

    expect(screen.getByText('Only the owner can add members.')).toBeTruthy()
    expect(screen.queryByLabelText('Add a member by their username')).toBeNull()
  })

  it('lets any member add people to a workspace from before owners existed', async () => {
    await openPanelAs('bob', [{ ...alice, isOwner: false }, bob])

    expect(screen.getByLabelText('Add a member by their username')).toBeTruthy()
    expect(screen.queryByText('Owner')).toBeNull()
  })
})
