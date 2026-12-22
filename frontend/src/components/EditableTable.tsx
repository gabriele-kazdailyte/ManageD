import type { EditableTableData } from './editableTableModel'
import EditableTableGrid from './table/EditableTableGrid'
import EditableTableToolbar from './table/EditableTableToolbar'
import { useTableResize } from './table/useTableResize'
import './EditableTable.css'

type EditableTableProps = {
  table: EditableTableData
  getZoom?: () => number
  formatting: { onFontSizeChange?: (fontSize: number) => void }
  structure: {
    onAddColumn: () => void
    onDeleteColumn: (columnId: string) => void
    onAddRow: () => void
    onDeleteRow: (rowId: string) => void
  }
  columns: {
    onUpdateColumnName: (columnId: string, name: string) => void
    onUpdateCell: (rowId: string, columnId: string, value: string) => void
  }
  rows: { onUpdateRowTitle: (rowId: string, title: string) => void }
}

function EditableTable(props: EditableTableProps) {
  const fontSize = props.table.fontSize ?? 12
  const {
    columnWidths,
    rowNameWidthOverride,
    rowHeights,
    beginColumnResize,
    beginRowNameResize,
    beginRowResize,
  } = useTableResize(props.getZoom)

  return (
    <div className="editable-table">
      <EditableTableToolbar
        fontSize={fontSize}
        onAddColumn={props.structure.onAddColumn}
        onAddRow={props.structure.onAddRow}
        onFontSizeChange={props.formatting.onFontSizeChange}
      />
      <EditableTableGrid
        table={props.table}
        fontSize={fontSize}
        columnWidths={columnWidths}
        rowNameWidthOverride={rowNameWidthOverride}
        rowHeights={rowHeights}
        columnActions={{
          onDeleteColumn: props.structure.onDeleteColumn,
          onUpdateColumnName: props.columns.onUpdateColumnName,
          onUpdateCell: props.columns.onUpdateCell,
        }}
        rowActions={props.rows}
        onDeleteRow={props.structure.onDeleteRow}
        onBeginColumnResize={beginColumnResize}
        onBeginRowNameResize={beginRowNameResize}
        onBeginRowResize={beginRowResize}
      />
    </div>
  )
}

export default EditableTable
