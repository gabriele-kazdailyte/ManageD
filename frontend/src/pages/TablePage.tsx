import { useEffect, useState } from 'react'
import type { SetStateAction } from 'react'
import EditableTable from '../components/EditableTable'
import {
  addColumn,
  addRow,
  deleteColumn,
  deleteRow,
  updateCell,
  updateColumnName,
  type EditableTableData,
} from '../components/editableTableModel'
import { loadEditableTable, saveEditableTable } from '../components/editableTableStorage'
import './TablePage.css'

let idCounter = 0

function createId(prefix: string) {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}

const INITIAL_TABLE: EditableTableData = {
  columns: [
    { id: 'name', name: 'Name' },
    { id: 'status', name: 'Status' },
    { id: 'notes', name: 'Notes' },
  ],
  rows: [
    { id: 'row-1', cells: { name: 'Project kickoff', status: 'In progress', notes: 'Prepare agenda' } },
    { id: 'row-2', cells: { name: 'Weekly review', status: 'Planned', notes: '' } },
  ],
}

function TablePage() {
  const [table, setTable] = useState<EditableTableData>(() => loadEditableTable(window.localStorage) ?? INITIAL_TABLE)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved')

  const updateTable = (update: SetStateAction<EditableTableData>) => {
    setSaveState('saving')
    setTable(update)
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSaveState(saveEditableTable(window.localStorage, table) ? 'saved' : 'error')
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [table])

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
        onAddColumn={() => updateTable((current) => {
          const id = createId('column')
          return addColumn(current, id, `Column ${current.columns.length + 1}`)
        })}
        onDeleteColumn={(columnId) => updateTable((current) => deleteColumn(current, columnId))}
        onUpdateColumnName={(columnId, name) => updateTable((current) => updateColumnName(current, columnId, name))}
        onAddRow={() => updateTable((current) => addRow(current, createId('row')))}
        onDeleteRow={(rowId) => updateTable((current) => deleteRow(current, rowId))}
        onUpdateCell={(rowId, columnId, value) => updateTable((current) => updateCell(current, rowId, columnId, value))}
      />
    </section>
  )
}

export default TablePage
