import { createContext, useContext } from 'react'
import type { User } from '../api/users'

export type UserIdentity = {
  userId: string
  username: string
  displayName: string
}

type UserContextValue = {
  identity: UserIdentity
  // Rejects when the server couldn't end the session; the user is still logged in then.
  logout: () => Promise<void>
}

// Where earlier versions saved the logged-in user. The server's session cookie replaced it.
const LEGACY_STORAGE_KEY = 'manageD.identity'

export const UserContext = createContext<UserContextValue | undefined>(undefined)

// Deletes what earlier versions saved, so the old user doesn't linger in the browser. Storage can be blocked
// (private windows, strict settings); there's nothing to clean up then.
export function forgetSavedIdentity() {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
    // Ignore: no access to storage means nothing was saved there either.
  }
}

// The server calls it `id`; the rest of the app has always called it `userId`.
export function toIdentity(user: User): UserIdentity {
  return { userId: user.id, username: user.username, displayName: user.displayName }
}

export function useUser(): UserContextValue {
  const context = useContext(UserContext)

  if (!context) {
    throw new Error('useUser must be used within a logged-in UserContext provider.')
  }

  return context
}
