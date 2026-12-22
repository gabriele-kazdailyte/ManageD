import { memo, useEffect, useState } from 'react'
import { NodeResizer, useUpdateNodeInternals, type NodeProps, type ResizeParams } from '@xyflow/react'
import TableAsset from '../TableAsset'
import { useBoardActions } from './BoardActionsContext'
import { MAX_CARD_SIZE, MIN_CARD_HEIGHT, MIN_CARD_WIDTH, resizeDelta, type AssetNode } from './boardModel'
import type { EditableTableData } from '../editableTableModel'

function tableDimensions(content: string) {
  try {
    const table = JSON.parse(content) as { columns?: unknown[]; rows?: unknown[] }
    const columnCount = Array.isArray(table.columns) ? table.columns.length : 0
    const rowCount = Array.isArray(table.rows) ? table.rows.length : 0
    return {
      width: Math.min(1200, Math.max(360, columnCount * 180 + 40)),
      height: Math.min(1200, Math.max(210, 82 + rowCount * 38)),
    }
  } catch {
    return { width: 400, height: 210 }
  }
}

function TableNode({ data, selected, id }: NodeProps<AssetNode>) {
  const { onUpdate, onDelete } = useBoardActions()
  const { asset } = data
  const isSized = asset.sizeX > 0 || asset.sizeY > 0
  const updateNodeInternals = useUpdateNodeInternals()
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
      width: Math.min(1200, Math.max(360, table.columns.length * 180 + 40)),
      height: Math.min(1200, Math.max(210, 82 + table.rows.length * 38)),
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
        onTableChange={handleTableChange}
      />
    </div>
  )
}

export default memo(TableNode)
