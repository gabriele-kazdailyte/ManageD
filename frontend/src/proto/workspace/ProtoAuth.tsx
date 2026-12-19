import { useState } from 'react'
import { Button, Loader, MantineProvider, PasswordInput, Text, TextInput } from '@mantine/core'
import { IconInfoCircle, IconPlugConnectedX } from '@tabler/icons-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource-variable/bricolage-grotesque'
import '@mantine/core/styles.layer.css'
import Picker from './Picker'
import { LOOKS, LookContext, themeFor, useLook, type Hue } from './looks'
import './proto.css'
import './shell.css'
import './type.css'
import './v2.css'
import './auth.css'

type Screen = 'login' | 'register' | 'unreachable' | 'loading'
const SCREENS: { id: Screen; name: string }[] = [
  { id: 'login', name: 'Log in' },
  { id: 'register', name: 'Sign up' },
  { id: 'unreachable', name: 'Unreachable' },
  { id: 'loading', name: 'Loading' },
]

// The same limits the backend checks.
const USERNAME = /^[A-Za-z0-9_]{3,32}$/

const TEAL_DECOR: Hue[] = [
  { bg: '#fdf3c4', head: '#fbe9a0', ink: '#4a3b00' },
  { bg: '#e3eeee', head: '#6fb3b8', ink: '#1f4a4d' },
  { bg: '#d9f3e3', head: '#c2edce', ink: '#1f6b4a' },
  { bg: '#e3f1f6', head: '#badfe7', ink: '#1d5f7a' },
]

