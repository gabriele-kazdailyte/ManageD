import { IconTrash } from '@tabler/icons-react'
import type { EditableTableData } from '../editableTableModel'
import {
  TABLE_EDITOR_PADDING,
  TABLE_EDITOR_BORDER,
  TABLE_ROW_ACTION_WIDTH,
  TABLE_RIGHT_EDGE_GUARD,
  columnNameWidth,
  rowNameWidth,
} from './tableDimensions'

export type EditableTableColumnActions = {
  onDeleteColumn: (columnId: string) => void
  onUpdateColumnName: (columnId: string, name: string) => void
  onUpdateCell: (rowId: string, columnId: string, value: string) => void
}

export type EditableTableRowActions = {
  onUpdateRowTitle: (rowId: string, title: string) => void
}

type EditableTableGridProps = {
  table: EditableTableData
  fontSize: number
  columnWidths: Record<string, number>
  rowNameWidthOverride: number | null
  rowHeights: Record<string, number>
  columnActions: EditableTableColumnActions
  rowActions: EditableTableRowActions
  onDeleteRow: (rowId: string) => void
  onBeginColumnResize: (event: React.PointerEvent, columnId: string, startWidth: number) => void
  onBeginRowNameResize: (event: React.PointerEvent, startWidth: number) => void
  onBeginRowResize: (event: React.PointerEvent, rowId: string) => void
}

export default function EditableTableGrid({
  table,
  fontSize,
  columnWidths,
  rowNameWidthOverride,
  rowHeights,
  columnActions,
  rowActions,
  onDeleteRow,
  onBeginColumnResize,
  onBeginRowNameResize,
  onBeginRowResize,
}: EditableTableGridProps) {
  const rowNameColumnWidth = rowNameWidthOverride ?? rowNameWidth(table)

  return (
    <div className="editable-table__scroll">
      <table
        className="editable-table__grid"
        style={{
          '--table-font-size': `${fontSize}pt`,
          width: table.columns.reduce(
            (total, column) => total + (columnWidths[column.id] ?? columnNameWidth(column.name)),
            rowNameColumnWidth + TABLE_ROW_ACTION_WIDTH + TABLE_EDITOR_PADDING + TABLE_EDITOR_BORDER + TABLE_RIGHT_EDGE_GUARD,
          ),
        } as React.CSSProperties}
      >
        <thead>
          <tr>
            <th
              className="editable-table__row-name-heading"
              aria-label="Row names"
              style={{ width: rowNameColumnWidth }}
            >
              <span
                className="editable-table__row-name-resizer"
                onPointerDown={(event) => onBeginRowNameResize(event, rowNameColumnWidth)}
                aria-hidden="true"
              />
            </th>
            {table.columns.map((column) => (
              <th key={column.id} style={{ width: columnWidths[column.id] ?? columnNameWidth(column.name) }}>
                <div className="editable-table__header">
                  <input
                    aria-label={`Column name ${column.name}`}
                    value={column.name}
                    onChange={(event) => columnActions.onUpdateColumnName(column.id, event.currentTarget.value)}
                  />
                  <button
                    type="button"
                    className="editable-table__icon-button"
                    onClick={() => columnActions.onDeleteColumn(column.id)}
                    aria-label={`Delete ${column.name} column`}
                    title={`Delete ${column.name} column`}
                  >
                    <IconTrash size={15} />
                  </button>
                </div>
                <span
                  className="editable-table__column-resizer"
                  onPointerDown={(event) => onBeginColumnResize(event, column.id, columnWidths[column.id] ?? columnNameWidth(column.name))}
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
              <td className="editable-table__row-name" style={{ width: rowNameColumnWidth }}>
                <input
                  aria-label={`Name for row ${rowIndex + 1}`}
                  value={row.title ?? `Row ${rowIndex + 1}`}
                  onChange={(event) => rowActions.onUpdateRowTitle(row.id, event.currentTarget.value)}
                />
              </td>
              {table.columns.map((column) => (
                <td key={column.id} style={{ width: columnWidths[column.id] ?? columnNameWidth(column.name) }}>
                  <input
                    aria-label={`${column.name}, row ${rowIndex + 1}`}
                    value={row.cells[column.id] ?? ''}
                    onChange={(event) => columnActions.onUpdateCell(row.id, column.id, event.currentTarget.value)}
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
                  onPointerDown={(event) => onBeginRowResize(event, row.id)}
                  aria-hidden="true"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
