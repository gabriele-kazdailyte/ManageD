import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Tooltip } from '@mantine/core'
import { IconArrowNarrowRight, IconCheck, IconSitemap } from '@tabler/icons-react'
import type { AssetSnapshot } from '../../api/assets'
import type { Diagram, DiagramLine, DiagramShape, ShapeType } from '../flowChartModel'
import FlowChartCanvas from './FlowChartCanvas'
import ShapeGlyph from './ShapeGlyph'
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

  const connectLabel = connectMode ? (connectFrom ? 'Choose destination' : 'Choose start shape') : 'Connect shapes'
  const shapeTools = [
    { type: 'rectangle', label: 'Add square / rectangle', tip: 'Add rectangle' },
    { type: 'oval', label: 'Add oval', tip: 'Add oval' },
    { type: 'rhombus', label: 'Add rhombus', tip: 'Add decision' },
    { type: 'triangle', label: 'Add triangle', tip: 'Add triangle' },
  ] as const

  return createPortal(
    <section
      className="flow-editor"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`flow-title-${asset.id}`}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <header className="flow-editor__topbar">
        <span className="flow-editor__icon" aria-hidden="true"><IconSitemap size={18} /></span>
        <h2 className="flow-editor__title" id={`flow-title-${asset.id}`} title={asset.title}>{asset.title}</h2>
        <span className="flow-editor__divider" aria-hidden="true" />
        <div className="flow-editor__tools" role="toolbar" aria-label="Flow chart tools">
          {shapeTools.map(({ type, label, tip }) => (
            <Tooltip key={type} label={tip} openDelay={200}>
              <button type="button" className={`flow-editor__tool flow-editor__tool--${type}`} aria-label={label} onClick={() => addShape(type)}>
                <ShapeGlyph type={type} />
              </button>
            </Tooltip>
          ))}
          <span className="flow-editor__divider" aria-hidden="true" />
          <Tooltip label={connectLabel} openDelay={200}>
            <button
              type="button"
              className="flow-editor__tool flow-editor__tool--connect"
              aria-label={connectLabel}
              aria-pressed={connectMode}
              onClick={() => { setConnectMode((current) => !current); setConnectFrom(null) }}
            >
              <IconArrowNarrowRight size={20} />
            </button>
          </Tooltip>
        </div>
        <span className="flow-editor__spacer" />
        <span className="flow-editor__status" data-saving={dirty ? '' : undefined} aria-live="polite">{dirty ? 'Saving…' : 'Saved'}</span>
        <Button leftSection={<IconCheck size={16} />} onClick={onClose} aria-label="Close flow chart editor">Done</Button>
      </header>
      <div className="flow-editor__stage">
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
        {connectMode ? (
          <p className="flow-editor__bubble" role="status">
            {connectFrom ? 'Now click the shape it points to' : 'Click the shape to start from'}
          </p>
        ) : null}
        <ShapeProperties
          selectedShape={selectedShape}
          selectedLine={selectedLine}
          fontSizeDraft={fontSizeDraft}
          setFontSizeDraft={setFontSizeDraft}
          updateShape={updateShape}
          updateLine={updateLine}
          onDelete={removeSelected}
        />
        {contentError ? <p className="flow-editor__alert" role="alert">{contentError}</p> : null}
      </div>
    </section>,
    document.body,
  )
}
