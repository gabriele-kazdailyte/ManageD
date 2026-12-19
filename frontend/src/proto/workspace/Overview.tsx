import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionIcon, Button, Modal, Text, Tooltip } from '@mantine/core'
import { IconArrowRight, IconPlus, IconTrash } from '@tabler/icons-react'
import { useUser } from '../../context/UserContext'
import { useWorkspaceList } from '../../context/WorkspaceListContext'
import { iconLetter } from '../../workspaceStyle'
import { protoPath } from './helpers'
import { NewWorkspace } from './Sidebar'
import { tileColors, useLook } from './looks'

export default function Overview({ variant }: { variant: number }) {
  const look = useLook()
  const { identity } = useUser()
  const { workspaces, isLoading, error, reload, deleteWorkspace } = useWorkspaceList()
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(now)

  const confirm = async () => {
    if (!toDelete) {
      return
    }
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteWorkspace(toDelete.id)
      setToDelete(null)
    } catch (failure) {
      setDeleteError(failure instanceof Error ? failure.message : 'Could not delete the workspace.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="pw-root pw-ov" data-look={look.id} data-family={look.family ?? look.id} data-layout={look.chrome === 'topbar' ? 'bar' : undefined}>
      <div className="pw-ov__inner">
        <header className="pw-ov__head">
          <p className="pw-ov__eyebrow">{today}</p>
          <h1>
            {greeting}, {identity.displayName}
          </h1>
        </header>

        {error ? (
          <div className="pw-ov__error" role="alert">
            <span>{error}</span>
            <Button size="xs" variant="default" onClick={reload}>
              Retry loading
            </Button>
          </div>
        ) : null}

        <div className="pw-ov__section">
          <h2>Your workspaces</h2>
          {!isLoading ? <span className="pw-num pw-ov__count">{workspaces.length}</span> : null}
        </div>

        {isLoading ? (
          <p className="pw-dim" role="status">Loading workspaces…</p>
        ) : (
          <ul className="pw-wslist">
            {workspaces.map((workspace, index) => {
              const tile = tileColors(look, index)
              return (
                <li key={workspace.id} className="pw-wscard" style={{ '--tile': tile.bg, '--tile-fg': tile.fg } as React.CSSProperties}>
                  <Tooltip label={workspace.name} disabled={look.ui === undefined} openDelay={200} events={{ hover: true, focus: true, touch: true }}>
                  <Link className="pw-wscard__link" to={protoPath(variant, workspace.id)}>
                    <span className="pw-wstile pw-wstile--lg" style={{ background: tile.bg, color: tile.fg }} aria-hidden="true">
                      {iconLetter(workspace.name)}
                    </span>
                    <span className="pw-wscard__name" title={workspace.name}>{workspace.name}</span>
                    <IconArrowRight className="pw-wscard__arrow" size={16} aria-hidden="true" />
                  </Link>
                  </Tooltip>
                  <Tooltip label="Delete workspace" openDelay={300}>
                    <ActionIcon
                      className="pw-wscard__delete"
                      variant="subtle"
                      color="gray"
                      size="sm"
                      aria-label={`Delete ${workspace.name}`}
                      onClick={() => {
                        setDeleteError(null)
                        setToDelete({ id: workspace.id, name: workspace.name })
                      }}
                    >
                      <IconTrash size={15} />
                    </ActionIcon>
                  </Tooltip>
                </li>
              )
            })}
            <li>
              <NewWorkspace variant={variant} position="bottom-start">
                <button type="button" className="pw-wscard pw-wscard--new">
                  <span className="pw-wstile pw-wstile--lg pw-wstile--new" aria-hidden="true">
                    <IconPlus size={18} />
                  </span>
                  <span className="pw-wscard__name">New workspace</span>
                </button>
              </NewWorkspace>
            </li>
          </ul>
        )}
      </div>

      <Modal
        opened={toDelete !== null}
        onClose={() => setToDelete(null)}
        title="Delete workspace?"
        centered
        size="sm"
        closeOnClickOutside={false}
        radius={look.family === 'figjam' ? 'xl' : 'md'}
      >
        <Text size="sm" mb="md">
          Are you sure you want to delete <strong>{toDelete?.name}</strong>? This action cannot be undone.
        </Text>
        {deleteError ? <Text size="sm" c="red.7" mb="sm" role="alert">{deleteError}</Text> : null}
        <div className="pw-modal__actions">
          <Button variant="default" onClick={() => setToDelete(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button color="red" onClick={confirm} loading={deleting}>
            Delete workspace
          </Button>
        </div>
      </Modal>
    </div>
  )
}
