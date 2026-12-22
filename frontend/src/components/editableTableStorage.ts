import { normalizeDefaultColumnNames, type EditableTableData } from './editableTableModel'

export const EDITABLE_TABLE_STORAGE_KEY = 'manageD.editableTable'

export type EditableTableRepository = {
  load: () => EditableTableData | null
  save: (table: EditableTableData) => boolean
}

export function createEditableTableRepository(storage: Storage): EditableTableRepository {
  return {
    load: () => {
      const table = loadEditableTable(storage)
      return table ? normalizeDefaultColumnNames(table) : null
    },
    save: (table) => saveEditableTable(storage, table),
  }
}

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

export function loadEditableTable(storage: Pick<Storage, 'getItem'>): EditableTableData | null {
  try {
    const raw = storage.getItem(EDITABLE_TABLE_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isEditableTableData(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function saveEditableTable(
  storage: Pick<Storage, 'setItem'>,
  table: EditableTableData,
): boolean {
  try {
    storage.setItem(EDITABLE_TABLE_STORAGE_KEY, JSON.stringify(table))
    return true
  } catch {
    return false
  }
}
