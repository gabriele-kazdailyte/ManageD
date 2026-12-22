import { useState } from 'react'
import EditableTable from '../components/EditableTable'
import type { EditableTableData } from '../components/editableTableModel'
import { createEditableTableRepository } from '../components/editableTableStorage'
import { useEditableTablePersistence } from '../components/table/useEditableTablePersistence'
import { useTableEditorActions } from '../components/table/useTableEditorActions'
import { useUser } from '../context/UserContext'
import './TablePage.css'

const INITIAL_TABLE: EditableTableData = {
  columns: [],
  rows: [],
}

function TablePage() {
  const { identity } = useUser()
  const [repository] = useState(() => createEditableTableRepository(window.localStorage, identity.userId))
  const { table, saveState, updateTable } = useEditableTablePersistence(
    INITIAL_TABLE,
    repository,
  )
  const actions = useTableEditorActions(updateTable)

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
        formatting={actions.formatting}
        structure={actions.structure}
        columns={actions.columns}
        rows={actions.rows}
      />
    </section>
  )
}

export default TablePage
