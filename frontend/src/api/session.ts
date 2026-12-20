// Every endpoint except login, register and logout needs a session. When one answers 401 the session is gone:
// logged out in another tab, expired, or the account was deleted. The app registers a handler that shows the login
// form, and requests that need a login go through apiFetch so none of them can miss it.

type SessionEndedHandler = () => void

let onSessionEnded: SessionEndedHandler | null = null

export function setSessionEndedHandler(handler: SessionEndedHandler | null) {
  onSessionEnded = handler
}

export function reportSessionEnded() {
  onSessionEnded?.()
}

// Not for login: there a 401 means a wrong password, not an ended session.
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init)

  if (response.status === 401) {
    reportSessionEnded()
  }

  return response
}
