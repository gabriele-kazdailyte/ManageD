import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import './FlowChartAsset.css'

type ShapeType = 'rectangle' | 'oval' | 'rhombus' | 'triangle'
type DiagramShape = { id: string; type: ShapeType; text: string; x: number; y: number; width?: number; height?: number }
type DiagramLine = {
  id: string
  from: string
  to: string
  startArrow: boolean
  endArrow: boolean
  style: 'solid' | 'dashed' | 'dotted'
}
type Diagram = { shapes: DiagramShape[]; lines: DiagramLine[] }
type DiagramDraft = { assetId: string; sourceContent: string; diagram: Diagram; error: string | null; dirty: boolean }
type FlowChartAssetProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
  openOnMount?: boolean
  onEditorOpened?: (assetId: string) => void
}

const EMPTY_DIAGRAM: Diagram = { shapes: [], lines: [] }
const CANVAS_WIDTH = 1200
const CANVAS_HEIGHT = 720
const MIN_SHAPE_WIDTH = 80
const MIN_SHAPE_HEIGHT = 50
const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
const noop = () => {}

function parseDiagram(content: string): Diagram {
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
      typeof shape.y === 'number') ||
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

function createDraft(assetId: string, content: string): DiagramDraft {
  try {
    return { assetId, sourceContent: content, diagram: parseDiagram(content), error: null, dirty: false }
  } catch {
    return { assetId, sourceContent: content, diagram: EMPTY_DIAGRAM, error: 'Could not read the saved flow chart data.', dirty: false }
  }
}

