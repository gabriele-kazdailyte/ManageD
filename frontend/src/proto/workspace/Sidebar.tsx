import { useState, type ReactNode } from 'react'
import { useMediaQuery } from '@mantine/hooks'
import { Link, useMatch, useNavigate } from 'react-router-dom'
import { ActionIcon, Button, CopyButton, Popover, Text, TextInput, Tooltip, UnstyledButton } from '@mantine/core'
import { IconCheck, IconChevronsLeft, IconChevronsRight, IconCopy, IconCalendar, IconHome2, IconLayoutBoard, IconLayoutGrid, IconLogout, IconPlus } from '@tabler/icons-react'
import { useUser } from '../../context/UserContext'
import { useWorkspaceList } from '../../context/WorkspaceListContext'
import { iconLetter } from '../../workspaceStyle'
import { avatarColors, protoPath } from './helpers'
import { tileColors, useLook } from './looks'
import { useView } from './view'

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <span className="pw-brand">
      {collapsed ? null : <span className="pw-brand__word">ManageD</span>}
    </span>
  )
}

// A popover with the "create a workspace" form. The trigger is passed in, since each look has its own.
export function NewWorkspace({ variant, children, position }: { variant: number; children: ReactNode; position: 'bottom-start' | 'right-start' }) {
  const { reload } = useWorkspaceList()
  const { identity } = useUser()
  const navigate = useNavigate()
  const [opened, setOpened] = useState(false)
  const [name, setName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Enter a workspace name.')
      return
    }
    setIsCreating(true)
    setError(null)
    try {
      const response = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, creatorUserId: identity.userId }),
      })
      if (!response.ok) {
        throw new Error(`Could not create workspace (HTTP ${response.status}).`)
      }
      const workspace = (await response.json()) as { id: string }
      setName('')
      setOpened(false)
      reload()
      navigate(protoPath(variant, workspace.id))
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create workspace.')
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Popover opened={opened} onChange={setOpened} position={position} shadow="md" width={280} trapFocus>
      <Popover.Target>
        <span className="pw-newtrigger" onClick={() => setOpened((open) => !open)}>
          {children}
        </span>
      </Popover.Target>
      <Popover.Dropdown p="sm">
        <form onSubmit={submit}>
          <TextInput
            label="Workspace name"
            placeholder="e.g. Q4 planning"
            data-autofocus
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            maxLength={100}
            disabled={isCreating}
            error={error}
            size="sm"
          />
          <Button type="submit" fullWidth mt="sm" loading={isCreating}>
            Create workspace
          </Button>
        </form>
      </Popover.Dropdown>
    </Popover>
  )
}

export function ProfileMenu({ collapsed }: { collapsed: boolean }) {
  const { identity, logout } = useUser()
  const look = useLook()
  const [logoutState, setLogoutState] = useState<'idle' | 'pending' | 'failed'>('idle')
  const colors = avatarColors(look, identity.displayName)
  const initial = identity.displayName.trim().charAt(0).toUpperCase() || 'U'

  const handleLogout = async () => {
    setLogoutState('pending')
    try {
      await logout()
    } catch {
      setLogoutState('failed')
    }
  }

  return (
    <Popover position={collapsed ? 'right-end' : 'top-start'} shadow="md" width={260} onChange={() => setLogoutState('idle')}>
      <Popover.Target>
        <UnstyledButton
          className="pw-profile"
          aria-label={collapsed ? `Profile: ${identity.displayName}` : undefined}
        >
          <span className="pw-profile__avatar" style={{ background: colors.background, color: colors.color }} aria-hidden="true">
            {initial}
          </span>
          {collapsed ? null : (
            <span className="pw-profile__names">
              <span className="pw-profile__name" title={identity.displayName}>{identity.displayName}</span>
              <span className="pw-profile__user">@{identity.username}</span>
            </span>
          )}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown p="md" aria-label="Your profile">
        <div className="pw-who">
          <span className="pw-profile__avatar pw-profile__avatar--lg" style={{ background: colors.background, color: colors.color }} aria-hidden="true">
            {initial}
          </span>
          <div className="pw-who__names">
            <Text fw={600} size="sm" truncate title={identity.displayName}>{identity.displayName}</Text>
            <Text size="xs" c="dimmed">@{identity.username}</Text>
          </div>
        </div>
        <Text size="xs" fw={600} c="dimmed" tt="uppercase" mt="md" mb={4} className="pw-eyebrow">Your user ID</Text>
        <code className="pw-idcode">{identity.userId}</code>
        <CopyButton value={identity.userId} timeout={2000}>
          {({ copied, copy }) => (
            <Button variant="default" size="xs" fullWidth mt={8} onClick={copy} leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}>
              {copied ? 'Copied' : 'Copy ID'}
            </Button>
          )}
        </CopyButton>
        <Text size="xs" c="dimmed" mt={6}>Share it so others can add you to a workspace.</Text>
        <Button fullWidth mt="md" onClick={handleLogout} loading={logoutState === 'pending'} leftSection={<IconLogout size={15} />}>
          Log out
        </Button>
        {logoutState === 'failed' ? (
          <Text size="xs" c="red.7" mt={6} role="alert">
            Couldn’t log out, so you’re still logged in. Check your connection and try again.
          </Text>
        ) : null}
      </Popover.Dropdown>
    </Popover>
  )
}

