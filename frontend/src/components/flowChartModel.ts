export type ShapeType = 'rectangle' | 'oval' | 'rhombus' | 'triangle'
export type DiagramShape = {
  id: string
  type: ShapeType
  text: string
  x: number
  y: number
  width?: number
  height?: number
  fontSize?: number
  fillColor?: string
  textColor?: string
}
export type DiagramLine = {
  id: string
  from: string
  to: string
  startArrow: boolean
  endArrow: boolean
  style: 'solid' | 'dashed' | 'dotted'
}
export type Diagram = { shapes: DiagramShape[]; lines: DiagramLine[] }

export const EMPTY_DIAGRAM: Diagram = { shapes: [], lines: [] }
export const CANVAS_WIDTH = 1200
export const CANVAS_HEIGHT = 720
export const MIN_SHAPE_WIDTH = 80
export const MIN_SHAPE_HEIGHT = 50
export const MIN_TEXT_SIZE = 8
export const MAX_TEXT_SIZE = 48
export const DEFAULT_TEXT_SIZE = 16
const HEX_COLOR_PATTERN = /^#[\da-f]{6}$/i

export function parseDiagram(content: string): Diagram {
  if (!content) {
    return EMPTY_DIAGRAM
  }
  const parsed: unknown = JSON.parse(content)
  if (!parsed || typeof parsed !== 'object' || !('shapes' in parsed) || !('lines' in parsed)) {
    throw new Error('This flow chart has invalid saved data.')
  }
  const candidate = parsed as { shapes: unknown; lines: unknown }
  if (
    !Array.isArray(candidate.shapes) ||
    !Array.isArray(candidate.lines) ||
    !candidate.shapes.every((shape: unknown) =>
      !!shape &&
      typeof shape === 'object' &&
      'id' in shape &&
      typeof shape.id === 'string' &&
      'type' in shape &&
      ['rectangle', 'oval', 'rhombus', 'triangle'].includes(String(shape.type)) &&
      'text' in shape &&
      typeof shape.text === 'string' &&
      'x' in shape &&
      typeof shape.x === 'number' &&
      'y' in shape &&
      typeof shape.y === 'number' &&
      (!('width' in shape) || (typeof shape.width === 'number' && Number.isFinite(shape.width))) &&
      (!('height' in shape) || (typeof shape.height === 'number' && Number.isFinite(shape.height))) &&
      (!('fontSize' in shape) ||
        (typeof shape.fontSize === 'number' &&
          Number.isFinite(shape.fontSize) &&
          shape.fontSize >= MIN_TEXT_SIZE &&
          shape.fontSize <= MAX_TEXT_SIZE)) &&
      (!('fillColor' in shape) || (typeof shape.fillColor === 'string' && HEX_COLOR_PATTERN.test(shape.fillColor))) &&
      (!('textColor' in shape) || (typeof shape.textColor === 'string' && HEX_COLOR_PATTERN.test(shape.textColor)))) ||
    !candidate.lines.every((line: unknown) =>
      !!line &&
      typeof line === 'object' &&
      'id' in line &&
      typeof line.id === 'string' &&
      'from' in line &&
      typeof line.from === 'string' &&
      'to' in line &&
      typeof line.to === 'string' &&
      'startArrow' in line &&
      typeof line.startArrow === 'boolean' &&
      'endArrow' in line &&
      typeof line.endArrow === 'boolean' &&
      'style' in line &&
      ['solid', 'dashed', 'dotted'].includes(String(line.style)))
  ) {
    throw new Error('This flow chart has invalid saved data.')
  }
  return candidate as Diagram
}

// The part of the canvas a diagram occupies, with some air around it, for cards that show it "fit to content".
// It never gets smaller than MIN_FIT_WIDTH x MIN_FIT_HEIGHT (a lone small shape is not blown up) and stays inside the canvas.
const FIT_PADDING = 48
const MIN_FIT_WIDTH = 480
const MIN_FIT_HEIGHT = 288
export function diagramBounds(diagram: Diagram) {
  if (diagram.shapes.length === 0) return { x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT }
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const shape of diagram.shapes) {
    const size = shapeSize(shape)
    left = Math.min(left, shape.x)
    top = Math.min(top, shape.y)
    right = Math.max(right, shape.x + size.width)
    bottom = Math.max(bottom, shape.y + size.height)
  }
  // Keep the canvas's 5:3 shape, so the card fills evenly whichever way the content is stretched.
  const ratio = CANVAS_WIDTH / CANVAS_HEIGHT
  let width = Math.max(MIN_FIT_WIDTH, right - left + 2 * FIT_PADDING)
  let height = Math.max(MIN_FIT_HEIGHT, bottom - top + 2 * FIT_PADDING)
  if (width / height < ratio) width = height * ratio
  else height = width / ratio
  width = Math.min(width, CANVAS_WIDTH)
  height = Math.min(height, CANVAS_HEIGHT)
  const x = Math.min(Math.max(0, (left + right) / 2 - width / 2), CANVAS_WIDTH - width)
  const y = Math.min(Math.max(0, (top + bottom) / 2 - height / 2), CANVAS_HEIGHT - height)
  return { x, y, width, height }
}

