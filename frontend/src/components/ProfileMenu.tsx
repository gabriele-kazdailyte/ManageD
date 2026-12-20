import { useEffect, useState } from 'react'
import { Button, Popover, Text, UnstyledButton } from '@mantine/core'
import { IconCheck, IconCopy, IconLogout } from '@tabler/icons-react'
import { useUser } from '../context/UserContext'
import './ProfileMenu.css'

type ProfileMenuProps = {
  // In the collapsed sidebar only the avatar fits, so the name is hidden.
  compact: boolean
}

function ProfileMenu({ compact }: ProfileMenuProps) {
  const { identity, logout } = useUser()
  const [logoutState, setLogoutState] = useState<'idle' | 'pending' | 'failed'>('idle')
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

  const initial = identity.displayName.trim().charAt(0).toUpperCase() || 'U'

  // "Copied" only needs to show briefly; the cleanup stops the reset from firing after the menu unmounts.
  useEffect(() => {
    if (copyState !== 'copied') {
      return
    }

    const timeoutId = window.setTimeout(() => setCopyState('idle'), 2000)
    return () => window.clearTimeout(timeoutId)
  }, [copyState])

  // The clipboard API only exists on secure origins (https or localhost). Opened over the network it fails,
  // and the ID shown above the button can be selected and copied by hand instead.
  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(identity.userId)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  // On success the app switches to the login form and this menu goes away, so only a failure needs handling here.
  const handleLogout = async () => {
    setLogoutState('pending')

    try {
      await logout()
    } catch {
      setLogoutState('failed')
    }
  }

  return (
    <Popover
      clickOutsideEvents={['pointerdown', 'touchstart']}
      position={compact ? 'right-end' : 'top-start'}
      width={260}
      trapFocus
      returnFocus
      // An old failure message would be misleading the next time the menu opens.
      onOpen={() => {
        setLogoutState('idle')
        setCopyState('idle')
      }}
    >
      <Popover.Target>
        <UnstyledButton
          className="profile-menu__button"
          aria-label={compact ? `Profile: ${identity.displayName}` : undefined}
        >
          <span className="profile-menu__avatar" aria-hidden="true">{initial}</span>
          {compact ? null : (
            <span className="profile-menu__names">
              <span className="profile-menu__name" title={identity.displayName}>{identity.displayName}</span>
              <span className="profile-menu__username" aria-hidden="true">@{identity.username}</span>
            </span>
          )}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown p="md" aria-label="Your profile" aria-labelledby="">
        <div className="profile-menu__who">
          <span className="profile-menu__avatar profile-menu__avatar--large" aria-hidden="true">{initial}</span>
          <div className="profile-menu__who-names">
            <Text fw={600} size="sm" truncate>{identity.displayName}</Text>
            <Text size="xs" c="dimmed">@{identity.username}</Text>
          </div>
        </div>

        <Text size="xs" fw={600} c="dimmed" tt="uppercase" mt="md" mb={4} className="profile-menu__label">Your user ID</Text>
        <code className="profile-menu__id">{identity.userId}</code>
        <Button
          data-autofocus
          variant="default"
          size="xs"
          fullWidth
          mt={8}
          onClick={handleCopyId}
          leftSection={copyState === 'copied' ? <IconCheck size={14} /> : <IconCopy size={14} />}
        >
          {copyState === 'copied' ? 'Copied' : 'Copy ID'}
        </Button>
        <Text size="xs" c="dimmed" mt={6}>
          {copyState === 'failed'
            ? "Copying isn't allowed here. Select the ID above and copy it by hand."
            : `Teammates add you to a workspace by your username, @${identity.username}.`}
        </Text>

        <Button
          fullWidth
          mt="md"
          onClick={handleLogout}
          disabled={logoutState === 'pending'}
          leftSection={<IconLogout size={15} />}
        >
          {logoutState === 'pending' ? 'Logging out…' : 'Log out'}
        </Button>
        {logoutState === 'failed' ? (
          <Text size="xs" c="red.7" mt={6} role="alert">
            Couldn't log out, so you're still logged in. Check your connection and try again.
          </Text>
        ) : null}
      </Popover.Dropdown>
    </Popover>
  )
}

export default ProfileMenu
