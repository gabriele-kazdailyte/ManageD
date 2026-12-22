import { useState } from 'react'
import EditableTable from '../components/EditableTable'
import {
  addColumn,
  addRow,
  deleteColumn,
  deleteRow,
  normalizeDefaultColumnNames,
  updateCell,
  updateRowTitle,
  updateColumnName,
  type EditableTableData,
} from '../components/editableTableModel'
import { createEditableTableRepository } from '../components/editableTableStorage'
import { useEditableTablePersistence } from '../components/table/useEditableTablePersistence'
import './TablePage.css'

let idCounter = 0

function createId(prefix: string) {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}

const INITIAL_TABLE: EditableTableData = {
  columns: [],
  rows: [],
}

function TablePage() {
  const [repository] = useState(() => createEditableTableRepository(window.localStorage))
  const { table, saveState, updateTable } = useEditableTablePersistence(
    normalizeDefaultColumnNames(INITIAL_TABLE),
    repository,
  )

  return (
    <section className="table-page">
      <header className="table-page__header">
        <div>
          <p className="table-page__eyebrow">Workspace tool</p>
          <h1>Table</h1>
          <p>Edit cells and structure directly in the table.</p>
        </div>
        <span className={`table-page__save table-page__save--${saveState}`} role="status">
          {saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Could not save' : 'Saved'}
        </span>
      </header>
      <EditableTable
        table={table}
        onFontSizeChange={(fontSize) => updateTable((current) => ({ ...current, fontSize }))}
        onAddColumn={() => updateTable((current) => {
          const id = createId('column')
          return addColumn(current, id, `Column ${current.columns.length + 1}`)
        })}
        onDeleteColumn={(columnId) => updateTable((current) => deleteColumn(current, columnId))}
        onUpdateColumnName={(columnId, name) => updateTable((current) => updateColumnName(current, columnId, name))}
        onAddRow={() => updateTable((current) => addRow(current, createId('row')))}
        onDeleteRow={(rowId) => updateTable((current) => deleteRow(current, rowId))}
        onUpdateRowTitle={(rowId, title) => updateTable((current) => updateRowTitle(current, rowId, title))}
        onUpdateCell={(rowId, columnId, value) => updateTable((current) => updateCell(current, rowId, columnId, value))}
      />
    </section>
  )
}

export default TablePage
