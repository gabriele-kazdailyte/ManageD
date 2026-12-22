import type { EditableTableData } from '../editableTableModel'

function isStringRecord(value: unknown): value is Record<string, string> {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
    && Object.values(value).every((entry) => typeof entry === 'string')
}

export function isEditableTableData(value: unknown): value is EditableTableData {
  if (typeof value !== 'object' || value === null) return false
  const table = value as Partial<EditableTableData>
  if (table.fontSize !== undefined && (typeof table.fontSize !== 'number' || !Number.isFinite(table.fontSize))) return false
  return Array.isArray(table.columns)
    && table.columns.every((column) =>
      typeof column === 'object'
      && column !== null
      && typeof column.id === 'string'
      && typeof column.name === 'string',
    )
    && Array.isArray(table.rows)
    && table.rows.every((row) =>
      typeof row === 'object'
      && row !== null
      && typeof row.id === 'string'
      && (row.title === undefined || typeof row.title === 'string')
      && isStringRecord(row.cells),
    )
}
