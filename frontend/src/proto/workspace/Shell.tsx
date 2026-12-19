import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Checkbox, Loader, Modal, Text, Tooltip } from '@mantine/core'
import { IconAlertCircle, IconChecklist, IconNote } from '@tabler/icons-react'
import { loadPresets, type AssetDelta, type AssetSnapshot, type PresetInfo } from '../../api/assets'
import CalendarView from '../../components/CalendarView'
import type { BoardPoint, BoardView } from '../../components/board/boardModel'
import { useWorkspace } from '../../context/WorkspaceContext'
import { useWorkspaceList } from '../../context/WorkspaceListContext'
import ProtoBoard from './ProtoBoard'
import ProtoCalendar from './ProtoCalendar'
import { MembersMenu, Presence, Tools, ViewSwitch } from './Chrome'
import { useLook } from './looks'
import { useView } from './view'

export default function Shell({ workspaceId }: { workspaceId: string }) {
  const look = useLook()
  const { workspaces } = useWorkspaceList()
  const name = workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? 'Workspace'
  const { assets, viewers, isLoading, error: workspaceError, connectionStatus, createAsset, deleteAsset, updateAsset } = useWorkspace()
  const [actionError, setActionError] = useState<string | null>(null)
  const [deletingIds, setDeletingIds] = useState<ReadonlySet<string>>(new Set())
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [skipConfirm, setSkipConfirm] = useState(false)
  const [confirmFuture, setConfirmFuture] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const boardViewRef = useRef<BoardView | null>(null)
  const [presets, setPresets] = useState<PresetInfo[]>([])
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)
  const { view: activeView, setView: setActiveView } = useView()

  const assetToDelete = deleteTargetId ? (assets.find((asset) => asset.id === deleteTargetId) ?? null) : null
  const statusMessage =
    connectionStatus === 'reconnecting'
      ? 'Connection lost. Reconnecting…'
      : connectionStatus === 'disconnected'
        ? 'Disconnected from the server. Reload the page to reconnect.'
        : null
  const shownError = actionError ?? workspaceError ?? statusMessage

  useEffect(() => {
    const controller = new AbortController()
    loadPresets(controller.signal)
      .then(setPresets)
      .catch(() => {
        if (!controller.signal.aborted) {
          setPresets([])
        }
      })
    return () => controller.abort()
  }, [])

  const handleDrop = async (event: React.DragEvent<HTMLElement>, position: BoardPoint) => {
    event.preventDefault()
    const todoLabel = event.dataTransfer.getData('application/todo-list')
    const noteLabel = event.dataTransfer.getData('application/sticky-note')
    const type = noteLabel ? 'Note' : 'Todo'
    const label = noteLabel || todoLabel
    if (!label) {
      return
    }
    try {
      await createAsset(label, type === 'Todo' ? selectedPreset : null, type, position)
      setActionError(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not create the asset.')
    }
  }

  const handleDelete = async (assetId: string, inDialog = false) => {
    setDeletingIds((current) => new Set(current).add(assetId))
    try {
      await deleteAsset(assetId)
      setActionError(null)
      setDeleteError(null)
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not delete the asset.'
      if (inDialog) {
        setDeleteError(message)
      } else {
        setActionError(message)
      }
      return false
    } finally {
      setDeletingIds((current) => {
        const next = new Set(current)
        next.delete(assetId)
        return next
      })
    }
  }

  const handleUpdate = useCallback(
    (asset: AssetSnapshot, delta: AssetDelta) => {
      updateAsset(asset.id, delta)
        .then(() => setActionError(null))
        .catch((error: unknown) => setActionError(error instanceof Error ? error.message : 'Could not save the change.'))
    },
    [updateAsset],
  )

  const requestDelete = (asset: AssetSnapshot) => {
    if (skipConfirm) {
      void handleDelete(asset.id)
      return
    }
    setConfirmFuture(false)
    setDeleteError(null)
    setDeleteTargetId(asset.id)
  }

  const confirmDelete = async () => {
    if (!assetToDelete) {
      return
    }
    if (await handleDelete(assetToDelete.id, true)) {
      if (confirmFuture) {
        setSkipConfirm(true)
      }
      setDeleteTargetId(null)
    }
  }

  const createTodo = () => {
    createAsset('Todo List', selectedPreset, 'Todo', boardViewRef.current?.getNewCardPosition()).catch((error: unknown) =>
      setActionError(error instanceof Error ? error.message : 'Could not create the todo list.'),
    )
  }

  const createNote = () => {
    createAsset('Sticky Note', null, 'Note', boardViewRef.current?.getNewCardPosition()).catch((error: unknown) =>
      setActionError(error instanceof Error ? error.message : 'Could not create the sticky note.'),
    )
  }

  const tools = () => (
    <Tools presets={presets} selectedPreset={selectedPreset} onPresetChange={setSelectedPreset} onCreateNote={createNote} />
  )

  const stage =
    activeView === 'calendar' ? (
      <div className="pw-calendar">
        {look.polish ? <ProtoCalendar assets={assets} /> : <CalendarView assets={assets} />}
        {shownError && !look.polish ? <p className="pw-board__error" role="alert">{shownError}</p> : null}
      </div>
    ) : (
      <ProtoBoard
        workspaceId={workspaceId}
        assets={assets}
        isLoading={isLoading}
        error={look.polish ? null : shownError}
        polish={look.polish}
        emptyState={
          <div className="pw-empty">
            <span className="pw-empty__icon" aria-hidden="true">
              <IconChecklist size={26} stroke={2} />
            </span>
            <h2>Your board is empty</h2>
            <p>Drag a todo list or a sticky note in from the top bar, or drop one in the middle of the board.</p>
            <div className="pw-empty__actions">
              <Button leftSection={<IconChecklist size={16} />} onClick={createTodo}>
                Add a todo list
              </Button>
              <Button variant="default" leftSection={<IconNote size={16} />} onClick={createNote}>
                Add a sticky note
              </Button>
            </div>
          </div>
        }
        deletingIds={deletingIds}
        viewRef={boardViewRef}
        onDrop={handleDrop}
        onDelete={requestDelete}
        onUpdate={handleUpdate}
      />
    )

  const view = <ViewSwitch value={activeView} onChange={setActiveView} />
  const title = (
    <Tooltip label={name} disabled={look.ui === undefined} openDelay={200} events={{ hover: true, focus: true, touch: true }}>
      <Text className="pw-name" title={look.ui !== undefined ? undefined : name} component="h1" tabIndex={look.ui !== undefined ? 0 : undefined}>
        {name}
      </Text>
    </Tooltip>
  )

  return (
    <div className="pw-root" data-look={look.id} data-family={look.family ?? look.id} data-layout={look.chrome === 'topbar' ? 'bar' : undefined}>
      <>
          <header className="pw-bar pw-bar--fig">
            {title}
            <span className="pw-bar__divider" aria-hidden="true" />
            {tools()}
            {look.navViews ? null : (
              <>
                <span className="pw-bar__divider" aria-hidden="true" />
                {view}
              </>
            )}
            <span className="pw-spacer" />
            <Presence viewers={viewers} />
            <MembersMenu workspaceId={workspaceId} share />
          </header>
          <div className="pw-stage">
            {stage}
            {look.polish && shownError ? (
              <div className={connectionStatus === 'connected' ? 'pw-banner pw-banner--error' : 'pw-banner pw-banner--warn'} role="alert">
                {connectionStatus === 'reconnecting' ? <Loader size={14} color="currentColor" /> : <IconAlertCircle size={16} />}
                <span>{shownError}</span>
              </div>
            ) : null}
          </div>
      </>

      <Modal
        opened={assetToDelete !== null}
        onClose={() => {
          setDeleteTargetId(null)
          setDeleteError(null)
        }}
        title="Delete item?"
        centered
        size="sm"
        closeOnClickOutside={false}
        radius={look.family === 'figjam' ? 'xl' : 'md'}
        closeButtonProps={{ 'aria-label': 'Close' }}
      >
        <Text size="sm" mb="md">
          Are you sure you want to delete <strong>{assetToDelete?.title}</strong>? This action cannot be undone.
        </Text>
        {deleteError ? <Text size="sm" c="red.7" mb="sm" role="alert">{deleteError}</Text> : null}
        <Checkbox
          size="xs"
          color="ink"
          label="Don’t ask again for now"
          checked={confirmFuture}
          onChange={(event) => setConfirmFuture(event.currentTarget.checked)}
          disabled={assetToDelete ? deletingIds.has(assetToDelete.id) : false}
          mb="lg"
        />
        <div className="pw-modal__actions">
          <Button variant="default" onClick={() => setDeleteTargetId(null)} disabled={assetToDelete ? deletingIds.has(assetToDelete.id) : false}>
            Cancel
          </Button>
          <Button color="red" onClick={confirmDelete} loading={assetToDelete ? deletingIds.has(assetToDelete.id) : false}>
            Delete item
          </Button>
        </div>
      </Modal>
    </div>
  )
}
