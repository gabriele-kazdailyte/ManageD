import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AssetSnapshot } from '../../api/assets'
import type { Diagram, DiagramLine, DiagramShape, ShapeType } from '../flowChartModel'
import FlowChartCanvas from './FlowChartCanvas'
import ShapeProperties from './ShapeProperties'
import '../FlowChartAsset.css'

type FlowChartEditorProps = {
  asset: AssetSnapshot
  diagram: Diagram
  contentError: string | null
  dirty: boolean
  updateDiagram: (update: (current: Diagram) => Diagram) => void
  onClose: () => void
}

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`

export default function FlowChartEditor({
  asset,
  diagram,
  contentError,
  dirty,
  updateDiagram,
  onClose,
}: FlowChartEditorProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [connectMode, setConnectMode] = useState(false)
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const [fontSizeDraft, setFontSizeDraft] = useState<{ shapeId: string; value: string } | null>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const selectedShapeId = selected?.startsWith('shape:') ? selected.slice(6) : null
  const selectedLineId = selected?.startsWith('line:') ? selected.slice(5) : null
  const selectedShape = diagram.shapes.find((shape) => shape.id === selectedShapeId)
  const selectedLine = diagram.lines.find((line) => line.id === selectedLineId)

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

  const updateShape = (id: string, change: Partial<DiagramShape>) => {
    updateDiagram((current) => ({
      ...current,
      shapes: current.shapes.map((shape) => shape.id === id ? { ...shape, ...change } : shape),
    }))
  }

  const updateLine = (id: string, change: Partial<DiagramLine>) => {
    updateDiagram((current) => ({
      ...current,
      lines: current.lines.map((line) => line.id === id ? { ...line, ...change } : line),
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

  return createPortal(
    <section
      className="flow-editor"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`flow-title-${asset.id}`}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <header className="flow-editor__header">
        <h2 id={`flow-title-${asset.id}`}>{asset.title}</h2>
        <p className="flow-editor__warning" role="note">Multiple editors use last-write-wins; editing the same chart at the same time can overwrite other changes.</p>
        <button type="button" onClick={onClose} aria-label="Close flow chart editor">Done</button>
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
          onClick={() => { setConnectMode((current) => !current); setConnectFrom(null) }}
        >
          {connectMode ? (connectFrom ? 'Choose destination' : 'Choose start shape') : 'Connect shapes'}
        </button>
        {selected ? <button type="button" onClick={removeSelected}>Delete selected</button> : null}
      </div>
      <div className="flow-editor__workspace">
        <FlowChartCanvas
          assetId={asset.id}
          diagram={diagram}
          selected={selected}
          setSelected={setSelected}
          connectMode={connectMode}
          connectFrom={connectFrom}
          setConnectFrom={setConnectFrom}
          setConnectMode={setConnectMode}
          updateDiagram={updateDiagram}
          removeShape={removeShape}
          createId={createId}
        />
        <ShapeProperties
          selectedShape={selectedShape}
          selectedLine={selectedLine}
          fontSizeDraft={fontSizeDraft}
          setFontSizeDraft={setFontSizeDraft}
          updateShape={updateShape}
          updateLine={updateLine}
          contentError={contentError}
          dirty={dirty}
        />
      </div>
    </section>,
    document.body,
  )
}
