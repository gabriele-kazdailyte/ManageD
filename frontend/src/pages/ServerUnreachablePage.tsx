import { Button } from '@mantine/core'
import { IconPlugConnectedX } from '@tabler/icons-react'
import AuthShell from '../components/AuthShell'

type ServerUnreachablePageProps = {
  onRetry: () => void
}

// Shown when the startup check can't reach the server, instead of the login form: logging in couldn't work
// either, and the user may well be logged in already.
function ServerUnreachablePage({ onRetry }: ServerUnreachablePageProps) {
  return (
    <AuthShell>
      <div className="auth-card auth-card--center">
        <span className="auth-card__icon" aria-hidden="true">
          <IconPlugConnectedX size={28} stroke={2} />
        </span>
        <h1>Can't reach the server</h1>
        <p className="auth-card__lead" role="alert">
          Check that the backend is running, then try again.
        </p>
        <Button size="md" fullWidth onClick={onRetry}>
          Try again
        </Button>
      </div>
    </AuthShell>
  )
}

export default ServerUnreachablePage
