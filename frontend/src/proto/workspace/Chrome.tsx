import { useEffect, useState } from 'react'
import { Avatar, Button, Menu, Popover, SegmentedControl, Text, TextInput, Tooltip, UnstyledButton } from '@mantine/core'
import { IconCalendar, IconCheck, IconChevronDown, IconLayoutBoard, IconNote, IconChecklist, IconUserPlus } from '@tabler/icons-react'
import type { PresetInfo } from '../../api/assets'
import type { Viewer } from '../../api/hub'
import { addMember, listMembers, type Member } from '../../api/workspaces'
import { useUser } from '../../context/UserContext'
import { avatarColors, initial } from './helpers'
import { useLook } from './looks'


function PersonAvatar({ name, size = 26 }: { name: string; size?: number }) {
  const look = useLook()
  const colors = avatarColors(look, name)
  return (
    <Avatar size={size} radius="xl" styles={{ root: { background: colors.background, color: colors.color, fontWeight: 600 } }}>
      {initial(name)}
    </Avatar>
  )
}

export function Presence({ viewers }: { viewers: Viewer[] }) {
  const { identity } = useUser()
  const others = viewers.filter((viewer) => viewer.userId !== identity.userId)
  if (others.length === 0) {
    return null
  }
  return (
    <div className="pw-presence" role="group" aria-label={`Online now: ${others.map((v) => v.displayName).join(', ')}`}>
      {others.map((viewer) => (
        <Tooltip key={viewer.userId} label={`${viewer.displayName} is here`} openDelay={200}>
          <span className="pw-presence__avatar">
            <PersonAvatar name={viewer.displayName} size={26} />
          </span>
        </Tooltip>
      ))}
    </div>
  )
}

export function MembersMenu({ workspaceId, share = false }: { workspaceId: string; share?: boolean }) {
  const { identity } = useUser()
  const look = useLook()
  const [members, setMembers] = useState<Member[]>([])
  const [loaded, setLoaded] = useState(false)
  const [username, setUsername] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    listMembers(workspaceId, controller.signal)
      .then(setMembers)
      .catch(() => undefined)
      .finally(() => setLoaded(true))
    return () => controller.abort()
  }, [workspaceId])

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = username.trim()
    if (!name) {
      setMessage({ kind: 'error', text: 'Enter a username.' })
      return
    }
    setIsAdding(true)
    setMessage(null)
    try {
      const { member, outcome } = await addMember(workspaceId, name)
      if (outcome === 'added') {
        setMembers((current) => [...current, member].sort((a, b) => a.displayName.localeCompare(b.displayName)))
        setUsername('')
        setMessage({ kind: 'ok', text: `${member.displayName} was added.` })
      } else {
        setMessage({ kind: 'ok', text: `${member.displayName} is already a member.` })
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not add the member.' })
    } finally {
      setIsAdding(false)
    }
  }

  const shown = members.slice(0, 3)
  const extra = members.length - shown.length

  return (
    <Popover position="bottom-end" shadow="md" width={300} trapFocus>
      <Popover.Target>
        {share ? (
          <span className="pw-sharegroup">
            <span className="pw-members__stack" aria-hidden="true">
              {shown.map((member) => (
                <PersonAvatar key={member.id} name={member.displayName} size={30} />
              ))}
            </span>
            <Button leftSection={<IconUserPlus size={16} />} aria-label={`Share and members${loaded ? ` (${members.length})` : ''}`}>
              Share
            </Button>
          </span>
        ) : (
          <UnstyledButton className="pw-members" aria-label={`Members${loaded ? ` (${members.length})` : ''}`}>
            <span className="pw-members__stack">
              {shown.map((member) => (
                <PersonAvatar key={member.id} name={member.displayName} size={look.family === 'figjam' ? 30 : 24} />
              ))}
            </span>
            <span className="pw-num pw-members__count">{extra > 0 ? `+${extra}` : loaded ? members.length : ''}</span>
            <IconChevronDown size={14} aria-hidden="true" />
          </UnstyledButton>
        )}
      </Popover.Target>
      <Popover.Dropdown p="sm">
        <Text size="xs" fw={600} c="dimmed" tt="uppercase" mb={8} className="pw-eyebrow">
          Members
        </Text>
        <ul className="pw-memberlist">
          {members.map((member) => (
            <li key={member.id}>
              <PersonAvatar name={member.displayName} size={24} />
              <span className="pw-memberlist__name" title={member.displayName}>
                {member.displayName}
              </span>
              {member.id === identity.userId ? <span className="pw-memberlist__you">you</span> : null}
            </li>
          ))}
        </ul>
        <form onSubmit={submit} className="pw-addmember">
          <TextInput
            size="xs"
            placeholder="Add by username"
            aria-label="Add a member by their username"
            value={username}
            onChange={(event) => setUsername(event.currentTarget.value)}
            maxLength={32}
            autoComplete="off"
            spellCheck={false}
            disabled={isAdding}
            leftSection={<IconUserPlus size={14} />}
            style={{ flex: 1 }}
          />
          <Button type="submit" size="xs" loading={isAdding}>
            Add
          </Button>
        </form>
        {message ? (
          <Text size="xs" mt={6} c={message.kind === 'error' ? 'red.7' : 'dimmed'} role={message.kind === 'error' ? 'alert' : 'status'}>
            {message.text}
          </Text>
        ) : null}
      </Popover.Dropdown>
    </Popover>
  )
}

