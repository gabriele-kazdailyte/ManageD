import { useRef, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MIN_SHAPE_HEIGHT,
  MIN_SHAPE_WIDTH,
  getTextLayout,
  shapeCenter,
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
  const resizeRef = useRef<{ id: string; pointerId: number; startX: number; startY: number; width: number; height: number } | null>(null)
  const selectedShapeId = selected?.startsWith('shape:') ? selected.slice(6) : null
  const selectedLineId = selected?.startsWith('line:') ? selected.slice(5) : null

  const getCanvasPoint = (event: { clientX: number; clientY: number }) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    }
  }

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

  const startShapeResize = (event: ReactPointerEvent<SVGCircleElement>, shape: DiagramShape) => {
    event.stopPropagation()
    const point = getCanvasPoint(event)
    const size = shapeSize(shape)
    setSelected(`shape:${shape.id}`)
    resizeRef.current = { id: shape.id, pointerId: event.pointerId, startX: point.x, startY: point.y, width: size.width, height: size.height }
    svgRef.current?.setPointerCapture?.(event.pointerId)
  }

  const moveShapePointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    const resize = resizeRef.current
    if (resize && resize.pointerId === event.pointerId) {
      const point = getCanvasPoint(event)
      updateDiagram((current) => ({
        ...current,
        shapes: current.shapes.map((shape) => shape.id !== resize.id ? shape : {
          ...shape,
          width: Math.max(MIN_SHAPE_WIDTH, Math.min(CANVAS_WIDTH - shape.x, resize.width + point.x - resize.startX)),
          height: Math.max(MIN_SHAPE_HEIGHT, Math.min(CANVAS_HEIGHT - shape.y, resize.height + point.y - resize.startY)),
        }),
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
      viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
      role="group"
      aria-label="Flow chart canvas"
      onPointerMove={moveShapePointer}
      onPointerUp={() => { dragRef.current = null; resizeRef.current = null }}
      onPointerCancel={() => { dragRef.current = null; resizeRef.current = null }}
      onClick={() => { if (!connectMode) setSelected(null) }}
    >
      <defs>
        <marker id={`flow-arrow-${assetId}`} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
        </marker>
      </defs>
      {diagram.lines.map((line) => {
        const from = diagram.shapes.find((shape) => shape.id === line.from)
        const to = diagram.shapes.find((shape) => shape.id === line.to)
        if (!from || !to) return null
        const start = shapeCenter(from)
        const end = shapeCenter(to)
        return (
          <line
            key={line.id}
            x1={start.x} y1={start.y} x2={end.x} y2={end.y}
            className={selectedLineId === line.id ? 'flow-editor__line flow-editor__line--selected' : 'flow-editor__line'}
            strokeDasharray={line.style === 'dashed' ? '12 8' : line.style === 'dotted' ? '2 8' : undefined}
            strokeLinecap={line.style === 'dotted' ? 'round' : undefined}
            markerStart={line.startArrow ? `url(#flow-arrow-${assetId})` : undefined}
            markerEnd={line.endArrow ? `url(#flow-arrow-${assetId})` : undefined}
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
              <rect width={size.width} height={size.height} style={{ fill: shape.fillColor ?? 'var(--bg)' }} />
            )}
            <text x={size.width / 2} y={textLayout.y} textAnchor="middle" dominantBaseline="middle" fontSize={textLayout.fontSize} style={{ fill: shape.textColor ?? 'var(--text-h)' }}>
              {textLayout.lines.map((line, index) => (
                <tspan key={`${index}-${line}`} x={size.width / 2} dy={index === 0 ? `${-(textLayout.lines.length - 1) * 0.6}em` : '1.2em'}>{line}</tspan>
              ))}
            </text>
            {isSelected && !connectMode ? (
              <circle className="flow-editor__resize-handle" cx={size.width} cy={size.height} r="7" role="button" tabIndex={0} aria-label={`Resize ${shape.type} shape`} onPointerDown={(event) => startShapeResize(event, shape)} />
            ) : null}
          </g>
        )
      })}
      {diagram.shapes.length === 0 ? <text className="flow-editor__empty" x="600" y="360">Choose a shape tool to begin</text> : null}
    </svg>
  )
}
