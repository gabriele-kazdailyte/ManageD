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
  zoom?: number
}

let idCounter = 0
function createId(prefix: string) {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}

export default function TableAsset({ asset, isDeleting, onDelete, onUpdate, onTableChange, zoom }: TableAssetProps) {
  const { table, update } = useTableAssetState(asset, onUpdate, onTableChange)
  const { titleDraft, setTitleDraft, commitTitle } = useTableTitle(asset, onUpdate)

  return (
    <article className="table-asset">
      <header className="table-asset__header asset-drag-handle">
        <TableAssetTitle titleDraft={titleDraft} onTitleChange={setTitleDraft} onCommitTitle={commitTitle} />
        <button
          type="button"
          className="table-asset__delete nodrag"
          onClick={() => onDelete(asset)}
          disabled={isDeleting}
          aria-label={`Delete ${asset.title}`}
        >
          <IconX size={15} stroke={2} />
        </button>
      </header>
      <div className="table-asset__editor nodrag">
        <EditableTable
          table={table}
          zoom={zoom}
          formatting={{ onFontSizeChange: (fontSize) => update({ ...table, fontSize }) }}
          structure={{
            onAddColumn: () => update(addColumn(table, createId('column'), `Column ${table.columns.length + 1}`)),
            onDeleteColumn: (columnId) => update(deleteColumn(table, columnId)),
            onAddRow: () => update(addRow(table, createId('row'))),
            onDeleteRow: (rowId) => update(deleteRow(table, rowId)),
          }}
          columns={{
            onUpdateColumnName: (columnId, name) => update(updateColumnName(table, columnId, name)),
            onUpdateCell: (rowId, columnId, value) => update(updateCell(table, rowId, columnId, value)),
          }}
          rows={{ onUpdateRowTitle: (rowId, title) => update(updateRowTitle(table, rowId, title)) }}
        />
      </div>
    </article>
  )
}