export function ViewSwitch({ value, onChange }: { value: 'board' | 'calendar'; onChange: (view: 'board' | 'calendar') => void }) {
  const look = useLook()
  return (
    <SegmentedControl
      value={value}
      onChange={(next) => onChange(next as 'board' | 'calendar')}
      aria-label="Workspace view"
      size={look.family === 'figjam' ? 'sm' : 'xs'}
      radius={look.family === 'figjam' ? 'xl' : 'md'}
      color="ink"
      data={[
        { value: 'board', label: <span className="pw-seg"><IconLayoutBoard size={15} />Board</span> },
        { value: 'calendar', label: <span className="pw-seg"><IconCalendar size={15} />Calendar</span> },
      ]}
    />
  )
}

type ToolsProps = {
  presets: PresetInfo[]
  selectedPreset: string | null
  onPresetChange: (name: string | null) => void
  onCreateNote: () => void
}

function dragStart(type: string, label: string) {
  return (event: React.DragEvent<HTMLElement>) => {
    event.dataTransfer.setData(type, label)
    event.dataTransfer.effectAllowed = 'copy'
  }
}

export function Tools({ presets, selectedPreset, onPresetChange, onCreateNote }: ToolsProps) {
  const presetMenu = (target: React.ReactNode) => (
    <Menu position="bottom-start" shadow="md" width={230} withinPortal>
      <Menu.Target>{target}</Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Start new lists from</Menu.Label>
        <Menu.Item onClick={() => onPresetChange(null)} rightSection={selectedPreset === null ? <IconCheck size={14} /> : null}>
          Empty list
        </Menu.Item>
        {presets.map((preset) => (
          <Menu.Item
            key={preset.name}
            onClick={() => onPresetChange(preset.name)}
            rightSection={selectedPreset === preset.name ? <IconCheck size={14} /> : null}
          >
            {preset.name} <span className="pw-num pw-dim">({preset.itemCount})</span>
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Label>Drag onto the board, or click to pick a start</Menu.Label>
      </Menu.Dropdown>
    </Menu>
  )

  return (
      <div className="pw-tools pw-tools--icons" role="toolbar" aria-label="Add to board">
        {presetMenu(
          <Tooltip label={selectedPreset ? `Todo list · ${selectedPreset}` : 'Todo list'} openDelay={200}>
            <UnstyledButton className="pw-icontool pw-icontool--todo" draggable onDragStart={dragStart('application/todo-list', 'Todo List')} aria-label="Todo list">
              <IconChecklist size={20} stroke={2} />
              <IconChevronDown size={11} className="pw-icontool__caret" aria-hidden="true" />
            </UnstyledButton>
          </Tooltip>,
        )}
        <Tooltip label="Sticky note" openDelay={200}>
          <UnstyledButton className="pw-icontool pw-icontool--note" draggable onDragStart={dragStart('application/sticky-note', 'Sticky Note')} onClick={onCreateNote} aria-label="Sticky note">
            <IconNote size={20} stroke={2} />
          </UnstyledButton>
        </Tooltip>
      </div>
  )
}
