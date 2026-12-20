import { useState } from 'react'
import { Button, PasswordInput, TextInput } from '@mantine/core'
import { login, register } from '../api/users'
import AuthShell from '../components/AuthShell'
import { toIdentity, type UserIdentity } from '../context/UserContext'

type Mode = 'login' | 'register'

type LoginPageProps = {
  onLoggedIn: (identity: UserIdentity) => void
  // Why the form is showing, when it isn't the first visit (for example, the session ended).
  notice?: string
}

// The same limits the backend checks (RegisterUserRequest). The browser checks them first so mistakes show
// up straight away; the server still checks everything, so these are only for convenience.
const USERNAME_MIN = 3
const USERNAME_MAX = 32
const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/
const PASSWORD_MIN = 8
const PASSWORD_MAX = 128
const DISPLAY_NAME_MAX = 32

type FieldErrors = Partial<Record<'username' | 'displayName' | 'password' | 'confirmPassword', string>>

function LoginPage({ onLoggedIn, notice }: LoginPageProps) {
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)

  const isRegister = mode === 'register'

  // The username is kept when switching, the passwords aren't, so a typed password never moves between forms.
  const switchMode = (nextMode: Mode) => {
    setMode(nextMode)
    setPassword('')
    setConfirmPassword('')
    setFieldErrors({})
    setError(null)
  }

  const validate = () => {
    const next: FieldErrors = {}
    const name = username.trim()

    if (!name) {
      next.username = 'Enter your username.'
    } else if (isRegister && (name.length < USERNAME_MIN || name.length > USERNAME_MAX || !USERNAME_PATTERN.test(name))) {
      next.username = 'Use 3 to 32 letters, digits or underscores.'
    }

    if (isRegister && !displayName.trim()) {
      next.displayName = 'Enter a display name.'
    }

    if (!password) {
      next.password = 'Enter your password.'
    } else if (isRegister && password.length < PASSWORD_MIN) {
      next.password = 'Use at least 8 characters.'
    }

    if (isRegister && password && confirmPassword !== password) {
      next.confirmPassword = 'The passwords do not match.'
    }

    return next
  }

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()

    const errors = validate()
    setFieldErrors(errors)
    setError(null)

    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)

    try {
      const user = isRegister
        ? await register(username.trim(), password, displayName.trim())
        : await login(username.trim(), password)

      onLoggedIn(toIdentity(user))
    } catch (requestError) {
      // fetch itself throws a TypeError when the request can't be sent at all.
      setError(
        requestError instanceof TypeError
          ? 'Unable to reach the server. Check that the backend is running, then try again.'
          : requestError instanceof Error
            ? requestError.message
            : 'Something went wrong.',
      )
      setPassword('')
      setConfirmPassword('')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <span className="auth-card__brand">ManageD</span>
        <h1>{isRegister ? 'Create an account' : 'Log in to ManageD'}</h1>
        <p className="auth-card__lead">
          {isRegister
            ? 'Pick a username and start a shared board in a minute.'
            : 'Pick up where your team left off.'}
        </p>
        {notice ? <p className="auth-card__notice" role="status">{notice}</p> : null}

        <TextInput
          label="Username"
          description={isRegister ? '3–32 letters, digits or underscores. You log in with this.' : undefined}
          value={username}
          onChange={(event) => setUsername(event.currentTarget.value)}
          error={fieldErrors.username}
          autoComplete="username"
          autoFocus
          maxLength={USERNAME_MAX}
          size="md"
        />

        {isRegister ? (
          <TextInput
            label="Display name"
            description="What others see. Spaces and accents are fine."
            value={displayName}
            onChange={(event) => setDisplayName(event.currentTarget.value)}
            error={fieldErrors.displayName}
            autoComplete="name"
            maxLength={DISPLAY_NAME_MAX}
            size="md"
          />
        ) : null}

        <PasswordInput
          label="Password"
          description={isRegister ? 'At least 8 characters.' : undefined}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
          error={fieldErrors.password}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          maxLength={PASSWORD_MAX}
          size="md"
        />

        {isRegister ? (
          <PasswordInput
            label="Confirm password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.currentTarget.value)}
            error={fieldErrors.confirmPassword}
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            size="md"
          />
        ) : null}

        {error ? <p className="auth-card__error" role="alert">{error}</p> : null}

        <Button type="submit" size="md" fullWidth mt="xs" disabled={isSubmitting}>
          {isSubmitting
            ? isRegister ? 'Creating account…' : 'Logging in…'
            : isRegister ? 'Create account' : 'Log in'}
        </Button>

        <p className="auth-card__switch">
          {isRegister ? 'Already have an account?' : 'No account yet?'}{' '}
          <button type="button" onClick={() => switchMode(isRegister ? 'login' : 'register')} disabled={isSubmitting}>
            {isRegister ? 'Log in' : 'Create one'}
          </button>
        </p>
      </form>
    </AuthShell>
  )
}

export default LoginPage
