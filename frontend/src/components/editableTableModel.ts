export type EditableTableColumn = {
  id: string
  name: string
}

export type EditableTableRow = {
  id: string
  title?: string
  cells: Record<string, string>
}

export type EditableTableData = {
  columns: EditableTableColumn[]
  rows: EditableTableRow[]
  fontSize?: number
}

export function normalizeDefaultColumnNames(table: EditableTableData): EditableTableData {
  const legacyNames = ['Name', 'Status', 'Notes']
  const hasLegacyDefaults =
    table.columns.length > 0 &&
    table.columns.every((column, index) => column.name === legacyNames[index])

  if (!hasLegacyDefaults) return table

  return {
    ...table,
    columns: table.columns.map((column, index) => ({
      ...column,
      name: `Column ${index + 1}`,
    })),
  }
}

export function addColumn(table: EditableTableData, id: string, name: string): EditableTableData {
  return {
    ...table,
    columns: [...table.columns, { id, name }],
    rows: table.rows.map((row) => ({ ...row, cells: { ...row.cells, [id]: '' } })),
  }
}

export function deleteColumn(table: EditableTableData, columnId: string): EditableTableData {
  return {
    ...table,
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
      {
        id,
        title: `Row ${table.rows.length + 1}`,
        cells: Object.fromEntries(table.columns.map((column) => [column.id, ''])),
      },
    ],
  }
}

export function updateRowTitle(table: EditableTableData, rowId: string, title: string): EditableTableData {
  return {
    ...table,
    rows: table.rows.map((row) => row.id === rowId ? { ...row, title } : row),
  }
}

export function deleteRow(table: EditableTableData, rowId: string): EditableTableData {
  return {
    ...table,
    rows: table.rows.filter((row) => row.id !== rowId),
  }
}
