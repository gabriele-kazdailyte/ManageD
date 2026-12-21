import { useEffect, useState } from 'react'
import { Button, Popover, Text, TextInput } from '@mantine/core'
import { IconUserPlus } from '@tabler/icons-react'
import { addMember, listMembers, type Member } from '../api/workspaces'
import { useUser } from '../context/UserContext'
import { noPasswordManager } from '../utils/noPasswordManager'
import { canManageWorkspace } from '../workspaceAccess'
import PersonAvatar from './PersonAvatar'

type ShareMenuProps = {
  workspaceId: string
}

type Message = {
  kind: 'success' | 'info' | 'error'
  text: string
}

function byDisplayName(a: Member, b: Member) {
  return a.displayName.localeCompare(b.displayName)
}

const MAX_AVATARS = 3

// The member avatars and the Share button. Share opens the list of members and the field for adding one by username.
function ShareMenu({ workspaceId }: ShareMenuProps) {
  const { identity } = useUser()
  const [members, setMembers] = useState<Member[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [username, setUsername] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)

  // The members list says who the owner is. No owner means a workspace from before owners, which anyone can manage.
  const owner = members.find((member) => member.isOwner)
  const canAddMembers = canManageWorkspace(owner?.id ?? null, identity.userId)

  useEffect(() => {
    const controller = new AbortController()

    listMembers(workspaceId, controller.signal)
      .then(setMembers)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(error instanceof Error ? error.message : 'Could not load members.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [workspaceId])

  const handleAddMember = async (event: React.SubmitEvent<HTMLFormElement>) => {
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
        setMembers((current) => [...current, member].sort(byDisplayName))
        setUsername('')
        setMessage({
          kind: 'success',
          text: `${member.displayName} was added. They'll see the workspace after refreshing.`,
        })
      } else {
        setMessage({ kind: 'info', text: `${member.displayName} is already a member.` })
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not add the member.' })
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <div className="share-menu">
      <span className="share-menu__stack" aria-hidden="true">
        {members.slice(0, MAX_AVATARS).map((member) => (
          <PersonAvatar key={member.id} name={member.displayName} size={30} />
        ))}
      </span>
      <Popover position="bottom-end" width={300} trapFocus returnFocus clickOutsideEvents={['pointerdown', 'touchstart']}>
        <Popover.Target>
          <Button
            leftSection={<IconUserPlus size={16} />}
            aria-label={`Share and members${isLoading ? '' : ` (${members.length})`}`}
          >
            <span className="share-menu__label">Share</span>
          </Button>
        </Popover.Target>
        <Popover.Dropdown aria-label="Workspace members" aria-labelledby="">
          <Text size="xs" fw={600} c="dimmed" tt="uppercase" mb={8} className="share-menu__eyebrow">
            Members
          </Text>
          {loadError ? (
            <Text size="sm" c="red.7" role="alert">{loadError}</Text>
          ) : isLoading ? (
            <Text size="sm" c="dimmed" role="status">Loading members…</Text>
          ) : (
            <ul className="share-menu__list">
              {members.map((member) => (
                <li key={member.id}>
                  <PersonAvatar name={member.displayName} size={24} />
                  <span className="share-menu__name" title={member.displayName}>{member.displayName}</span>
                  {member.isOwner ? <span className="share-menu__owner">Owner</span> : null}
                  {member.id === identity.userId ? <span className="share-menu__you">(you)</span> : null}
                </li>
              ))}
            </ul>
          )}

          {/* Only the owner can add members (the server refuses anyone else with a 403), so others get a note instead. */}
          {isLoading || loadError ? null : !canAddMembers ? (
            <Text size="sm" c="dimmed" className="share-menu__note">Only the owner can add members.</Text>
          ) : (
            <form className="share-menu__form" onSubmit={handleAddMember}>
              <TextInput
                data-autofocus
                size="xs"
                placeholder="Add by username"
                aria-label="Add a member by their username"
                value={username}
                onChange={(event) => setUsername(event.currentTarget.value)}
                maxLength={32}
                spellCheck={false}
                {...noPasswordManager}
                disabled={isAdding}
                style={{ flex: 1 }}
              />
              <Button type="submit" size="xs" disabled={isAdding}>
                {isAdding ? 'Adding…' : 'Add'}
              </Button>
            </form>
          )}

          {message ? (
            <Text
              size="xs"
              mt={6}
              c={message.kind === 'error' ? 'red.7' : message.kind === 'success' ? 'teal.8' : 'dimmed'}
              role={message.kind === 'error' ? 'alert' : 'status'}
            >
              {message.text}
            </Text>
          ) : null}
        </Popover.Dropdown>
      </Popover>
    </div>
  )
}

export default ShareMenu
