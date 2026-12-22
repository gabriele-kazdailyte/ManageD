import type { EditableTableData } from '../editableTableModel'

export const TABLE_EDITOR_PADDING = 16
export const TABLE_EDITOR_BORDER = 2
export const TABLE_ROW_ACTION_WIDTH = 48
export const TABLE_RIGHT_EDGE_GUARD = 15
export const TABLE_DEFAULT_COLUMN_WIDTH = 180
export const TABLE_DEFAULT_ROW_NAME_WIDTH = 80
export const TABLE_MAX_ROW_NAME_WIDTH = 300
export const TABLE_FIXED_EXTRAS_WIDTH = TABLE_DEFAULT_ROW_NAME_WIDTH + TABLE_ROW_ACTION_WIDTH + TABLE_EDITOR_PADDING + TABLE_EDITOR_BORDER

export function measuredTextWidth(text: string, fontSizePx = 12): number {
  if (typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom')) {
    return (text || ' ').length * fontSizePx * 0.62
  }
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      if (context) {
        context.font = `${fontSizePx}px sans-serif`
        return context.measureText(text || ' ').width
      }
    } catch {
      // Fall back to an estimate in environments without canvas support.
    }
  }
  return (text || ' ').length * fontSizePx * 0.62
}

export function rowNameWidth(table: Pick<EditableTableData, 'rows' | 'fontSize'>): number {
  const fontSize = table.fontSize ?? 12
  const longestWidth = table.rows.reduce(
    (longest, row, index) => Math.max(longest, measuredTextWidth(row.title ?? `Row ${index + 1}`, fontSize)),
    0,
  )
  return Math.min(TABLE_MAX_ROW_NAME_WIDTH, Math.max(TABLE_DEFAULT_ROW_NAME_WIDTH, longestWidth + 30))
}

export function columnNameWidth(name: string): number {
  return Math.max(96, measuredTextWidth(name, 12) + 58)
}

export function tableDimensions(table: EditableTableData) {
  const fixedWidth =
    rowNameWidth(table) + TABLE_ROW_ACTION_WIDTH + TABLE_EDITOR_PADDING + TABLE_EDITOR_BORDER + TABLE_RIGHT_EDGE_GUARD
  const width = fixedWidth + table.columns.reduce((total, column) => total + columnNameWidth(column.name), 0)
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
