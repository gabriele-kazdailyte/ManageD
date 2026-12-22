import type { SetStateAction } from 'react'
import {
  addColumn,
  addRow,
  deleteColumn,
  deleteRow,
  updateCell,
  updateColumnName,
  updateRowTitle,
  type EditableTableData,
} from '../editableTableModel'

let idCounter = 0
function createId(prefix: string) {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}

export function useTableEditorActions(updateTable: (update: SetStateAction<EditableTableData>) => void) {
  return {
    formatting: {
      onFontSizeChange: (fontSize: number) => updateTable((current) => ({ ...current, fontSize })),
    },
    structure: {
      onAddColumn: () => updateTable((current) => addColumn(current, createId('column'), `Column ${current.columns.length + 1}`)),
      onDeleteColumn: (columnId: string) => updateTable((current) => deleteColumn(current, columnId)),
      onAddRow: () => updateTable((current) => addRow(current, createId('row'))),
      onDeleteRow: (rowId: string) => updateTable((current) => deleteRow(current, rowId)),
    },
    columns: {
      onUpdateColumnName: (columnId: string, name: string) =>
        updateTable((current) => updateColumnName(current, columnId, name)),
      onUpdateCell: (rowId: string, columnId: string, value: string) =>
        updateTable((current) => updateCell(current, rowId, columnId, value)),
    },
    rows: {
      onUpdateRowTitle: (rowId: string, title: string) =>
        updateTable((current) => updateRowTitle(current, rowId, title)),
    },
  }
}
