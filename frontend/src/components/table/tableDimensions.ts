import type { EditableTableData } from '../editableTableModel'

export const TABLE_EDITOR_PADDING = 16
export const TABLE_EDITOR_BORDER = 2
export const TABLE_ROW_ACTION_WIDTH = 48
export const TABLE_RIGHT_EDGE_GUARD = 15
export const TABLE_DEFAULT_COLUMN_WIDTH = 180
export const TABLE_DEFAULT_ROW_NAME_WIDTH = 80
export const TABLE_MAX_ROW_NAME_WIDTH = 300
export const TABLE_FIXED_EXTRAS_WIDTH = TABLE_DEFAULT_ROW_NAME_WIDTH + TABLE_ROW_ACTION_WIDTH + TABLE_EDITOR_PADDING + TABLE_EDITOR_BORDER

export function rowNameWidth(table: Pick<EditableTableData, 'rows' | 'fontSize'>): number {
  const fontSize = table.fontSize ?? 12
  const longestTitleLength = table.rows.reduce(
    (longest, row, index) => Math.max(longest, (row.title ?? `Row ${index + 1}`).length),
    0,
  )
  return Math.min(TABLE_MAX_ROW_NAME_WIDTH, Math.max(TABLE_DEFAULT_ROW_NAME_WIDTH, longestTitleLength * fontSize * 0.64 + 18))
}

export function tableDimensions(table: EditableTableData) {
  const fixedWidth =
    rowNameWidth(table) + TABLE_ROW_ACTION_WIDTH + TABLE_EDITOR_PADDING + TABLE_EDITOR_BORDER + TABLE_RIGHT_EDGE_GUARD
  const width = fixedWidth + table.columns.length * TABLE_DEFAULT_COLUMN_WIDTH
  const fontScale = (table.fontSize ?? 12) / 12
  return {
    width: Math.min(1200, Math.max(360, width)),
    height: Math.min(1200, Math.max(210, 82 + table.rows.length * (38 * fontScale))),
  }
}

export function tableDimensionsFromContent(content: string) {
  try {
    const table = JSON.parse(content) as EditableTableData
    if (Array.isArray(table.columns) && Array.isArray(table.rows)) return tableDimensions(table)
  } catch {
    // Use fallback dimensions for malformed or legacy content.
  }
  return { width: 360, height: 210 }
}
