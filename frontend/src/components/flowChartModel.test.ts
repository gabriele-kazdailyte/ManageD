import { describe, expect, it } from 'vitest'
import { getTextLayout, parseDiagram, type DiagramShape } from './flowChartModel'

describe('parseDiagram', () => {
  it('accepts saved text sizes and older shapes without them', () => {
    const diagram = parseDiagram(JSON.stringify({
      shapes: [
        { id: 'old', type: 'rectangle', text: 'Old', x: 0, y: 0 },
        {
          id: 'new',
          type: 'oval',
          text: 'New',
          x: 10,
          y: 10,
          fontSize: 24,
          fillColor: '#facc15',
          textColor: '#dc2626',
        },
      ],
      lines: [],
    }))

    expect(diagram.shapes[0].fontSize).toBeUndefined()
    expect(diagram.shapes[1].fontSize).toBe(24)
    expect(diagram.shapes[1].fillColor).toBe('#facc15')
    expect(diagram.shapes[1].textColor).toBe('#dc2626')
  })

  it('rejects saved font sizes outside the supported range', () => {
    expect(() => parseDiagram(JSON.stringify({
      shapes: [{ id: 'shape', type: 'rectangle', text: 'Text', x: 0, y: 0, fontSize: 100 }],
      lines: [],
    }))).toThrow('This flow chart has invalid saved data.')
  })

  it('rejects invalid saved color values', () => {
    expect(() => parseDiagram(JSON.stringify({
      shapes: [{ id: 'shape', type: 'rectangle', text: 'Text', x: 0, y: 0, fillColor: 'red' }],
      lines: [],
    }))).toThrow('This flow chart has invalid saved data.')
  })
})

describe('getTextLayout', () => {
  const shape: DiagramShape = {
    id: 'shape',
    type: 'rectangle',
    text: 'A long label that should wrap to multiple lines',
    x: 0,
    y: 0,
  }

  it('uses the requested size when the text fits', () => {
    const layout = getTextLayout({ ...shape, text: 'OK', fontSize: 32 }, 300, 160)

    expect(layout).toEqual({ lines: ['OK'], fontSize: 32, y: 80 })
  })

  it('wraps and shrinks long text below its requested size to fit', () => {
    const layout = getTextLayout({ ...shape, fontSize: 40 }, 180, 80)

    expect(layout.lines.length).toBeGreaterThan(1)
    expect(layout.fontSize).toBeLessThan(40)
    expect(layout.fontSize).toBeGreaterThanOrEqual(6)
  })

  it('keeps multiline text within the narrowing sides of a triangle', () => {
    const triangle: DiagramShape = {
      ...shape,
      type: 'triangle',
      text: 'awdawdawdawd dasd',
    }
    const width = 150
    const height = 100
    const layout = getTextLayout(triangle, width, height)
    const topLineY = layout.y - (layout.lines.length - 1) * 0.6 * layout.fontSize - layout.fontSize / 2
    const availableTopWidth = width * topLineY / height
    const widestLine = Math.max(...layout.lines.map((line) => line.length * layout.fontSize * 0.58))

    expect(layout.lines.length).toBeGreaterThan(1)
    expect(widestLine).toBeLessThan(availableTopWidth)
  })
})
