import { describe, expect, it } from 'vitest'
import { diagramBounds, edgePoint, lineSegment, shapeSize, getTextLayout, parseDiagram, type DiagramShape, type ShapeType } from './flowChartModel'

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

describe('edgePoint', () => {
  const box = (type: ShapeType): DiagramShape => ({ id: 's', type, text: '', x: 100, y: 100, width: 200, height: 100 })
  it.each(['rectangle', 'oval', 'rhombus'] as const)('leaves a %s on its right edge when aiming right', (type) => {
    const point = edgePoint(box(type), { x: 1000, y: 150 }, 0)
    expect(point.x).toBeCloseTo(300)
    expect(point.y).toBeCloseTo(150)
  })
  it('leaves a rectangle through the bottom edge when aiming down', () => {
    const point = edgePoint(box('rectangle'), { x: 200, y: 900 }, 0)
    expect(point.y).toBeCloseTo(200)
  })
  it('leaves a triangle at its apex when aiming straight up', () => {
    const point = edgePoint(box('triangle'), { x: 200, y: -500 }, 0)
    expect(point.x).toBeCloseTo(200)
    expect(point.y).toBeCloseTo(100)
  })
  it('adds a small gap beyond the edge', () => {
    expect(edgePoint(box('rectangle'), { x: 1000, y: 150 }, 4).x).toBeCloseTo(304)
  })
})

describe('shapeSize', () => {
  it('raises a saved size below the minimum shape size', () => {
    expect(shapeSize({ id: 's', type: 'rectangle', text: '', x: 0, y: 0, width: 10, height: 5 })).toEqual({ width: 80, height: 50 })
  })
  it('keeps the defaults for shapes without a size', () => {
    expect(shapeSize({ id: 's', type: 'oval', text: '', x: 0, y: 0 })).toEqual({ width: 150, height: 80 })
  })
})

describe('lineSegment', () => {
  const a: DiagramShape = { id: 'a', type: 'rectangle', text: '', x: 0, y: 0, width: 100, height: 100 }
  const b: DiagramShape = { id: 'b', type: 'rectangle', text: '', x: 300, y: 0, width: 100, height: 100 }
  it('stops an arrowed end at the head base and leaves a plain end on the edge', () => {
    const seg = lineSegment({ startArrow: false, endArrow: true }, a, b, 13)
    expect(seg.x1).toBeCloseTo(103)
    expect(seg.x2).toBeCloseTo(297 - 13)
  })
  it('never cuts more than half of a very short line', () => {
    const near: DiagramShape = { ...b, x: 110 }
    const seg = lineSegment({ startArrow: true, endArrow: true }, a, near, 50)
    expect(seg.x1).toBeLessThanOrEqual(seg.x2)
  })
})

describe('diagramBounds', () => {
  const shape = (x: number, y: number, width: number, height: number): DiagramShape => ({ id: `${x}-${y}`, type: 'rectangle', text: '', x, y, width, height })
  it('covers the whole canvas when there is nothing to fit', () => {
    expect(diagramBounds({ shapes: [], lines: [] })).toEqual({ x: 0, y: 0, width: 1200, height: 720 })
  })
  it('wraps the shapes with air around them, in the canvas proportions', () => {
    const b = diagramBounds({ shapes: [shape(300, 200, 200, 100), shape(700, 400, 200, 100)], lines: [] })
    expect(b.width / b.height).toBeCloseTo(1200 / 720)
    expect(b.x).toBeLessThanOrEqual(300 - 48)
    expect(b.x + b.width).toBeGreaterThanOrEqual(900 + 48)
    expect(b.y).toBeLessThanOrEqual(200)
    expect(b.y + b.height).toBeGreaterThanOrEqual(500)
  })
  it('does not blow up a single small shape', () => {
    expect(diagramBounds({ shapes: [shape(500, 300, 100, 60)], lines: [] }).width).toBeGreaterThanOrEqual(480)
  })
  it('stays inside the canvas for content at its edges', () => {
    const b = diagramBounds({ shapes: [shape(0, 0, 100, 60), shape(1100, 660, 100, 60)], lines: [] })
    expect(b).toEqual({ x: 0, y: 0, width: 1200, height: 720 })
  })
})
