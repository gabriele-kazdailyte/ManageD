import { IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import EditableTable from './EditableTable'
import {
  addColumn,
  addRow,
  deleteColumn,
  deleteRow,
  updateCell,
  updateRowTitle,
  updateColumnName,
  type EditableTableData,
} from './editableTableModel'
import TableAssetTitle from './table/TableAssetTitle'
import { useTableAssetState, useTableTitle } from './table/useTableAssetState'
import './TableAsset.css'

type TableAssetProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
  onTableChange?: (table: EditableTableData) => void
  getZoom?: () => number
}

let idCounter = 0
function createId(prefix: string) {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}

export default function TableAsset({ asset, isDeleting, onDelete, onUpdate, onTableChange, getZoom }: TableAssetProps) {
  const { table, update, markDeleting } = useTableAssetState(asset, onUpdate, onTableChange, isDeleting)
  const { titleDraft, setTitleDraft, commitTitle } = useTableTitle(asset, onUpdate)

  return (
    <article className="table-asset">
      <header className="table-asset__header asset-drag-handle">
        <TableAssetTitle titleDraft={titleDraft} onTitleChange={setTitleDraft} onCommitTitle={commitTitle} />
        <button
          type="button"
          className="table-asset__delete nodrag"
          onClick={() => {
            markDeleting()
            onDelete(asset)
          }}
          disabled={isDeleting}
          aria-label={`Delete ${asset.title}`}
        >
          <IconX size={15} stroke={2} />
        </button>
      </header>
      <div className="table-asset__editor nodrag">
        <EditableTable
          table={table}
          getZoom={getZoom}
          formatting={{ onFontSizeChange: (fontSize) => update((current) => ({ ...current, fontSize })) }}
          structure={{
            onAddColumn: () => update((current) => addColumn(current, createId('column'), `Column ${current.columns.length + 1}`)),
            onDeleteColumn: (columnId) => update((current) => deleteColumn(current, columnId)),
            onAddRow: () => update((current) => addRow(current, createId('row'))),
            onDeleteRow: (rowId) => update((current) => deleteRow(current, rowId)),
          }}
          columns={{
            onUpdateColumnName: (columnId, name) => update((current) => updateColumnName(current, columnId, name)),
            onUpdateCell: (rowId, columnId, value) => update((current) => updateCell(current, rowId, columnId, value)),
          }}
          rows={{ onUpdateRowTitle: (rowId, title) => update((current) => updateRowTitle(current, rowId, title)) }}
        />
      </div>
    </article>
  )
}
