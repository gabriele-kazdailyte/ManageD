import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionIcon, Button, Modal, Text, Tooltip } from '@mantine/core'
import { IconArrowRight, IconPlus, IconTrash } from '@tabler/icons-react'
import NewWorkspace from '../components/NewWorkspace'
import { useUser } from '../context/UserContext'
import { useWorkspaceList } from '../context/WorkspaceListContext'
import { canManageWorkspace } from '../workspaceAccess'
import { WS_TILES, iconLetter } from '../workspaceStyle'
import './WorkspacesPage.css'

function WorkspacesPage() {
  const { identity } = useUser()
  const { workspaces, isLoading, error, reload, deleteWorkspace } = useWorkspaceList()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [workspaceToDelete, setWorkspaceToDelete] = useState<{ id: string; name: string } | null>(null)

  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(now)

  const handleDeleteWorkspace = async () => {
    if (!workspaceToDelete) {
      return
    }

    setDeletingId(workspaceToDelete.id)
    setDeleteError(null)

    try {
      await deleteWorkspace(workspaceToDelete.id)
      setWorkspaceToDelete(null)
    } catch (deleteRequestError) {
      setDeleteError(
        deleteRequestError instanceof Error ? deleteRequestError.message : 'Could not delete the workspace.',
      )
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="workspaces-page">
      <div className="workspaces-page__inner">
        <header className="workspaces-page__header">
          <p className="workspaces-page__eyebrow">{today}</p>
          <h1>{greeting}, {identity.displayName}</h1>
        </header>

        {error ? (
          <div className="workspaces-page__error" role="alert">
            <p>{error}</p>
            <Button size="xs" variant="default" onClick={reload}>
              Retry loading
            </Button>
          </div>
        ) : null}

        <div className="workspace-list__heading">
          <h2>Your workspaces</h2>
          {!isLoading ? <span>{workspaces.length}</span> : null}
        </div>

        {isLoading ? (
          <p className="workspace-list__message" role="status">Loading workspaces…</p>
        ) : (
          <ul className="workspace-list">
            {workspaces.map((workspace, index) => {
              const tile = WS_TILES[index % WS_TILES.length]
              // Only the owner can delete; the server refuses anyone else with a 403.
              const canDelete = canManageWorkspace(workspace.ownerId, identity.userId)
              return (
                <li
                  className="workspace-list__item"
                  key={workspace.id}
                  style={{ '--tile': tile.bg, '--tile-fg': tile.fg } as React.CSSProperties}
                >
                  <Tooltip label={workspace.name} openDelay={200} events={{ hover: true, focus: true, touch: true }}>
                    <Link className="workspace-card" to={`/workspaces/${encodeURIComponent(workspace.id)}`}>
                      <span className="workspace-card__icon" aria-hidden="true">
                        {iconLetter(workspace.name)}
                      </span>
                      <span className="workspace-card__name">{workspace.name}</span>
                      <IconArrowRight className="workspace-card__arrow" size={16} aria-hidden="true" />
                    </Link>
                  </Tooltip>
                  {canDelete ? (
                    <Tooltip label="Delete workspace" openDelay={300}>
                      <ActionIcon
                        className="workspace-card__delete"
                        variant="subtle"
                        color="gray"
                        size="md"
                        onClick={() => {
                          setDeleteError(null)
                          setWorkspaceToDelete({ id: workspace.id, name: workspace.name })
                        }}
                        disabled={deletingId === workspace.id}
                        aria-label={`Delete ${workspace.name}`}
                      >
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Tooltip>
                  ) : null}
                </li>
              )
            })}
            <li className="workspace-list__item workspace-list__item--new">
              <NewWorkspace>
                <button type="button" className="workspace-card workspace-card--new">
                  <span className="workspace-card__icon workspace-card__icon--new" aria-hidden="true">
                    <IconPlus size={18} />
                  </span>
                  <span className="workspace-card__name">New workspace</span>
                </button>
              </NewWorkspace>
            </li>
          </ul>
        )}
      </div>

      <Modal
        opened={workspaceToDelete !== null}
        onClose={() => setWorkspaceToDelete(null)}
        title="Delete workspace?"
        centered
        size="sm"
        closeOnClickOutside={false}
        closeOnEscape={deletingId === null}
        withCloseButton={deletingId === null}
      >
        <Text size="sm" mb="md">
          Are you sure you want to delete <strong>{workspaceToDelete?.name}</strong>? This action cannot be undone.
        </Text>
        {deleteError ? <Text size="sm" c="red.7" mb="sm" role="alert">{deleteError}</Text> : null}
        <div className="workspaces-page__modal-actions">
          <Button variant="default" onClick={() => setWorkspaceToDelete(null)} disabled={deletingId !== null}>
            Cancel
          </Button>
          <Button color="red" onClick={handleDeleteWorkspace} loading={deletingId !== null}>
            Delete workspace
          </Button>
        </div>
      </Modal>
    </section>
  )
}

export default WorkspacesPage
