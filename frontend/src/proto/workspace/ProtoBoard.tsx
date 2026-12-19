import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type OnBeforeDelete,
  type OnMoveEnd,
  type OnNodesChange,
  type NodeTypes,
  type NodeMouseHandler,
  type OnNodeDrag,
} from '@xyflow/react'
import type { AssetDelta, AssetSnapshot } from '../../api/assets'
import { BoardActionsContext, type BoardActions } from '../../components/board/BoardActionsContext'
import {
  assetsToNodes,
  CENTER_ANCHOR,
  DROP_ANCHOR,
  bringToFrontDelta,
  newCardPosition,
  positionDelta,
  type AssetNode,
  type BoardPoint,
  type BoardView,
} from '../../components/board/boardModel'
import NoteNode from './NoteNode'
import TodoNode from './TodoNode'
import { loadViewport, saveViewport } from '../../components/board/boardViewport'
import { MAX_ZOOM, MIN_ZOOM } from '../../components/board/boardCamera'
import { useBoardCamera } from '../../components/board/useBoardCamera'
import { hueFor, useLook } from './looks'
import { Skeleton } from '@mantine/core'
import '@xyflow/react/dist/style.css'

type BoardProps = {
  // v2: designed loading and empty states, and a minimap coloured like the cards.
  polish?: boolean
  emptyState?: React.ReactNode
  workspaceId: string
  assets: AssetSnapshot[]
  isLoading: boolean
  error: string | null
  deletingIds: ReadonlySet<string>
  // position is where the card should go, in board coordinates
  onDrop: (event: React.DragEvent<HTMLElement>, position: BoardPoint) => void
  viewRef?: RefObject<BoardView | null>
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
}

const handleDragOver = (event: React.DragEvent<HTMLElement>) => event.preventDefault()

// Defined outside the component so React Flow always sees the same object.
const nodeTypes: NodeTypes = { todo: TodoNode, note: NoteNode }
const MULTI_SELECT_KEYS = ['Shift', 'Meta', 'Control']
const DELETE_KEYS = ['Delete', 'Backspace']

// Hides the "React Flow" link. Allowed by the MIT license; the authors ask commercial users who hide it to consider a Pro subscription.
const PRO_OPTIONS = { hideAttribution: true }

