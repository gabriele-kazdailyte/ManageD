import { useEffect, useState, type SetStateAction } from 'react'
import type { EditableTableData } from '../editableTableModel'
import type { EditableTableRepository } from '../editableTableStorage'

export type TableSaveState = 'saved' | 'saving' | 'error'

export function useEditableTablePersistence(
  initialTable: EditableTableData,
  repository: EditableTableRepository,
) {
  const [table, setTable] = useState<EditableTableData>(() => repository.load() ?? initialTable)
  const [saveState, setSaveState] = useState<TableSaveState>('saved')

  const updateTable = (update: SetStateAction<EditableTableData>) => {
    setSaveState('saving')
    setTable(update)
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSaveState(repository.save(table) ? 'saved' : 'error')
    }, 250)
    return () => {
      window.clearTimeout(timeout)
      repository.save(table)
    }
  }, [repository, table])

  return { table, saveState, updateTable }
}
