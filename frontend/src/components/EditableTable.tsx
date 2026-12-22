import { useState } from 'react'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import type { EditableTableData } from './editableTableModel'
import './EditableTable.css'

type EditableTableProps = {
  table: EditableTableData
  onFontSizeChange?: (fontSize: number) => void
  onAddColumn: () => void
  onDeleteColumn: (columnId: string) => void
  onUpdateColumnName: (columnId: string, name: string) => void
  onAddRow: () => void
  onDeleteRow: (rowId: string) => void
  onUpdateRowTitle: (rowId: string, title: string) => void
  onUpdateCell: (rowId: string, columnId: string, value: string) => void
}

function EditableTable({
  table,
  onFontSizeChange,
  onAddColumn,
  onDeleteColumn,
  onUpdateColumnName,
  onAddRow,
  onDeleteRow,
  onUpdateRowTitle,
  onUpdateCell,
}: EditableTableProps) {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})
  const [rowHeights, setRowHeights] = useState<Record<string, number>>({})
  const fontSize = table.fontSize ?? 12

  const resizeColumn = (event: React.PointerEvent, columnId: string) => {
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = columnWidths[columnId] ?? 180
    const move = (pointerEvent: PointerEvent) => {
      setColumnWidths((current) => ({
        ...current,
        [columnId]: Math.max(80, startWidth + pointerEvent.clientX - startX),
      }))
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  const resizeRow = (event: React.PointerEvent, rowId: string) => {
    event.preventDefault()
    event.stopPropagation()
    const startY = event.clientY
    const startHeight = rowHeights[rowId] ?? 34
    const move = (pointerEvent: PointerEvent) => {
      setRowHeights((current) => ({
        ...current,
        [rowId]: Math.max(26, startHeight + pointerEvent.clientY - startY),
      }))
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  return (
    <div className="editable-table">
      <div className="editable-table__actions">
        <button
          type="button"
          className="editable-table__button"
          onClick={onAddColumn}
          aria-label="Add column"
          title="Add column"
        >
          <IconPlus size={16} /> Add column
        </button>
        <button
          type="button"
          className="editable-table__button"
          onClick={onAddRow}
          aria-label="Add row"
          title="Add row"
        >
          <IconPlus size={16} /> Add row
        </button>
        {onFontSizeChange ? (
          <label className="editable-table__font-size">
            <span>Size</span>
            <input
              type="number"
              min={8}
              max={32}
              step={1}
              value={fontSize}
              onChange={(event) => {
                const nextSize = Number(event.currentTarget.value)
                if (Number.isFinite(nextSize)) onFontSizeChange(Math.min(32, Math.max(8, nextSize)))
              }}
              aria-label="Table font size in points"
            />
            <span>pt</span>
          </label>
        ) : null}
      </div>

      <div className="editable-table__scroll">
        <table
          className="editable-table__grid"
          style={{
            '--table-font-size': `${fontSize}pt`,
            width: table.columns.reduce((total, column) => total + (columnWidths[column.id] ?? 180), 48),
          } as React.CSSProperties}
        >
          <thead>
            <tr>
              <th className="editable-table__row-title-heading">Row title</th>
              {table.columns.map((column) => (
                <th key={column.id} style={{ width: columnWidths[column.id] ?? 180 }}>
                  <div className="editable-table__header">
                    <input
                      aria-label={`Column name ${column.name}`}
                      value={column.name}
                      onChange={(event) => onUpdateColumnName(column.id, event.currentTarget.value)}
                    />
                    <button
                      type="button"
                      className="editable-table__icon-button"
                      onClick={() => onDeleteColumn(column.id)}
                      disabled={false}
                      aria-label={`Delete ${column.name} column`}
                      title={`Delete ${column.name} column`}
                    >
                      <IconTrash size={15} />
                    </button>
                  </div>
                  <span
                    className="editable-table__column-resizer"
                    onPointerDown={(event) => resizeColumn(event, column.id)}
                    aria-hidden="true"
                  />
                </th>
              ))}
              <th className="editable-table__row-actions-heading" aria-label="Row actions" />
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={row.id} style={{ height: rowHeights[row.id] ?? 34 }}>
                <td className="editable-table__row-title">
                  <input
                    aria-label={`Row ${rowIndex + 1} title`}
                    value={row.title ?? `Row ${rowIndex + 1}`}
                    onChange={(event) => onUpdateRowTitle(row.id, event.currentTarget.value)}
                  />
                </td>
                {table.columns.map((column) => (
                  <td key={column.id} style={{ width: columnWidths[column.id] ?? 180 }}>
                    <input
                      aria-label={`${column.name}, row ${rowIndex + 1}`}
                      value={row.cells[column.id] ?? ''}
                      onChange={(event) => onUpdateCell(row.id, column.id, event.currentTarget.value)}
                    />
                  </td>
                ))}
                <td className="editable-table__row-actions">
                  <button
                    type="button"
                    className="editable-table__icon-button"
                    onClick={() => onDeleteRow(row.id)}
                    aria-label={`Delete row ${rowIndex + 1}`}
                  >
                    <IconTrash size={15} />
                  </button>
                  <span
                    className="editable-table__row-resizer"
                    onPointerDown={(event) => resizeRow(event, row.id)}
                    aria-hidden="true"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.rows.length === 0 ? (
        <div className="editable-table__empty">
          No rows yet. <button type="button" onClick={onAddRow}>Add a row</button>
        </div>
      ) : null}
    </div>
  )
}

export default EditableTable