function Decor() {
  const look = useLook()
  const palette = look.hues.length > 0 ? look.hues : TEAL_DECOR
  const shapes = [
    { cls: 'a', hue: palette[0], lines: [70, 52, 60] },
    { cls: 'b', hue: palette[2 % palette.length], lines: [64, 80, 44] },
    { cls: 'c', hue: palette[3 % palette.length], lines: [56, 72] },
    { cls: 'd', hue: palette[1 % palette.length], lines: [80, 46, 66] },
  ]
  return (
    <div className="pw-auth__decor" aria-hidden="true">
      {shapes.map((shape) => (
        <div key={shape.cls} className={`pw-auth__shape pw-auth__shape--${shape.cls}`} style={{ '--hue-bg': shape.hue.bg, '--hue-head': shape.hue.head } as React.CSSProperties}>
          <span className="pw-auth__shape-head" />
          {shape.lines.map((width, index) => (
            <span key={index} className="pw-auth__shape-line" style={{ width: `${width}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}

function Brand() {
  return <span className="pw-auth__brand">ManageD</span>
}

type Errors = Partial<Record<'username' | 'displayName' | 'password' | 'confirm', string>>

function AuthForm({ mode, onSwitch }: { mode: 'login' | 'register'; onSwitch: () => void }) {
  const isRegister = mode === 'register'
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState(false)

  const validate = () => {
    const next: Errors = {}
    if (!username.trim()) {
      next.username = 'Enter your username.'
    } else if (isRegister && !USERNAME.test(username.trim())) {
      next.username = 'Use 3 to 32 letters, digits or underscores.'
    }
    if (isRegister && !displayName.trim()) {
      next.displayName = 'Enter the name others will see.'
    }
    if (!password) {
      next.password = 'Enter your password.'
    } else if (isRegister && password.length < 8) {
      next.password = 'Use at least 8 characters.'
    }
    if (isRegister && password && confirm !== password) {
      next.confirm = 'The passwords do not match.'
    }
    return next
  }

  const submit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice(false)
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) {
      return
    }
    // Preview only: nothing is sent, so the real session is never touched.
    setPending(true)
    window.setTimeout(() => {
      setPending(false)
      setNotice(true)
    }, 700)
  }

  return (
    <form className="pw-auth__card" onSubmit={submit} noValidate>
      <Brand />
      <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
      <p className="pw-auth__lead">{isRegister ? 'Pick a username and start a shared board in a minute.' : 'Log in to pick up where your team left off.'}</p>

      <TextInput
        label="Username"
        description={isRegister ? '3–32 letters, digits or underscores. You log in with this.' : undefined}
        value={username}
        onChange={(event) => setUsername(event.currentTarget.value)}
        error={errors.username}
        autoComplete="username"
        maxLength={32}
        data-autofocus
      />
      {isRegister ? (
        <TextInput
          label="Display name"
          description="What others see. Spaces and accents are fine."
          value={displayName}
          onChange={(event) => setDisplayName(event.currentTarget.value)}
          error={errors.displayName}
          autoComplete="name"
          maxLength={32}
        />
      ) : null}
      <PasswordInput
        label="Password"
        description={isRegister ? 'At least 8 characters.' : undefined}
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
        error={errors.password}
        autoComplete={isRegister ? 'new-password' : 'current-password'}
        maxLength={128}
      />
      {isRegister ? (
        <PasswordInput
          label="Confirm password"
          value={confirm}
          onChange={(event) => setConfirm(event.currentTarget.value)}
          error={errors.confirm}
          autoComplete="new-password"
          maxLength={128}
        />
      ) : null}

      {notice ? (
        <div className="pw-auth__notice" role="status">
          <IconInfoCircle size={16} aria-hidden="true" />
          <span>Preview only: nothing was sent, and your real session is untouched.</span>
        </div>
      ) : null}

      <Button type="submit" size="md" fullWidth loading={pending} mt="xs">
        {isRegister ? 'Create account' : 'Log in'}
      </Button>

      <p className="pw-auth__switch">
        {isRegister ? 'Already have an account?' : 'No account yet?'}{' '}
        <button type="button" onClick={onSwitch} disabled={pending}>
          {isRegister ? 'Log in' : 'Create one'}
        </button>
      </p>
    </form>
  )
}

function Unreachable() {
  const [pending, setPending] = useState(false)
  const retry = () => {
    setPending(true)
    window.setTimeout(() => setPending(false), 900)
  }
  return (
    <div className="pw-auth__card pw-auth__card--center">
      <span className="pw-auth__icon" aria-hidden="true">
        <IconPlugConnectedX size={28} stroke={2} />
      </span>
      <h1>Can’t reach the server</h1>
      <p className="pw-auth__lead" role="alert">
        Check that the backend is running, then try again. You may well still be logged in.
      </p>
      <Button size="md" fullWidth loading={pending} onClick={retry}>
        Try again
      </Button>
    </div>
  )
}

function LoadingScreen() {
  return (
    <div className="pw-auth__loading" role="status">
      <Brand />
      <Loader size={22} color="dark" />
      <Text size="sm" c="dimmed">
        Checking who’s logged in…
      </Text>
    </div>
  )
}

function readScreen(): number {
  const index = SCREENS.findIndex((screen) => screen.id === new URLSearchParams(window.location.search).get('s'))
  return index >= 0 ? index : 0
}

// Throwaway preview of the screens that show before anyone is logged in. Nothing here talks to the server.
export default function ProtoAuth() {
  const [screenIndex, setScreenIndex] = useState(readScreen)
  // Only v2 gets these screens; v0 and v1 keep the original pre-login pages.
  const look = LOOKS.figui
  const screen = SCREENS[screenIndex].id

  const update = (key: string, value: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set(key, value)
    window.history.replaceState(null, '', url)
  }
  const selectScreen = (index: number) => {
    setScreenIndex(index)
    update('s', SCREENS[index].id)
  }

  return (
    <MantineProvider theme={themeFor(look)} forceColorScheme="light">
      <LookContext.Provider value={look}>
        <div className="pw-root pw-auth" data-look={look.id} data-family={look.family ?? look.id} key={screen}>
          <Decor />
          {screen === 'login' || screen === 'register' ? (
            <AuthForm key={screen} mode={screen} onSwitch={() => selectScreen(screen === 'login' ? 1 : 0)} />
          ) : null}
          {screen === 'unreachable' ? <Unreachable /> : null}
          {screen === 'loading' ? <LoadingScreen /> : null}
        </div>
      </LookContext.Provider>
      <Picker names={SCREENS.map((item) => item.name)} current={screenIndex} onChange={selectScreen} />
    </MantineProvider>
  )
}
