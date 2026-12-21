import { describe, expect, it } from 'vitest'
import type { EditableTableData } from './editableTableModel'
import {
  EDITABLE_TABLE_STORAGE_KEY,
  loadEditableTable,
  saveEditableTable,
} from './editableTableStorage'

const table: EditableTableData = {
  columns: [{ id: 'name', name: 'Name' }],
  rows: [{ id: 'row-1', cells: { name: 'Alpha' } }],
}

describe('editableTableStorage', () => {
  it('round trips table data', () => {
    let stored: string | null = null
    const storage = {
      getItem: () => stored,
      setItem: (_key: string, value: string) => { stored = value },
    }

    expect(saveEditableTable(storage, table)).toBe(true)
    expect(loadEditableTable(storage)).toEqual(table)
  })

  it('rejects malformed stored data', () => {
    const storage = { getItem: (key: string) => key === EDITABLE_TABLE_STORAGE_KEY ? '{broken' : null }
    expect(loadEditableTable(storage)).toBeNull()
  })

  it('reports storage failures', () => {
    const storage = { setItem: () => { throw new Error('blocked') } }
    expect(saveEditableTable(storage, table)).toBe(false)
  })
})
