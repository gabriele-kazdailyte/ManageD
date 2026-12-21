import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  diagramBounds,
  MIN_SHAPE_HEIGHT,
  MIN_SHAPE_WIDTH,
  getTextLayout,
  lineSegment,
  shapeSize,
  type Diagram,
  type DiagramShape,
} from '../flowChartModel'

type FlowChartCanvasProps = {
  assetId: string
  diagram: Diagram
  selected: string | null
  setSelected: (selected: string | null) => void
  connectMode: boolean
  connectFrom: string | null
  setConnectFrom: (shapeId: string | null) => void
  setConnectMode: (connectMode: boolean) => void
  updateDiagram: (update: (current: Diagram) => Diagram) => void
  removeShape: (shapeId: string) => void
  createId: () => string
}

type Corner = 'nw' | 'ne' | 'sw' | 'se'
const FRAME_GAP = 6
const CORNERS: { corner: Corner; label: string; cx: number; cy: number; cursor: string }[] = [
  { corner: 'nw', label: 'top left', cx: 0, cy: 0, cursor: 'nwse-resize' },
  { corner: 'ne', label: 'top right', cx: 1, cy: 0, cursor: 'nesw-resize' },
  { corner: 'sw', label: 'bottom left', cx: 0, cy: 1, cursor: 'nesw-resize' },
  { corner: 'se', label: 'bottom right', cx: 1, cy: 1, cursor: 'nwse-resize' },
]

// How many screen pixels one canvas unit is, so handles and outlines keep the same on-screen size as on the board.
type View = { x: number; y: number; width: number; height: number }

// Where the canvas content sits inside the svg element: the scale, and the margins left by fitting the view's
// proportions into the element's.
function viewLayout(rect: { width: number; height: number }, view: View) {
  const scale = Math.min(rect.width / view.width, rect.height / view.height)
  return { scale, offsetX: (rect.width - view.width * scale) / 2, offsetY: (rect.height - view.height * scale) / 2 }
}

function useCanvasScale(ref: { current: SVGSVGElement | null }, view: View) {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const rect = el.getBoundingClientRect()
      const next = viewLayout(rect, view).scale
      if (next > 0) setScale(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, view])
  return scale
}

