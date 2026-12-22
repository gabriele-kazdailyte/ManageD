import type { EditableTableData } from './editableTableModel'
import { isEditableTableData } from './table/editableTableValidation'

export const EDITABLE_TABLE_STORAGE_KEY = 'manageD.editableTable'

export type EditableTableRepository = {
  load: () => EditableTableData | null
  save: (table: EditableTableData) => boolean
}

export function createEditableTableRepository(storage: Storage, userId: string): EditableTableRepository {
  const key = `${EDITABLE_TABLE_STORAGE_KEY}:${userId}`
  return {
    load: () => {
      try {
        const raw = storage.getItem(key)
        if (!raw) return null
        const parsed: unknown = JSON.parse(raw)
        return isEditableTableData(parsed) ? parsed : null
      } catch {
        return null
      }
    },
    save: (table) => {
      try {
        storage.setItem(key, JSON.stringify(table))
        return true
      } catch {
        return false
      }
    },
  }
}

export { isEditableTableData } from './table/editableTableValidation'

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
