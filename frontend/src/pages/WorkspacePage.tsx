import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Checkbox, Modal, Text } from '@mantine/core'
import { IconChecklist, IconNote } from '@tabler/icons-react'
import { useParams } from 'react-router-dom'
import { loadPresets, type AssetDelta, type AssetSnapshot, type PresetInfo } from '../api/assets'
import Board from '../components/board/Board'
import type { BoardPoint, BoardView } from '../components/board/boardModel'
import CalendarView from '../components/CalendarView'
import StatusBanner from '../components/StatusBanner'
import WorkspaceTopBar from '../components/WorkspaceTopBar'
import { useWorkspace } from '../context/WorkspaceContext'
import { WorkspaceProvider } from '../context/WorkspaceProvider'
import { ASSET_CARD_REGISTRY, type AssetCardDefinition } from '../components/assetRegistry'
import '../components/DeleteConfirmation.css'
import { useView } from '../context/ViewContext'
import './WorkspacePage.css'

type WorkspaceBoardProps = {
  workspaceId: string
}

function WorkspaceBoard({ workspaceId }: WorkspaceBoardProps) {
  const {
    assets,
    viewers,
    isLoading,
    error: workspaceError,
    connectionStatus,
    createAsset,
    deleteAsset,
    updateAsset,
  } = useWorkspace()
  const [actionError, setActionError] = useState<string | null>(null)
  const [deletingIds, setDeletingIds] = useState<ReadonlySet<string>>(new Set())
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [skipDeleteConfirmation, setSkipDeleteConfirmation] = useState(false)
  const [confirmFutureDeletes, setConfirmFutureDeletes] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const boardViewRef = useRef<BoardView | null>(null)
  const [presets, setPresets] = useState<PresetInfo[]>([])
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)
  const [activeView, setActiveView] = useState<'board' | 'calendar'>('board')
  const [openEditorAssetId, setOpenEditorAssetId] = useState<string | null>(null)
  const { view: activeView } = useView()

  const assetToDelete = deleteTargetId ? assets.find((asset) => asset.id === deleteTargetId) ?? null : null

  const handleEditorOpened = useCallback((assetId: string) => {
    setOpenEditorAssetId((current) => current === assetId ? null : current)
  }, [])

  const statusMessage =
    connectionStatus === 'reconnecting'
      ? 'Connection lost. Reconnecting…'
      : connectionStatus === 'disconnected'
        ? 'Disconnected from the server. Reload the page to reconnect.'
        : null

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

    // dataTransfer can only be read while the drop event is being handled, so before any await.
    const draggedType = ASSET_CARD_REGISTRY
      .map((definition) => ({ definition, label: event.dataTransfer.getData(definition.dragMime) }))
      .find(({ label }) => Boolean(label))
    if (!draggedType) {
      return
    }
    const { definition, label } = draggedType
    const templateType = definition.templateType

    try {
      // The new asset shows up when the server's AssetCreated event arrives.
      await createAsset(label, definition.supportsPresets ? selectedPreset : null, templateType, position)
      setActionError(null)
    } catch (createError) {
      setActionError(createError instanceof Error ? createError.message : 'Could not create the asset.')
    }
  }

  const handleDelete = async (assetId: string, showDialogError = false) => {
    setDeletingIds((current) => new Set(current).add(assetId))

    try {
      // The asset disappears when the server's AssetDeleted event arrives.
      await deleteAsset(assetId)
      setActionError(null)
      setDeleteError(null)
      return true
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : 'Could not delete the asset.'
      if (showDialogError) {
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

  const handleUpdate = useCallback((asset: AssetSnapshot, delta: AssetDelta) => {
    // The change is already visible; this only reports a failure (the provider reloads the server's state).
    updateAsset(asset.id, delta)
      .then(() => setActionError(null))
      .catch((updateError: unknown) => {
        setActionError(updateError instanceof Error ? updateError.message : 'Could not save the change.')
      })
  }, [updateAsset])

  const handleCreateAsset = useCallback((definition: AssetCardDefinition) => {
    createAsset(
      definition.defaultTitle,
      definition.supportsPresets ? selectedPreset : null,
      definition.templateType,
      boardViewRef.current?.getNewCardPosition(),
    ).then((createdAssetId) => {
      if (definition.openOnCreate) {
        setOpenEditorAssetId(createdAssetId)
      }
    }).catch((createError: unknown) => {
      setActionError(createError instanceof Error
        ? createError.message
        : `Could not create the ${definition.toolbarLabel.toLowerCase()}.`)
    })
  }, [createAsset, selectedPreset])

  const handleRequestDelete = (asset: AssetSnapshot) => {
    if (skipDeleteConfirmation) {
      void handleDelete(asset.id)
      return
    }

    setConfirmFutureDeletes(false)
    setDeleteError(null)
    setDeleteTargetId(asset.id)
  }

  const handleConfirmDelete = async () => {
    if (!assetToDelete) {
      return
    }

    const deleted = await handleDelete(assetToDelete.id, true)
    if (deleted) {
      if (confirmFutureDeletes) {
        setSkipDeleteConfirmation(true)
      }
      setDeleteTargetId(null)
    }
  }

  const createNote = () => {
    // At the center of what the viewer is looking at, or the default spot if the board isn't shown
    createAsset('Sticky Note', null, 'Note', boardViewRef.current?.getNewCardPosition()).catch((createError: unknown) =>
      setActionError(createError instanceof Error ? createError.message : 'Could not create the sticky note.'),
    )
  }

  const createTodo = () => {
    createAsset('Todo List', selectedPreset, 'Todo', boardViewRef.current?.getNewCardPosition()).catch((createError: unknown) =>
      setActionError(createError instanceof Error ? createError.message : 'Could not create the todo list.'),
    )
  }

  const shownError = actionError ?? workspaceError ?? statusMessage
  const errorTone = connectionStatus === 'reconnecting' ? 'warn' : 'error'
  const isDeleting = assetToDelete ? deletingIds.has(assetToDelete.id) : false

  return (
    <>
      <WorkspaceTopBar
        workspaceId={workspaceId}
        viewers={viewers}
        presets={presets}
        selectedPreset={selectedPreset}
        onPresetChange={setSelectedPreset}
        onCreateAsset={handleCreateAsset}
      />
      {activeView === 'calendar' ? (
        <>
          {actionError ?? workspaceError ?? statusMessage ? (
            <p className="calendar__error" role="alert">{actionError ?? workspaceError ?? statusMessage}</p>
          ) : null}
          <CalendarView assets={assets} />
        </>
      ) : (
        <Board
          workspaceId={workspaceId}
          assets={assets}
          isLoading={isLoading}
          error={actionError ?? workspaceError ?? statusMessage}
          deletingIds={deletingIds}
          viewRef={boardViewRef}
          openEditorAssetId={openEditorAssetId}
          onEditorOpened={handleEditorOpened}
          onDrop={handleDrop}
          onDelete={handleRequestDelete}
          onUpdate={handleUpdate}
        onCreateNote={createNote}
      />
      <div className="workspace-stage">
        {activeView === 'calendar' ? (
          <>
            <StatusBanner message={shownError} tone={errorTone} />
            <CalendarView assets={assets} />
          </>
        ) : (
          <Board
            workspaceId={workspaceId}
            assets={assets}
            isLoading={isLoading}
            error={shownError}
            errorTone={errorTone}
            emptyState={
              <div className="board-empty">
                <span className="board-empty__icon" aria-hidden="true">
                  <IconChecklist size={26} stroke={2} />
                </span>
                <h2>Your board is empty</h2>
                <p>Drag a todo list or a sticky note in from the top bar, or drop one in the middle of the board.</p>
                <div className="board-empty__actions">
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
            onDelete={handleRequestDelete}
            onUpdate={handleUpdate}
          />
        )}
      </div>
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
        closeOnEscape={!isDeleting}
        withCloseButton={false}
      >
        <Text size="sm" mb="md">
          Are you sure you want to delete <strong>{assetToDelete?.title}</strong>? This action cannot be undone.
        </Text>
        {deleteError ? <Text size="sm" c="red.7" mb="sm" role="alert">{deleteError}</Text> : null}
        <Checkbox
          size="xs"
          label="Don’t ask again for now"
          checked={confirmFutureDeletes}
          onChange={(event) => setConfirmFutureDeletes(event.currentTarget.checked)}
          disabled={isDeleting}
          mb="lg"
        />
        <div className="workspace-dialog__actions">
          <Button
            data-autofocus
            variant="default"
            onClick={() => {
              setDeleteTargetId(null)
              setDeleteError(null)
            }}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button color="red" onClick={handleConfirmDelete} disabled={isDeleting}>
            {isDeleting ? 'Deleting…' : 'Delete item'}
          </Button>
        </div>
      </Modal>
    </>
  )
}

function WorkspacePage() {
  const { workspaceId } = useParams()

  if (!workspaceId) {
    return null
  }

  return (
    <WorkspaceProvider key={workspaceId} workspaceId={workspaceId}>
      <WorkspaceBoard workspaceId={workspaceId} />
    </WorkspaceProvider>
  )
}

export default WorkspacePage