function Flow({
  polish,
  emptyState,
  workspaceId,
  assets,
  isLoading,
  error,
  deletingIds,
  onDelete,
  onUpdate,
  onDrop,
  viewRef,
  containerRef,
}: BoardProps & { containerRef: RefObject<HTMLElement | null> }) {
  useBoardCamera(containerRef)
  const look = useLook()
  const { dots } = look

  const [model, setModel] = useState(() => ({
    assets,
    deletingIds,
    nodes: assetsToNodes(assets, deletingIds),
  }))
  let nodes = model.nodes
  if (model.assets !== assets || model.deletingIds !== deletingIds) {
    nodes = assetsToNodes(assets, deletingIds, model.nodes)
    setModel({ assets, deletingIds, nodes })
  }

  // The node components get actions through context. Keeping the latest callbacks in refs makes the
  // context value stable, so a parent re-render doesn't re-render every card.
  const latest = useRef({ assets, onDelete, onUpdate })
  useEffect(() => {
    latest.current = { assets, onDelete, onUpdate }
  })
  const actions = useMemo<BoardActions>(
    () => ({
      onDelete: (asset) => latest.current.onDelete(asset),
      onUpdate: (asset, delta) => latest.current.onUpdate(asset, delta),
    }),
    [],
  )

  const onNodesChange = useCallback<OnNodesChange<AssetNode>>((changes) => {
    // Local only: positions are sent to the server when a drag ends, and deletes go through the dialog.
    for (const change of changes.getByType('remove')) {
      changes.remove(change)
    }
    setModel((current) => ({ ...current, nodes: changes.applyTo(current.nodes) }))
  }, [])

  // Grabbing or clicking a card brings it above the others, once, and only if it isn't already on top.
  const bringToFront = useCallback((assetId: string) => {
    const { assets: current, onUpdate: update } = latest.current
    const delta = bringToFrontDelta(current, assetId)
    const asset = current.find((candidate) => candidate.id === assetId)
    if (delta && asset) {
      update(asset, delta)
    }
  }, [])
  const onNodeDragStart = useCallback<OnNodeDrag<AssetNode>>((_event, node) => bringToFront(node.id), [bringToFront])
  const onNodeClick = useCallback<NodeMouseHandler<AssetNode>>(
    (event, node) => {
      // A button acts on the card itself (× deletes it), so a z-order update sent with it could reach the server after the delete
      if (event.target instanceof Element && event.target.closest('button')) {
        return
      }
      bringToFront(node.id)
    },
    [bringToFront],
  )

  const onNodeDragStop = useCallback<OnNodeDrag<AssetNode>>((_event, _node, dragged) => {
    for (const node of dragged) {
      const { asset } = node.data
      const delta = positionDelta(node)
      if (delta.x !== asset.x || delta.y !== asset.y) {
        latest.current.onUpdate(asset, delta)
      }
    }
  }, [])

  // Never let React Flow remove nodes itself: the key press only opens the confirmation dialog, and the
  // card disappears when the server's AssetDeleted event arrives. The dialog handles one card at a time,
  // so with several cards selected the keys do nothing (use the card's × button).
  const onBeforeDelete = useCallback<OnBeforeDelete<AssetNode>>(async ({ nodes: toDelete }) => {
    if (toDelete.length === 1) {
      latest.current.onDelete(toDelete[0].data.asset)
    }
    return false
  }, [])

  const { fitView, screenToFlowPosition } = useReactFlow()

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLElement>) => {
      onDrop(event, newCardPosition(screenToFlowPosition({ x: event.clientX, y: event.clientY }), DROP_ANCHOR))
    },
    [onDrop, screenToFlowPosition],
  )

  useEffect(() => {
    if (!viewRef) {
      return
    }
    viewRef.current = {
      getNewCardPosition: () => {
        const rect = containerRef.current?.getBoundingClientRect()
        const center = screenToFlowPosition({
          x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2,
          y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2,
        })
        return newCardPosition(center, CENTER_ANCHOR)
      },
    }
    return () => {
      viewRef.current = null
    }
  }, [viewRef, containerRef, screenToFlowPosition])
  const initialized = useNodesInitialized()
  // A saved view for this workspace wins over fitting to the cards. Read once, on mount.
  const [savedViewport] = useState(() => loadViewport(workspaceId))
  const hasFitted = useRef(savedViewport !== undefined)
  const onMoveEnd = useCallback<OnMoveEnd>((_event, viewport) => saveViewport(workspaceId, viewport), [workspaceId])
  useEffect(() => {
    if (hasFitted.current || isLoading) {
      return
    }
    if (nodes.length === 0) {
      hasFitted.current = true
      return
    }
    if (initialized) {
      hasFitted.current = true
      void fitView({ maxZoom: 1, padding: 0.15 })
    }
  }, [isLoading, nodes.length, initialized, fitView])

  return (
    <BoardActionsContext.Provider value={actions}>
      <ReactFlow<AssetNode>
        nodes={nodes}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStart={onNodeDragStart}
        onNodeDragStop={onNodeDragStop}
        onNodeClick={onNodeClick}
        defaultViewport={savedViewport}
        onMoveEnd={onMoveEnd}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        nodesConnectable={false}
        deleteKeyCode={DELETE_KEYS}
        onBeforeDelete={onBeforeDelete}
        panOnScroll
        // 1:1 with the trackpad or wheel, like Excalidraw (React Flow's default is half speed).
        panOnScrollSpeed={1}
        zoomOnDoubleClick={false}
        zoomOnScroll={false}
        zoomOnPinch
        // Dragging empty canvas with the left or middle button pans the board; holding Shift draws a selection box instead.
        panOnDrag={[0, 1]}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={MULTI_SELECT_KEYS}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        proOptions={PRO_OPTIONS}
      >
        <Background variant={BackgroundVariant.Dots} gap={dots.gap} size={dots.size} />
        <Controls />
        <MiniMap
          pannable
          zoomable
          nodeBorderRadius={4}
          nodeColor={polish ? (node) => hueFor(look, node.type === 'note' ? 'note' : 'todo', node.id).head : undefined}
        />
      </ReactFlow>
      {error ? <p className="pw-board__error" role="alert">{error}</p> : null}
      {isLoading ? (
        polish ? (
          <div className="pw-board__overlay pw-board__overlay--skeleton" role="status" aria-label="Loading the board">
            <Skeleton height={190} width={260} radius={22} />
            <Skeleton height={250} width={260} radius={22} mt={36} />
            <Skeleton height={150} width={260} radius={22} mt={12} />
          </div>
        ) : (
          <div className="pw-board__overlay">Loading…</div>
        )
      ) : null}
      {polish && !isLoading && assets.length === 0 ? <div className="pw-board__empty">{emptyState}</div> : null}
    </BoardActionsContext.Provider>
  )
}

function Board(props: BoardProps) {
  const containerRef = useRef<HTMLElement>(null)
  return (
    <section ref={containerRef} className="pw-board">
      <ReactFlowProvider>
        <Flow {...props} containerRef={containerRef} />
      </ReactFlowProvider>
    </section>
  )
}

export default Board
