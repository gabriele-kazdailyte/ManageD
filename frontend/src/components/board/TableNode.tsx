import { memo, useEffect, useState } from 'react'
import { NodeResizer, useNode, useReactFlow, useUpdateNodeInternals, type NodeProps, type ResizeParams } from '@xyflow/react'
import TableAsset from '../TableAsset'
import { useBoardActions } from './BoardActionsContext'
import { MAX_CARD_SIZE, MIN_CARD_HEIGHT, MIN_CARD_WIDTH, resizeDelta, type AssetNode } from './boardModel'
import type { EditableTableData } from '../editableTableModel'

function tableDimensions(content: string) {
  try {
    const table = JSON.parse(content) as { columns?: unknown[]; rows?: unknown[]; fontSize?: number }
    const columnCount = Array.isArray(table.columns) ? table.columns.length : 0
    const rowCount = Array.isArray(table.rows) ? table.rows.length : 0
    return {
      width: Math.min(1200, Math.max(360, columnCount * 180 + 158)),
      height: Math.min(1200, Math.max(210, 82 + rowCount * (38 * ((table.fontSize ?? 12) / 12)))),
    }
  } catch {
    return { width: 400, height: 210 }
  }
}

function TableNode({ data, selected, id }: NodeProps<AssetNode>) {
  const { onUpdate, onDelete } = useBoardActions()
  const { asset } = data
  const liveNode = useNode<AssetNode>(id)
  const isSized = liveNode?.height !== undefined
  const updateNodeInternals = useUpdateNodeInternals()
  const { getViewport } = useReactFlow()
  const handleResizeEnd = (_event: unknown, params: ResizeParams) => onUpdate(asset, resizeDelta(asset, params))
  const [dimensions, setDimensions] = useState(() => tableDimensions(asset.noteContent))

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDimensions(tableDimensions(asset.noteContent))
      updateNodeInternals(id)
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [asset.noteContent, id, updateNodeInternals])

  const handleTableChange = (table: EditableTableData) => {
    setDimensions({
      width: Math.min(1200, Math.max(360, table.columns.length * 180 + 158)),
      height: Math.min(1200, Math.max(210, 82 + table.rows.length * (38 * ((table.fontSize ?? 12) / 12)))),
    })
    window.requestAnimationFrame(() => updateNodeInternals(id))
  }

  return (
    <div
      className={isSized ? 'asset-node table-node asset-node--sized' : 'asset-node table-node'}
      style={isSized ? undefined : dimensions}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={MIN_CARD_WIDTH}
        minHeight={MIN_CARD_HEIGHT}
        maxWidth={MAX_CARD_SIZE}
        maxHeight={MAX_CARD_SIZE}
        onResizeEnd={handleResizeEnd}
      />
      <TableAsset
        asset={asset}
        isDeleting={data.isDeleting}
        onDelete={onDelete}
        onUpdate={onUpdate}
        getZoom={() => getViewport().zoom}
        onTableChange={handleTableChange}
      />
    </div>
  )
}

export default memo(TableNode)
