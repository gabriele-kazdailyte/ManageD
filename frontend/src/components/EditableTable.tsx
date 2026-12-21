import { IconPlus, IconTrash } from '@tabler/icons-react'
import type { EditableTableData } from './editableTableModel'
import './EditableTable.css'

type EditableTableProps = {
  table: EditableTableData
  onAddColumn: () => void
  onDeleteColumn: (columnId: string) => void
  onUpdateColumnName: (columnId: string, name: string) => void
  onAddRow: () => void
  onDeleteRow: (rowId: string) => void
  onUpdateCell: (rowId: string, columnId: string, value: string) => void
}

function EditableTable({
  table,
  onAddColumn,
  onDeleteColumn,
  onUpdateColumnName,
  onAddRow,
  onDeleteRow,
  onUpdateCell,
}: EditableTableProps) {
  return (
    <div className="editable-table">
      <div className="editable-table__actions">
        <button type="button" className="editable-table__button editable-table__button--primary" onClick={onAddColumn}>
          <IconPlus size={16} /> Add column
        </button>
        <button type="button" className="editable-table__button" onClick={onAddRow}>
          <IconPlus size={16} /> Add row
        </button>
      </div>

      <div className="editable-table__scroll">
        <table className="editable-table__grid">
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th key={column.id}>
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
                      disabled={table.columns.length <= 1}
                      aria-label={`Delete ${column.name} column`}
                      title={table.columns.length <= 1 ? 'A table needs at least one column' : `Delete ${column.name} column`}
                    >
                      <IconTrash size={15} />
                    </button>
                  </div>
                </th>
              ))}
              <th className="editable-table__row-actions-heading" aria-label="Row actions" />
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={row.id}>
                {table.columns.map((column) => (
                  <td key={column.id}>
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
