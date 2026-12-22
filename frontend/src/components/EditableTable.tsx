import type { EditableTableData } from './editableTableModel'
import EditableTableGrid from './table/EditableTableGrid'
import EditableTableToolbar from './table/EditableTableToolbar'
import { useTableResize } from './table/useTableResize'
import './EditableTable.css'

type EditableTableProps = {
  table: EditableTableData
  onFontSizeChange?: (fontSize: number) => void
  onAddColumn: () => void
  onDeleteColumn: (columnId: string) => void
  onUpdateColumnName: (columnId: string, name: string) => void
  onAddRow: () => void
  onDeleteRow: (rowId: string) => void
  onUpdateRowTitle: (rowId: string, title: string) => void
  onUpdateCell: (rowId: string, columnId: string, value: string) => void
}

function EditableTable(props: EditableTableProps) {
  const fontSize = props.table.fontSize ?? 12
  const { columnWidths, rowHeights, beginColumnResize, beginRowResize } = useTableResize()

  return (
    <div className="editable-table">
      <EditableTableToolbar
        fontSize={fontSize}
        onAddColumn={props.onAddColumn}
        onAddRow={props.onAddRow}
        onFontSizeChange={props.onFontSizeChange}
      />
      <EditableTableGrid
        table={props.table}
        fontSize={fontSize}
        columnWidths={columnWidths}
        rowHeights={rowHeights}
        columnActions={{
          onDeleteColumn: props.onDeleteColumn,
          onUpdateColumnName: props.onUpdateColumnName,
          onUpdateCell: props.onUpdateCell,
        }}
        rowActions={{
          onDeleteRow: props.onDeleteRow,
          onUpdateRowTitle: props.onUpdateRowTitle,
        }}
        onBeginColumnResize={beginColumnResize}
        onBeginRowResize={beginRowResize}
      />
      {props.table.rows.length === 0 ? (
        <div className="editable-table__empty">
          No rows yet. <button type="button" onClick={props.onAddRow}>Add a row</button>
        </div>
      ) : null}
    </div>
  )
}

export default EditableTable
