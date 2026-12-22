import { useEffect, useState } from 'react'
import { IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import EditableTable from './EditableTable'
import {
  addColumn,
  addRow,
  deleteColumn,
  deleteRow,
  normalizeDefaultColumnNames,
  updateCell,
  updateRowTitle,
  updateColumnName,
  type EditableTableData,
} from './editableTableModel'
import './TableAsset.css'

type TableAssetProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
  onTableChange?: (table: EditableTableData) => void
}

const defaultTable: EditableTableData = { columns: [], rows: [] }

let idCounter = 0
function createId(prefix: string) {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}

function parseTable(content: string): EditableTableData {
  if (!content) return defaultTable
  try {
    const parsed = JSON.parse(content) as EditableTableData
    if (Array.isArray(parsed.columns) && Array.isArray(parsed.rows)) {
      return normalizeDefaultColumnNames(parsed)
    }
  } catch {
    // Use the default for legacy or malformed content.
  }
  return defaultTable
}

export default function TableAsset({ asset, isDeleting, onDelete, onUpdate, onTableChange }: TableAssetProps) {
  const [table, setTable] = useState(() => parseTable(asset.noteContent))
  const [titleDraft, setTitleDraft] = useState(asset.title)

  useEffect(() => {
    const timeout = window.setTimeout(() => setTable(parseTable(asset.noteContent)), 0)
    return () => window.clearTimeout(timeout)
  }, [asset.noteContent])

  useEffect(() => {
    const timeout = window.setTimeout(() => setTitleDraft(asset.title), 0)
    return () => window.clearTimeout(timeout)
  }, [asset.title])

  const update = (next: EditableTableData) => {
    setTable(next)
    onTableChange?.(next)
    onUpdate(asset, { noteContent: JSON.stringify(next) })
  }

  return (
    <article className="table-asset">
      <header className="table-asset__header asset-drag-handle">
        <input
          className="table-asset__title nodrag"
          value={titleDraft}
          aria-label="Table name"
          onChange={(event) => setTitleDraft(event.currentTarget.value)}
          onBlur={() => {
            const trimmedTitle = titleDraft.trim()
            if (!trimmedTitle) {
              setTitleDraft(asset.title)
              return
            }
            setTitleDraft(trimmedTitle)
            if (trimmedTitle !== asset.title) onUpdate(asset, { title: trimmedTitle })
          }}
        />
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
          onFontSizeChange={(fontSize) => update({ ...table, fontSize })}
          onAddColumn={() => update(addColumn(table, createId('column'), `Column ${table.columns.length + 1}`))}
          onDeleteColumn={(columnId) => update(deleteColumn(table, columnId))}
          onUpdateColumnName={(columnId, name) => update(updateColumnName(table, columnId, name))}
          onAddRow={() => update(addRow(table, createId('row')))}
          onDeleteRow={(rowId) => update(deleteRow(table, rowId))}
          onUpdateRowTitle={(rowId, title) => update(updateRowTitle(table, rowId, title))}
          onUpdateCell={(rowId, columnId, value) => update(updateCell(table, rowId, columnId, value))}
        />
      </div>
    </article>
  )
}
