export type EditableTableColumn = {
  id: string
  name: string
}

export type EditableTableRow = {
  id: string
  cells: Record<string, string>
}

export type EditableTableData = {
  columns: EditableTableColumn[]
  rows: EditableTableRow[]
}

export function addColumn(table: EditableTableData, id: string, name: string): EditableTableData {
  return {
    columns: [...table.columns, { id, name }],
    rows: table.rows.map((row) => ({ ...row, cells: { ...row.cells, [id]: '' } })),
  }
}

export function deleteColumn(table: EditableTableData, columnId: string): EditableTableData {
  if (table.columns.length <= 1) return table

  return {
    columns: table.columns.filter((column) => column.id !== columnId),
    rows: table.rows.map((row) => {
      const cells = { ...row.cells }
      delete cells[columnId]
      return { ...row, cells }
    }),
  }
}

export function updateColumnName(table: EditableTableData, columnId: string, name: string): EditableTableData {
  return {
    ...table,
    columns: table.columns.map((column) => column.id === columnId ? { ...column, name } : column),
  }
}

export function updateCell(table: EditableTableData, rowId: string, columnId: string, value: string): EditableTableData {
  return {
    ...table,
    rows: table.rows.map((row) =>
      row.id === rowId ? { ...row, cells: { ...row.cells, [columnId]: value } } : row,
    ),
  }
}

export function addRow(table: EditableTableData, id: string): EditableTableData {
  return {
    ...table,
    rows: [
      ...table.rows,
      { id, cells: Object.fromEntries(table.columns.map((column) => [column.id, ''])) },
    ],
  }
}

export function deleteRow(table: EditableTableData, rowId: string): EditableTableData {
  return {
    ...table,
    rows: table.rows.filter((row) => row.id !== rowId),
  }
}