export function shapeSize(shape: DiagramShape) {
  return {
    width: Math.max(MIN_SHAPE_WIDTH, shape.width ?? (shape.type === 'rectangle' ? 180 : 150)),
    height: Math.max(MIN_SHAPE_HEIGHT, shape.height ?? (shape.type === 'triangle' ? 100 : 80)),
  }
}

// Where a line from the shape's centre toward `target` leaves the shape's outline, so lines (and their
// arrowheads) end at the edge instead of disappearing under the shape.
export function edgePoint(shape: DiagramShape, target: { x: number; y: number }, gap = 3) {
  const { width: w, height: h } = shapeSize(shape)
  const cx = shape.x + w / 2
  const cy = shape.y + h / 2
  const dx = target.x - cx
  const dy = target.y - cy
  const length = Math.hypot(dx, dy)
  if (length === 0) return { x: cx, y: cy }
  let t: number
  if (shape.type === 'oval') {
    t = 1 / Math.hypot(dx / (w / 2), dy / (h / 2))
  } else if (shape.type === 'rectangle') {
    t = Math.min(dx === 0 ? Infinity : w / 2 / Math.abs(dx), dy === 0 ? Infinity : h / 2 / Math.abs(dy))
  } else {
    const polygon = shape.type === 'rhombus'
      ? [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]
      : [[w / 2, 0], [w, h], [0, h]]
    t = Infinity
    polygon.forEach(([ax, ay], index) => {
      const [bx, by] = polygon[(index + 1) % polygon.length]
      const ex = bx - ax
      const ey = by - ay
      const denominator = dx * ey - dy * ex
      if (denominator === 0) return
      const px = ax + shape.x - cx
      const py = ay + shape.y - cy
      const along = (px * ey - py * ex) / denominator
      const edge = (px * dy - py * dx) / denominator
      if (along > 0 && edge >= 0 && edge <= 1) t = Math.min(t, along)
    })
    if (!Number.isFinite(t)) t = 0
  }
  const distance = t * length + gap
  return { x: cx + (dx / length) * distance, y: cy + (dy / length) * distance }
}

export function lineEnds(from: DiagramShape, to: DiagramShape) {
  return { start: edgePoint(from, shapeCenter(to)), end: edgePoint(to, shapeCenter(from)) }
}

// The line's two end points. An end with an arrowhead stops `inset` short of the tip, at the head's base, so the
// stroke does not poke out past the point of the arrow.
export function lineSegment(line: Pick<DiagramLine, 'startArrow' | 'endArrow'>, from: DiagramShape, to: DiagramShape, inset: number) {
  const { start, end } = lineEnds(from, to)
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  if (length === 0) return { x1: start.x, y1: start.y, x2: end.x, y2: end.y }
  const ux = (end.x - start.x) / length
  const uy = (end.y - start.y) / length
  const startCut = line.startArrow ? Math.min(inset, length / 2) : 0
  const endCut = line.endArrow ? Math.min(inset, length / 2) : 0
  return { x1: start.x + ux * startCut, y1: start.y + uy * startCut, x2: end.x - ux * endCut, y2: end.y - uy * endCut }
}

export function shapeCenter(shape: DiagramShape) {
  const size = shapeSize(shape)
  return { x: shape.x + size.width / 2, y: shape.y + size.height / 2 }
}

export function getTextLayout(shape: DiagramShape, width: number, height: number) {
  const widthRatio = shape.type === 'rectangle' ? 0.82 : shape.type === 'oval' ? 0.66 : shape.type === 'triangle' ? 0.48 : 0.58
  const textWidth = Math.max(24, width * widthRatio)
  const triangle = shape.type === 'triangle'
  const textHeight = Math.max(20, height * (triangle ? 0.5 : 0.62))
  const textY = triangle ? height * 0.65 : height / 2
  const preferredFontSize = shape.fontSize ?? DEFAULT_TEXT_SIZE
  const wrapAt = Math.max(1, Math.floor(textWidth / (preferredFontSize * 0.58)))
  const lines: string[] = []
  for (const paragraph of shape.text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of words) {
      let remaining = word
      while (remaining.length > wrapAt) {
        const part = remaining.slice(0, wrapAt)
        if (line) {
          lines.push(line)
          line = ''
        }
        lines.push(part)
        remaining = remaining.slice(wrapAt)
      }
      const nextLine = line ? `${line} ${remaining}` : remaining
      if (line && nextLine.length > wrapAt) {
        lines.push(line)
        line = remaining
      } else {
        line = nextLine
      }
    }
    if (line) {
      lines.push(line)
    }
  }
  const fontSize = Math.min(
    preferredFontSize,
    textWidth / Math.max(1, ...lines.map((line) => line.length * 0.58)),
    textHeight / Math.max(1, lines.length * 1.2),
  )
  return { lines, fontSize: Math.max(6, fontSize), y: textY }
}
