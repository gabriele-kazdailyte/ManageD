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

export function shapeSize(shape: DiagramShape) {
  return {
    width: shape.width ?? (shape.type === 'rectangle' ? 180 : 150),
    height: shape.height ?? (shape.type === 'triangle' ? 100 : 80),
  }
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
