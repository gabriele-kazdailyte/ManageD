import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { UserContext } from '../context/UserContext'
import { render } from '../test/render'
import Presence from './Presence'

const identity = { userId: 'alice', username: 'alice', displayName: 'Alice' }

afterEach(cleanup)

function setup(viewers: { userId: string; displayName: string }[]) {
  render(
    <UserContext.Provider value={{ identity, logout: async () => {} }}>
      <Presence viewers={viewers} />
    </UserContext.Provider>,
  )
}

describe('Presence', () => {
  it('shows nothing when nobody else is here', () => {
    setup([{ userId: 'alice', displayName: 'Alice' }])

    expect(screen.queryByRole('group')).toBeNull()
  })

  it('names the other people who are here, and leaves out the current user', () => {
    setup([
      { userId: 'alice', displayName: 'Alice' },
      { userId: 'bob', displayName: 'Bob' },
      { userId: 'carol', displayName: 'Carol' },
    ])

    expect(screen.getByRole('group', { name: 'Online now: Bob, Carol' })).toBeTruthy()
  })
})