export default function FlowChartCanvas({
  assetId,
  diagram,
  selected,
  setSelected,
  connectMode,
  connectFrom,
  setConnectFrom,
  setConnectMode,
  updateDiagram,
  removeShape,
  createId,
}: FlowChartCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const dragRef = useRef<{ id: string; pointerId: number; offsetX: number; offsetY: number } | null>(null)
  const resizeRef = useRef<{ id: string; pointerId: number; corner: Corner; startX: number; startY: number; x: number; y: number; width: number; height: number } | null>(null)
  // The editor opens zoomed to the content; it widens only when a shape ends up outside what is visible.
  const [view, setView] = useState<View>(() => diagramBounds(diagram))
  const scale = useCanvasScale(svgRef, view)
  const selectedShapeId = selected?.startsWith('shape:') ? selected.slice(6) : null
  const selectedLineId = selected?.startsWith('line:') ? selected.slice(5) : null

  const getCanvasPoint = (event: { clientX: number; clientY: number }) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 }
    const { scale: k, offsetX, offsetY } = viewLayout(rect, view)
    return { x: view.x + (event.clientX - rect.left - offsetX) / k, y: view.y + (event.clientY - rect.top - offsetY) / k }
  }

  // Zoom out to the content again if a shape sits outside the visible area (it was dropped or added there).
  const refitIfNeeded = () => {
    if (dragRef.current || resizeRef.current) return
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return
    const { scale: k, offsetX, offsetY } = viewLayout(rect, view)
    const left = view.x - offsetX / k
    const top = view.y - offsetY / k
    const right = left + rect.width / k
    const bottom = top + rect.height / k
    const outside = diagram.shapes.some((shape) => {
      const size = shapeSize(shape)
      return shape.x < left || shape.y < top || shape.x + size.width > right || shape.y + size.height > bottom
    })
    if (outside) setView(diagramBounds(diagram))
  }
  const shapeCount = diagram.shapes.length
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(refitIfNeeded, [shapeCount])

  const activateShape = (shape: DiagramShape) => {
    if (!connectMode) {
      setSelected(`shape:${shape.id}`)
      return
    }
    if (!connectFrom) {
      setConnectFrom(shape.id)
    } else if (connectFrom !== shape.id) {
      updateDiagram((current) => ({
        ...current,
        lines: [...current.lines, { id: createId(), from: connectFrom, to: shape.id, startArrow: false, endArrow: true, style: 'solid' }],
      }))
      setSelected(null)
      setConnectFrom(null)
      setConnectMode(false)
    }
  }

  const startShapePointer = (event: ReactPointerEvent<SVGGElement>, shape: DiagramShape) => {
    event.stopPropagation()
    if (connectMode) return
    setSelected(`shape:${shape.id}`)
    const point = getCanvasPoint(event)
    dragRef.current = { id: shape.id, pointerId: event.pointerId, offsetX: point.x - shape.x, offsetY: point.y - shape.y }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const startShapeResize = (event: ReactPointerEvent<SVGElement>, shape: DiagramShape, corner: Corner) => {
    event.stopPropagation()
    const point = getCanvasPoint(event)
    const size = shapeSize(shape)
    setSelected(`shape:${shape.id}`)
    resizeRef.current = { id: shape.id, pointerId: event.pointerId, corner, startX: point.x, startY: point.y, x: shape.x, y: shape.y, width: size.width, height: size.height }
    svgRef.current?.setPointerCapture?.(event.pointerId)
  }

  const moveShapePointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    const resize = resizeRef.current
    if (resize && resize.pointerId === event.pointerId) {
      const point = getCanvasPoint(event)
      const west = resize.corner.includes('w')
      const north = resize.corner.includes('n')
      const dx = point.x - resize.startX
      const dy = point.y - resize.startY
      const width = Math.max(MIN_SHAPE_WIDTH, Math.min(west ? resize.x + resize.width : CANVAS_WIDTH - resize.x, resize.width + (west ? -dx : dx)))
      const height = Math.max(MIN_SHAPE_HEIGHT, Math.min(north ? resize.y + resize.height : CANVAS_HEIGHT - resize.y, resize.height + (north ? -dy : dy)))
      const x = west ? resize.x + resize.width - width : resize.x
      const y = north ? resize.y + resize.height - height : resize.y
      updateDiagram((current) => ({
        ...current,
        shapes: current.shapes.map((shape) => shape.id !== resize.id ? shape : { ...shape, x, y, width, height }),
      }))
      return
    }
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const point = getCanvasPoint(event)
    updateDiagram((current) => ({
      ...current,
      shapes: current.shapes.map((shape) => shape.id === drag.id ? {
        ...shape,
        x: Math.max(0, Math.min(CANVAS_WIDTH - shapeSize(shape).width, point.x - drag.offsetX)),
        y: Math.max(0, Math.min(CANVAS_HEIGHT - shapeSize(shape).height, point.y - drag.offsetY)),
      } : shape),
    }))
  }

  const handleShapeKeyDown = (event: ReactKeyboardEvent<SVGGElement>, shape: DiagramShape) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      activateShape(shape)
      return
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      event.stopPropagation()
      removeShape(shape.id)
      return
    }
    const movements: Record<string, { x: number; y: number }> = {
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    }
    const movement = movements[event.key]
    if (!movement) return
    event.preventDefault()
    event.stopPropagation()
    const step = event.shiftKey ? 1 : 10
    const size = shapeSize(shape)
    setSelected(`shape:${shape.id}`)
    updateDiagram((current) => ({
      ...current,
      shapes: current.shapes.map((currentShape) => currentShape.id === shape.id ? {
        ...currentShape,
        x: Math.max(0, Math.min(CANVAS_WIDTH - size.width, currentShape.x + movement.x * step)),
        y: Math.max(0, Math.min(CANVAS_HEIGHT - size.height, currentShape.y + movement.y * step)),
      } : currentShape),
    }))
  }

  return (
    <svg
      ref={svgRef}
      className={connectMode ? 'flow-editor__canvas flow-editor__canvas--connecting' : 'flow-editor__canvas'}
      viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
      role="group"
      aria-label="Flow chart canvas"
      onPointerMove={moveShapePointer}
      onPointerUp={() => { dragRef.current = null; resizeRef.current = null; refitIfNeeded() }}
      onPointerCancel={() => { dragRef.current = null; resizeRef.current = null; refitIfNeeded() }}
      onClick={() => { if (!connectMode) setSelected(null) }}
    >
      <defs>
        {/* The marker is anchored at its notch (refX 6), so the line ends inside the head and the tip lands 13 units further on. */}
        <marker id={`flow-arrow-${assetId}`} markerUnits="userSpaceOnUse" markerWidth="20" markerHeight="20" refX="6" refY="10" orient="auto-start-reverse" style={{ color: 'var(--text)' }}>
          <path d="M 1 2 L 19 10 L 1 18 L 6 10 z" fill="currentColor" />
        </marker>
        <marker id={`flow-arrow-selected-${assetId}`} markerUnits="userSpaceOnUse" markerWidth="20" markerHeight="20" refX="6" refY="10" orient="auto-start-reverse" style={{ color: 'var(--accent)' }}>
          <path d="M 1 2 L 19 10 L 1 18 L 6 10 z" fill="currentColor" />
        </marker>
      </defs>
      {diagram.lines.map((line) => {
        const from = diagram.shapes.find((shape) => shape.id === line.from)
        const to = diagram.shapes.find((shape) => shape.id === line.to)
        if (!from || !to) return null
        const { x1, y1, x2, y2 } = lineSegment(line, from, to, 13)
        return (
          <line
            key={line.id}
            x1={x1} y1={y1} x2={x2} y2={y2}
            className={selectedLineId === line.id ? 'flow-editor__line flow-editor__line--selected' : 'flow-editor__line'}
            strokeDasharray={line.style === 'dashed' ? '12 8' : line.style === 'dotted' ? '2 8' : undefined}
            strokeLinecap={line.style === 'dotted' ? 'round' : undefined}
            markerStart={line.startArrow ? `url(#flow-arrow${selectedLineId === line.id ? '-selected' : ''}-${assetId})` : undefined}
            markerEnd={line.endArrow ? `url(#flow-arrow${selectedLineId === line.id ? '-selected' : ''}-${assetId})` : undefined}
            role="button"
            aria-label="Connector line"
            onClick={(event) => { event.stopPropagation(); setSelected(`line:${line.id}`) }}
          />
        )
      })}
      {diagram.shapes.map((shape) => {
        const size = shapeSize(shape)
        const textLayout = getTextLayout(shape, size.width, size.height)
        const isSelected = selectedShapeId === shape.id
        return (
          <g
            key={shape.id}
            role="button"
            tabIndex={0}
            aria-label={`${shape.type} shape`}
            aria-pressed={isSelected}
            className={isSelected || connectFrom === shape.id ? 'flow-editor__shape flow-editor__shape--selected' : 'flow-editor__shape'}
            transform={`translate(${shape.x} ${shape.y})`}
            onPointerDown={(event) => startShapePointer(event, shape)}
            onClick={(event: ReactMouseEvent<SVGGElement>) => { event.stopPropagation(); activateShape(shape) }}
            onKeyDown={(event) => handleShapeKeyDown(event, shape)}
          >
            {shape.type === 'oval' ? (
              <ellipse cx={size.width / 2} cy={size.height / 2} rx={size.width / 2} ry={size.height / 2} style={{ fill: shape.fillColor ?? 'var(--bg)' }} />
            ) : shape.type === 'rhombus' ? (
              <polygon points={`${size.width / 2},0 ${size.width},${size.height / 2} ${size.width / 2},${size.height} 0,${size.height / 2}`} style={{ fill: shape.fillColor ?? 'var(--bg)' }} />
            ) : shape.type === 'triangle' ? (
              <polygon points={`${size.width / 2},0 ${size.width},${size.height} 0,${size.height}`} style={{ fill: shape.fillColor ?? 'var(--bg)' }} />
            ) : (
              <rect width={size.width} height={size.height} rx={10} style={{ fill: shape.fillColor ?? 'var(--bg)' }} />
            )}
            <text x={size.width / 2} y={textLayout.y} textAnchor="middle" dominantBaseline="middle" fontSize={textLayout.fontSize} style={{ fill: shape.textColor ?? 'var(--text-h)' }}>
              {textLayout.lines.map((line, index) => (
                <tspan key={`${index}-${line}`} x={size.width / 2} dy={index === 0 ? `${-(textLayout.lines.length - 1) * 0.6}em` : '1.2em'}>{line}</tspan>
              ))}
            </text>
            {isSelected && !connectMode ? (
              <>
                <rect
                  className="flow-editor__frame"
                  x={-FRAME_GAP / scale} y={-FRAME_GAP / scale}
                  width={size.width + (2 * FRAME_GAP) / scale} height={size.height + (2 * FRAME_GAP) / scale}
                  rx={12 / scale} style={{ strokeWidth: 1.5 / scale, strokeDasharray: `${6 / scale} ${4 / scale}` }}
                />
                {CORNERS.map(({ corner, label, cx, cy, cursor }) => (
                  <circle
                    key={corner}
                    className="flow-editor__resize-handle"
                    cx={cx * size.width} cy={cy * size.height} r={7 / scale}
                    style={{ cursor, strokeWidth: 2 / scale }}
                    {...(corner === 'se' ? { role: 'button', tabIndex: 0, 'aria-label': `Resize ${shape.type} shape` } : { role: 'button', tabIndex: -1, 'aria-label': `Resize ${shape.type} shape from ${label}` })}
                    onPointerDown={(event) => startShapeResize(event, shape, corner)}
                  />
                ))}
              </>
            ) : null}
          </g>
        )
      })}
      {diagram.shapes.length === 0 ? <text className="flow-editor__empty" x="600" y="360">Choose a shape tool to begin</text> : null}
    </svg>
  )
}
