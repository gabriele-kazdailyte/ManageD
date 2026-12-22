import { describe, expect, it } from 'vitest'
import {
  addColumn,
  addRow,
  deleteColumn,
  deleteRow,
  updateCell,
  updateColumnName,
  type EditableTableData,
} from './editableTableModel'

const table: EditableTableData = {
  columns: [
    { id: 'name', name: 'Name' },
    { id: 'status', name: 'Status' },
  ],
  rows: [{ id: 'row-1', cells: { name: 'Alpha', status: 'Open' } }],
}

describe('editableTableModel', () => {
  it('adds and deletes columns while keeping row cells aligned', () => {
    const withColumn = addColumn(table, 'notes', 'Notes')
    expect(withColumn.columns.map((column) => column.name)).toEqual(['Name', 'Status', 'Notes'])
    expect(withColumn.rows[0].cells.notes).toBe('')

    const withoutColumn = deleteColumn(withColumn, 'status')
    expect(withoutColumn.columns.map((column) => column.id)).toEqual(['name', 'notes'])
    expect(withoutColumn.rows[0].cells).not.toHaveProperty('status')
  })

  it('can delete columns until the table is empty', () => {
    const noName = deleteColumn(table, 'name')
    expect(noName.columns.map((column) => column.id)).toEqual(['status'])
    expect(deleteColumn(noName, 'status').columns).toHaveLength(0)
  })

  it('updates names and cells and manages rows', () => {
    const renamed = updateColumnName(table, 'name', 'Task')
    const edited = updateCell(renamed, 'row-1', 'name', 'Beta')
    const withRow = addRow(edited, 'row-2')
    expect(withRow.rows[1].cells).toEqual({ name: '', status: '' })

    const withoutRow = deleteRow(withRow, 'row-1')
    expect(withoutRow.rows.map((row) => row.id)).toEqual(['row-2'])
  })
})
