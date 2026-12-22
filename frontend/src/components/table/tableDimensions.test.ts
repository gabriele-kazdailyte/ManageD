import { describe, expect, it } from 'vitest'
import {
  columnNameWidth,
  measuredTextWidth,
  rowNameWidth,
  tableDimensions,
  tableDimensionsFromContent,
} from './tableDimensions'

describe('tableDimensions', () => {
  it('sizes row names and columns from text', () => {
    expect(measuredTextWidth('A')).toBeGreaterThan(0)
    expect(rowNameWidth({ rows: [{ id: 'r1', title: 'A much longer row name', cells: {} }], fontSize: 12 })).toBeGreaterThan(80)
    expect(columnNameWidth('A much longer column name')).toBeGreaterThan(80)
  })

  it('calculates table dimensions', () => {
    const dimensions = tableDimensions({
      columns: [{ id: 'c1', name: 'Column 1' }],
      rows: [{ id: 'r1', title: 'Row 1', cells: { c1: '' } }],
      fontSize: 12,
    })
    expect(dimensions.width).toBeGreaterThanOrEqual(360)
    expect(dimensions.height).toBeGreaterThanOrEqual(210)
  })

  it('returns fallback dimensions for malformed content', () => {
    expect(tableDimensionsFromContent('{')).toEqual({ width: 360, height: 210 })
    expect(tableDimensionsFromContent(JSON.stringify({ columns: null, rows: [] }))).toEqual({ width: 360, height: 210 })
  })
})
