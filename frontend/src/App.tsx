import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { Route, Routes, useNavigate } from 'react-router-dom'
import DelayedLoading from './components/DelayedLoading'
import Layout from './components/Layout'
import { getMe, logout as endSession } from './api/users'
import { UserContext, forgetSavedIdentity, toIdentity, type UserIdentity } from './context/UserContext'
import LoginPage from './pages/LoginPage'
import ServerUnreachablePage from './pages/ServerUnreachablePage'
import WorkspacesPage from './pages/WorkspacesPage'
import { WorkspaceListProvider } from './context/WorkspaceListContext'
import './App.css'

// The workspace page pulls in React Flow, the largest dependency. Loading it on demand keeps the login page and
// the workspace list light.
const WorkspacePage = lazy(() => import('./pages/WorkspacePage'))
// PROTO-WORKSPACE-START (throwaway design exploration; revert with the matching END fence)
const ProtoWorkspace = import.meta.env.DEV ? lazy(() => import('./proto/workspace/ProtoWorkspace')) : null
const ProtoAuth = import.meta.env.DEV ? lazy(() => import('./proto/workspace/ProtoAuth')) : null
// PROTO-WORKSPACE-END

// Who is logged in is decided by the server's session cookie, which the app can't read. So on start it asks.
type Session =
  | { status: 'loading' }
  | { status: 'loggedOut' }
  | { status: 'unreachable' }
  | { status: 'loggedIn'; identity: UserIdentity }

function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' })
  // Bumped by "Try again" to run the session check once more.
  const [checkCount, setCheckCount] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    forgetSavedIdentity()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    getMe(controller.signal)
      .then((user) => {
        setSession(user ? { status: 'loggedIn', identity: toIdentity(user) } : { status: 'loggedOut' })
      })
      .catch(() => {
        // A cancelled check (the effect re-ran) isn't a failure; anything else means the server couldn't answer.
        if (!controller.signal.aborted) {
          setSession({ status: 'unreachable' })
        }
      })

    return () => controller.abort()
  }, [checkCount])

  const retry = useCallback(() => {
    setSession({ status: 'loading' })
    setCheckCount((count) => count + 1)
  }, [])

  const handleLoggedIn = useCallback((identity: UserIdentity) => {
    setSession({ status: 'loggedIn', identity })
  }, [])

  // Throws when the server couldn't end the session. The user then stays logged in on screen too: showing the
  // login form while the cookie still works would let the next person on a shared computer reload into the account.
  const logout = useCallback(async () => {
    await endSession()

    setSession({ status: 'loggedOut' })
    // Back to "/", so whoever logs in next doesn't land on a workspace they may not belong to.
    navigate('/', { replace: true })
  }, [navigate])

  // Not the login form, so someone who is already logged in doesn't see it flash.
  if (session.status === 'loading') {
    return <DelayedLoading />
  }

  if (session.status === 'unreachable') {
    return <ServerUnreachablePage onRetry={retry} />
  }

  if (session.status === 'loggedOut') {
    return <LoginPage onLoggedIn={handleLoggedIn} />
  }

  const { identity } = session

  return (
    <UserContext.Provider value={{ identity, logout }}>
      <WorkspaceListProvider key={identity.userId}>
        <Routes>
          {/* PROTO-WORKSPACE-START */}
          {ProtoWorkspace ? (
            <Route
              path="/proto/workspace/:workspaceId?"
              element={
                <Suspense fallback={null}>
                  <ProtoWorkspace />
                </Suspense>
              }
            />
          ) : null}
          {ProtoAuth ? (
            <Route
              path="/proto/auth"
              element={
                <Suspense fallback={null}>
                  <ProtoAuth />
                </Suspense>
              }
            />
          ) : null}
          {/* PROTO-WORKSPACE-END */}
          <Route element={<Layout />}>
            <Route path="/" element={<WorkspacesPage />} />
            <Route
              path="/workspaces/:workspaceId"
              element={
                <Suspense fallback={null}>
                  <WorkspacePage />
                </Suspense>
              }
            />
          </Route>
        </Routes>
      </WorkspaceListProvider>
    </UserContext.Provider>
  )
}

export default App