function FlowChartAsset({
  asset,
  isDeleting,
  onDelete,
  onUpdate,
  openOnMount = false,
  onEditorOpened = noop,
}: FlowChartAssetProps) {
  const [editorState, setEditorState] = useState({ assetId: asset.id, isOpen: openOnMount })
  if (editorState.assetId !== asset.id || (openOnMount && !editorState.isOpen)) {
    setEditorState({ assetId: asset.id, isOpen: openOnMount })
  }
  const isOpen = editorState.isOpen
  const [draft, setDraft] = useState(() => createDraft(asset.id, asset.noteContent))
  const currentDraft =
    draft.assetId === asset.id && draft.sourceContent === asset.noteContent
      ? draft
      : createDraft(asset.id, asset.noteContent)
  const { diagram, error: contentError } = currentDraft
  const [selected, setSelected] = useState<string | null>(null)
  const [connectMode, setConnectMode] = useState(false)
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const dragRef = useRef<{ id: string; pointerId: number; offsetX: number; offsetY: number } | null>(null)
  const resizeRef = useRef<{
    id: string
    pointerId: number
    startX: number
    startY: number
    width: number
    height: number
  } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const updateDiagram = (update: (current: Diagram) => Diagram) => {
    setDraft((current) => {
      const base =
        current.assetId === asset.id && current.sourceContent === asset.noteContent
          ? current.diagram
          : currentDraft.diagram
      return {
        assetId: asset.id,
        sourceContent: asset.noteContent,
        diagram: update(base),
        error: currentDraft.error,
        dirty: true,
      }
    })
  }

  useEffect(() => {
    if (contentError || !currentDraft.dirty || asset.noteContent === JSON.stringify(diagram)) {
      return
    }
    const content = JSON.stringify(diagram)
    const timeoutId = window.setTimeout(() => {
      onUpdate(asset, { noteContent: content })
    }, 400)
    return () => window.clearTimeout(timeoutId)
  }, [asset, contentError, currentDraft.dirty, diagram, onUpdate])

  useEffect(() => {
    if (openOnMount) {
      onEditorOpened(asset.id)
    }
  }, [asset.id, onEditorOpened, openOnMount])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEditorState({ assetId: asset.id, isOpen: false })
        setConnectMode(false)
        setConnectFrom(null)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [asset.id, isOpen])

  const addShape = (type: ShapeType) => {
    const shape: DiagramShape = {
      id: createId(),
      type,
      text: '',
      x: 360 + (diagram.shapes.length % 4) * 90,
      y: 180 + (diagram.shapes.length % 4) * 80,
    }
    updateDiagram((current) => ({ ...current, shapes: [...current.shapes, shape] }))
    setSelected(`shape:${shape.id}`)
    setConnectMode(false)
  }

  const updateLine = (id: string, change: Partial<DiagramLine>) => {
    updateDiagram((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.id === id ? { ...line, ...change } : line)),
    }))
  }

  const selectedShapeId = selected?.startsWith('shape:') ? selected.slice(6) : null
  const selectedLineId = selected?.startsWith('line:') ? selected.slice(5) : null
  const selectedShape = diagram.shapes.find((shape) => shape.id === selectedShapeId)
  const selectedLine = diagram.lines.find((line) => line.id === selectedLineId)
  const shapeSize = (shape: DiagramShape) => ({
    width: shape.width ?? (shape.type === 'rectangle' ? 180 : shape.type === 'triangle' ? 150 : 150),
    height: shape.height ?? (shape.type === 'triangle' ? 100 : 80),
  })
  const center = (shape: DiagramShape) => {
    const size = shapeSize(shape)
    return { x: shape.x + size.width / 2, y: shape.y + size.height / 2 }
  }
  const getCanvasPoint = (event: { clientX: number; clientY: number }) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) {
      return { x: 0, y: 0 }
    }
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    }
  }
  const startShapePointer = (event: ReactPointerEvent<SVGGElement>, shape: DiagramShape) => {
    event.stopPropagation()
    if (connectMode) {
      return
    }
    setSelected(`shape:${shape.id}`)
    const point = getCanvasPoint(event)
    dragRef.current = {
      id: shape.id,
      pointerId: event.pointerId,
      offsetX: point.x - shape.x,
      offsetY: point.y - shape.y,
    }
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
  }
  const startShapeResize = (event: ReactPointerEvent<SVGCircleElement>, shape: DiagramShape) => {
    event.stopPropagation()
    const point = getCanvasPoint(event)
    const size = shapeSize(shape)
    setSelected(`shape:${shape.id}`)
    resizeRef.current = {
      id: shape.id,
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      width: size.width,
      height: size.height,
    }
    if (typeof svgRef.current?.setPointerCapture === 'function') {
      svgRef.current.setPointerCapture(event.pointerId)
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
        lines: [...current.lines, {
          id: createId(),
          from: connectFrom,
          to: shape.id,
          startArrow: false,
          endArrow: true,
          style: 'solid',
        }],
      }))
      setSelected(null)
      setConnectMode(false)
      setConnectFrom(null)
    }
  }
  const handleShapeClick = (event: React.MouseEvent<SVGGElement>, shape: DiagramShape) => {
    event.stopPropagation()
    activateShape(shape)
  }
  const moveShapePointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    const resize = resizeRef.current
    if (resize && resize.pointerId === event.pointerId) {
      const point = getCanvasPoint(event)
      updateDiagram((current) => ({
        ...current,
        shapes: current.shapes.map((shape) => {
          if (shape.id !== resize.id) {
            return shape
          }
          return {
            ...shape,
            width: Math.max(MIN_SHAPE_WIDTH, Math.min(CANVAS_WIDTH - shape.x, resize.width + point.x - resize.startX)),
            height: Math.max(MIN_SHAPE_HEIGHT, Math.min(CANVAS_HEIGHT - shape.y, resize.height + point.y - resize.startY)),
          }
        }),
      }))
      return
    }
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) {
      return
    }
    const point = getCanvasPoint(event)
    updateDiagram((current) => ({
      ...current,
      shapes: current.shapes.map((shape) =>
        shape.id === drag.id
          ? {
              ...shape,
              x: Math.max(0, Math.min(CANVAS_WIDTH - shapeSize(shape).width, point.x - drag.offsetX)),
              y: Math.max(0, Math.min(CANVAS_HEIGHT - shapeSize(shape).height, point.y - drag.offsetY)),
            }
          : shape,
      ),
    }))
  }
  const removeShape = (shapeId: string) => {
    updateDiagram((current) => ({
      shapes: current.shapes.filter((shape) => shape.id !== shapeId),
      lines: current.lines.filter((line) => line.from !== shapeId && line.to !== shapeId),
    }))
    setSelected(null)
  }
  const removeSelected = () => {
    if (selectedShapeId) {
      removeShape(selectedShapeId)
    } else if (selectedLineId) {
      updateDiagram((current) => ({ ...current, lines: current.lines.filter((line) => line.id !== selectedLineId) }))
      setSelected(null)
    }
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
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
    }
    const movement = movements[event.key]
    if (movement) {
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
  }
  const getTextLayout = (shape: DiagramShape, width: number, height: number) => {
    const widthRatio = shape.type === 'rectangle' ? 0.82 : shape.type === 'oval' ? 0.66 : 0.58
    const textWidth = Math.max(24, width * widthRatio)
    const textHeight = Math.max(20, height * 0.62)
    const wrapAt = Math.max(1, Math.floor(textWidth / (16 * 0.58)))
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
    const fontSize = Math.min(16, textWidth / Math.max(1, ...lines.map((line) => line.length * 0.58)), textHeight / Math.max(1, lines.length * 1.2))
    return { lines, fontSize: Math.max(6, fontSize) }
  }

  return (
    <article className="flow-chart">
      <header className="flow-chart__header asset-drag-handle">
        <h2>{asset.title}</h2>
        <button type="button" className="flow-chart__edit nodrag" onClick={() => setEditorState({ assetId: asset.id, isOpen: true })}>Edit</button>
        <button
          type="button"
          className="flow-chart__delete nodrag"
          onClick={() => onDelete(asset)}
          disabled={isDeleting}
          aria-label={`Delete ${asset.title}`}
        >
          ×
        </button>
      </header>
      {diagram.shapes.length === 0 ? (
        <div className="flow-chart__blank nodrag" aria-label="Blank flow chart">
          No shapes yet. Select Edit to build the flowchart.
        </div>
      ) : (
        <svg
          className="flow-chart__preview nodrag"
          viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
          role="img"
          aria-label="Flow chart diagram preview"
        >
          <defs>
            <marker id={`flow-preview-arrow-${asset.id}`} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
            </marker>
          </defs>
          {diagram.lines.map((line) => {
            const from = diagram.shapes.find((shape) => shape.id === line.from)
            const to = diagram.shapes.find((shape) => shape.id === line.to)
            if (!from || !to) {
              return null
            }
            const start = center(from)
            const end = center(to)
            return (
              <line
                key={line.id}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                className="flow-chart__preview-line"
                strokeDasharray={line.style === 'dashed' ? '12 8' : line.style === 'dotted' ? '2 8' : undefined}
                strokeLinecap={line.style === 'dotted' ? 'round' : undefined}
                markerStart={line.startArrow ? `url(#flow-preview-arrow-${asset.id})` : undefined}
                markerEnd={line.endArrow ? `url(#flow-preview-arrow-${asset.id})` : undefined}
              />
            )
          })}
          {diagram.shapes.map((shape) => {
            const size = shapeSize(shape)
            const textLayout = getTextLayout(shape, size.width, size.height)
            return (
              <g key={shape.id} className="flow-chart__preview-shape" transform={`translate(${shape.x} ${shape.y})`}>
                {shape.type === 'oval' ? (
                  <ellipse cx={size.width / 2} cy={size.height / 2} rx={size.width / 2} ry={size.height / 2} />
                ) : shape.type === 'rhombus' ? (
                  <polygon points={`${size.width / 2},0 ${size.width},${size.height / 2} ${size.width / 2},${size.height} 0,${size.height / 2}`} />
                ) : shape.type === 'triangle' ? (
                  <polygon points={`${size.width / 2},0 ${size.width},${size.height} 0,${size.height}`} />
                ) : (
                  <rect width={size.width} height={size.height} />
                )}
                <text
                  x={size.width / 2}
                  y={size.height / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={textLayout.fontSize}
                >
                  {textLayout.lines.map((line, index) => (
                    <tspan key={`${index}-${line}`} x={size.width / 2} dy={index === 0 ? `${-(textLayout.lines.length - 1) * 0.6}em` : '1.2em'}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            )
          })}
        </svg>
      )}
      {isOpen ? createPortal(
        <section className="flow-editor" role="dialog" aria-modal="true" aria-labelledby={`flow-title-${asset.id}`}>
          <header className="flow-editor__header">
            <h2 id={`flow-title-${asset.id}`}>{asset.title}</h2>
            <button
              type="button"
              onClick={() => {
                setEditorState({ assetId: asset.id, isOpen: false })
              }}
              aria-label="Close flow chart editor"
            >
              Done
            </button>
          </header>
          <div className="flow-editor__toolbar" aria-label="Flow chart tools">
            {(['rectangle', 'oval', 'rhombus', 'triangle'] as const).map((type) => (
              <button type="button" key={type} onClick={() => addShape(type)}>
                Add {type === 'rectangle' ? 'square / rectangle' : type}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={connectMode}
              onClick={() => {
                setConnectMode((current) => !current)
                setConnectFrom(null)
              }}
            >
              {connectMode ? (connectFrom ? 'Choose destination' : 'Choose start shape') : 'Connect shapes'}
            </button>
            {selected ? <button type="button" onClick={removeSelected}>Delete selected</button> : null}
          </div>
          <div className="flow-editor__workspace">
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
                <marker id={`flow-arrow-${asset.id}`} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                </marker>
              </defs>
              {diagram.lines.map((line) => {
                const from = diagram.shapes.find((shape) => shape.id === line.from)
                const to = diagram.shapes.find((shape) => shape.id === line.to)
                if (!from || !to) {
                  return null
                }
                const start = center(from)
                const end = center(to)
                return (
                  <line
                    key={line.id}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    className={selectedLineId === line.id ? 'flow-editor__line flow-editor__line--selected' : 'flow-editor__line'}
                    strokeDasharray={line.style === 'dashed' ? '12 8' : line.style === 'dotted' ? '2 8' : undefined}
                    strokeLinecap={line.style === 'dotted' ? 'round' : undefined}
                    markerStart={line.startArrow ? `url(#flow-arrow-${asset.id})` : undefined}
                    markerEnd={line.endArrow ? `url(#flow-arrow-${asset.id})` : undefined}
                    role="button"
                    aria-label="Connector line"
                    onClick={(event) => {
                      event.stopPropagation()
                      setSelected(`line:${line.id}`)
                    }}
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
                    onClick={(event) => handleShapeClick(event, shape)}
                    onKeyDown={(event) => handleShapeKeyDown(event, shape)}
                  >
                    {shape.type === 'oval' ? (
                      <ellipse cx={size.width / 2} cy={size.height / 2} rx={size.width / 2} ry={size.height / 2} />
                    ) : shape.type === 'rhombus' ? (
                      <polygon points={`${size.width / 2},0 ${size.width},${size.height / 2} ${size.width / 2},${size.height} 0,${size.height / 2}`} />
                    ) : shape.type === 'triangle' ? (
                      <polygon points={`${size.width / 2},0 ${size.width},${size.height} 0,${size.height}`} />
                    ) : (
                      <rect width={size.width} height={size.height} />
                    )}
                    <text
                      x={size.width / 2}
                      y={size.height / 2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={textLayout.fontSize}
                    >
                      {textLayout.lines.map((line, index) => (
                        <tspan key={`${index}-${line}`} x={size.width / 2} dy={index === 0 ? `${-(textLayout.lines.length - 1) * 0.6}em` : '1.2em'}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                    {isSelected && !connectMode ? (
                      <circle
                        className="flow-editor__resize-handle"
                        cx={size.width}
                        cy={size.height}
                        r="7"
                        role="button"
                        tabIndex={0}
                        aria-label={`Resize ${shape.type} shape`}
                        onPointerDown={(event) => startShapeResize(event, shape)}
                      />
                    ) : null}
                  </g>
                )
              })}
              {diagram.shapes.length === 0 ? <text className="flow-editor__empty" x="600" y="360">Choose a shape tool to begin</text> : null}
            </svg>
            <aside className="flow-editor__properties" aria-label="Selection properties">
              {selectedShape ? (
                <label>
                  Shape text
                  <input
                    value={selectedShape.text}
                    maxLength={200}
                    onChange={(event) =>                     updateDiagram((current) => ({
                      ...current,
                      shapes: current.shapes.map((shape) => shape.id === selectedShape.id ? { ...shape, text: event.target.value } : shape),
                    }))}
                  />
                </label>
              ) : null}
              {selectedLine ? (
                <>
                  <label>
                    Line style
                    <select value={selectedLine.style} onChange={(event) => updateLine(selectedLine.id, { style: event.target.value as DiagramLine['style'] })}>
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                    </select>
                  </label>
                  <label>
                    Arrow ends
                    <select
                      value={selectedLine.startArrow ? (selectedLine.endArrow ? 'both' : 'start') : selectedLine.endArrow ? 'end' : 'none'}
                      onChange={(event) => {
                        const value = event.target.value
                        updateLine(selectedLine.id, { startArrow: value === 'start' || value === 'both', endArrow: value === 'end' || value === 'both' })
                      }}
                    >
                      <option value="none">None</option>
                      <option value="start">Start</option>
                      <option value="end">End</option>
                      <option value="both">Both</option>
                    </select>
                  </label>
                </>
              ) : null}
              {!selectedShape && !selectedLine ? <p>Select a shape or line to edit it.</p> : null}
              {contentError ? <p role="alert">{contentError}</p> : null}
              <p aria-live="polite">{currentDraft.dirty ? 'Saving…' : 'Saved'}</p>
            </aside>
          </div>
        </section>,
        document.body,
      ) : null}
    </article>
  )
}

export default FlowChartAsset
