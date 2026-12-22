import { normalizeDefaultColumnNames, type EditableTableData } from '../editableTableModel'

export const EMPTY_EDITABLE_TABLE: EditableTableData = { columns: [], rows: [] }

export function parseEditableTableContent(content: string): EditableTableData {
  if (!content) return EMPTY_EDITABLE_TABLE

  try {
    const parsed = JSON.parse(content) as EditableTableData
    if (Array.isArray(parsed.columns) && Array.isArray(parsed.rows)) {
      return normalizeDefaultColumnNames(parsed)
    }
  } catch {
    // Fall through to the empty table for malformed or legacy content.
  }

  return EMPTY_EDITABLE_TABLE
}

export function serializeEditableTable(table: EditableTableData): string {
  return JSON.stringify(table)
}
