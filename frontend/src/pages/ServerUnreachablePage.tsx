// Shares the login page's card, since it shows in the same place: before anyone is logged in.
import './LoginPage.css'

type ServerUnreachablePageProps = {
  onRetry: () => void
}

// Shown when the startup check can't reach the server, instead of the login form: logging in couldn't work
// either, and the user may well be logged in already.
function ServerUnreachablePage({ onRetry }: ServerUnreachablePageProps) {
  return (
    <div className="login-page">
      <div className="login-form">
        <h1>Can't reach the server</h1>
        <p className="login-form__hint" role="alert">
          Check that the backend is running, then try again.
        </p>
        <button type="button" className="login-form__submit" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  )
}

export default ServerUnreachablePage
