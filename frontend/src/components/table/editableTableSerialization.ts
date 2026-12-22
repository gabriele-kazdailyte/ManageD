import type { EditableTableData } from '../editableTableModel'
import { isEditableTableData } from './editableTableValidation'

export const EMPTY_EDITABLE_TABLE: EditableTableData = { columns: [], rows: [] }

export function parseEditableTableContent(content: string): EditableTableData {
  if (!content) return EMPTY_EDITABLE_TABLE

  try {
    const parsed: unknown = JSON.parse(content)
    if (isEditableTableData(parsed)) return parsed
  } catch {
    // Fall through to the empty table for malformed or legacy content.
  }

  return EMPTY_EDITABLE_TABLE
}

export function serializeEditableTable(table: EditableTableData): string {
  return JSON.stringify(table)
}