export default function ProtoSidebar({ variant }: { variant: number }) {
  const look = useLook()
  const { workspaces } = useWorkspaceList()
  const activeId = useMatch('/proto/workspace/:workspaceId')?.params.workspaceId
  const onOverview = useMatch('/proto/workspace')
  const [userCollapsed, setCollapsed] = useState(false)
  const small = useMediaQuery('(max-width: 900px)') ?? false
  // On a small screen the sidebar is always the icon rail.
  const forced = Boolean(look.polish) && small
  const collapsed = forced || userCollapsed
  const isBar = look.chrome === 'topbar'
  const { view, setView } = useView()
  const newPosition = collapsed ? 'right-start' : 'bottom-start'
  const homeLabel = look.navViews ? 'Home' : 'Overview'

  return (
    <aside className="pw-side" data-collapsed={collapsed ? '' : undefined} aria-label="Workspaces">
      <div className="pw-side__top">
        {isBar && !collapsed ? <span className="pw-side__title">Workspaces</span> : <Brand collapsed={collapsed} />}
        <Tooltip label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} position="right" openDelay={300}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="md"
            className="pw-side__toggle"
            onClick={() => setCollapsed(!userCollapsed)}
            disabled={forced}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <IconChevronsRight size={16} /> : <IconChevronsLeft size={16} />}
          </ActionIcon>
        </Tooltip>
      </div>

      {isBar && !look.navViews ? (
        <NewWorkspace variant={variant} position={newPosition}>
          {collapsed ? (
            <Tooltip label="New workspace" position="right" openDelay={300}>
              <ActionIcon component="span" size="lg" radius="xl" role="button" tabIndex={0} aria-label="New workspace">
                <IconPlus size={18} />
              </ActionIcon>
            </Tooltip>
          ) : (
            <Button component="span" fullWidth role="button" tabIndex={0} leftSection={<IconPlus size={16} />}>
              New workspace
            </Button>
          )}
        </NewWorkspace>
      ) : null}

      <nav className="pw-side__nav" aria-label="Main">
        <Tooltip label={homeLabel} position="right" disabled={!collapsed}>
          <Link className="pw-row" to={protoPath(variant)} aria-current={onOverview ? 'page' : undefined}>
            <span className="pw-row__icon">{look.navViews ? <IconHome2 size={17} stroke={1.75} /> : <IconLayoutGrid size={17} stroke={1.75} />}</span>
            <span className="pw-row__name">{homeLabel}</span>
          </Link>
        </Tooltip>

        {look.navViews && activeId ? (
          <div className="pw-side__views" role="group" aria-label="Workspace view">
            {(
              [
                { value: 'board', label: 'Board', icon: <IconLayoutBoard size={17} stroke={1.75} /> },
                { value: 'calendar', label: 'Calendar', icon: <IconCalendar size={17} stroke={1.75} /> },
              ] as const
            ).map((item) => (
              <Tooltip key={item.value} label={item.label} position="right" disabled={!collapsed}>
                <button type="button" className="pw-row" aria-pressed={view === item.value} onClick={() => setView(item.value)}>
                  <span className="pw-row__icon">{item.icon}</span>
                  <span className="pw-row__name">{item.label}</span>
                </button>
              </Tooltip>
            ))}
          </div>
        ) : null}

        <div className="pw-side__heading">
          <span>Workspaces</span>
          <span className="pw-num pw-side__count">{workspaces.length}</span>
          {isBar ? null : (
            <NewWorkspace variant={variant} position={newPosition}>
              <Tooltip label="New workspace" openDelay={300}>
                <ActionIcon component="span" variant="subtle" color="gray" size="sm" role="button" tabIndex={0} aria-label="New workspace">
                  <IconPlus size={15} />
                </ActionIcon>
              </Tooltip>
            </NewWorkspace>
          )}
        </div>

        <ul className="pw-side__list">
          {workspaces.map((workspace, index) => {
            const tile = tileColors(look, index)
            const active = workspace.id === activeId
            return (
              <li key={workspace.id}>
                <Tooltip label={workspace.name} position="right" disabled={!collapsed && look.ui === undefined} openDelay={150} events={{ hover: true, focus: true, touch: true }}>
                  <Link className="pw-row" style={{ '--tint': tile.bg } as React.CSSProperties} to={protoPath(variant, workspace.id)} aria-current={active ? 'page' : undefined} title={collapsed ? undefined : workspace.name}>
                    <span className="pw-wstile" style={{ background: tile.bg, color: tile.fg }} aria-hidden="true">
                      {iconLetter(workspace.name)}
                    </span>
                    <span className="pw-row__name">{workspace.name}</span>
                  </Link>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="pw-side__foot">
        <ProfileMenu collapsed={collapsed} />
      </div>
    </aside>
  )
}
