import { ActionIcon, Tooltip } from '@mantine/core'
import { IconTrash } from '@tabler/icons-react'
import { DEFAULT_TEXT_SIZE, MAX_TEXT_SIZE, MIN_TEXT_SIZE, type DiagramLine, type DiagramShape } from '../flowChartModel'
import ShapeGlyph from './ShapeGlyph'

const FILL_COLOURS = ['#ffffff', '#e3eeee', '#c2edce', '#badfe7', '#fdf3c4', '#fbd5cf', '#e6dcf7']
const TEXT_COLOURS = ['#1c2b2b', '#5b6b6a', '#388087', '#1d5f7a', '#1f6b4a', '#7a5b00', '#8e211a', '#6b3fa0', '#ffffff']

type SwatchesProps = {
  label: string
  value: string | undefined
  colours: string[]
  fallback: string
  resetLabel: string
  onChange: (colour: string | undefined) => void
}

// A row of colour dots, one native colour input for anything else, and a way back to the default.
function Swatches({ label, value, colours, fallback, resetLabel, onChange }: SwatchesProps) {
  return (
    <div className="flow-editor__field">
      <span className="flow-editor__label">{label}</span>
      <div className="flow-editor__swatches" role="group" aria-label={label}>
        {colours.map((colour) => (
          <button
            key={colour}
            type="button"
            className="flow-editor__swatch"
            style={{ background: colour }}
            aria-label={`${label} ${colour}`}
            aria-pressed={value?.toLowerCase() === colour}
            onClick={() => onChange(colour)}
          />
        ))}
        <input
          type="color"
          value={value ?? fallback}
          aria-label={`Shape ${label.toLowerCase()}`}
          title="Any colour"
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="flow-editor__swatch"
          aria-label={resetLabel}
          aria-pressed={!value}
          onClick={() => onChange(undefined)}
        >
          ∅
        </button>
      </div>
    </div>
  )
}

type ShapePropertiesProps = {
  selectedShape: DiagramShape | undefined
  selectedLine: DiagramLine | undefined
  fontSizeDraft: { shapeId: string; value: string } | null
  setFontSizeDraft: (draft: { shapeId: string; value: string } | null) => void
  updateShape: (id: string, change: Partial<DiagramShape>) => void
  updateLine: (id: string, change: Partial<DiagramLine>) => void
  onDelete: () => void
}

export default function ShapeProperties({
  selectedShape,
  selectedLine,
  fontSizeDraft,
  setFontSizeDraft,
  updateShape,
  updateLine,
  onDelete,
}: ShapePropertiesProps) {
  if (!selectedShape && !selectedLine) return null
  return (
    <aside className="asset-card asset-card--flow flow-editor__card" aria-label="Selection properties">
      <header className="asset-card__head">
        <span className="asset-card__icon" aria-hidden="true">
          <ShapeGlyph type={selectedShape?.type ?? 'rectangle'} size={16} />
        </span>
        <span className="asset-card__title">{selectedShape ? 'Shape' : 'Connector'}</span>
        <Tooltip label="Delete selected" openDelay={200}>
          <ActionIcon variant="subtle" color="red" size="sm" onClick={onDelete} aria-label="Delete selected">
            <IconTrash size={16} />
          </ActionIcon>
        </Tooltip>
      </header>
      <div className="flow-editor__card-body">
        {selectedShape ? (
          <>
            <label className="flow-editor__field">
              <span className="flow-editor__label">Shape text</span>
              <input
                type="text"
                value={selectedShape.text}
                maxLength={200}
                placeholder="Type on the shape…"
                autoComplete="off"
                data-1p-ignore
                data-bwignore="true"
                onChange={(event) => updateShape(selectedShape.id, { text: event.target.value })}
              />
            </label>
            <div className="flow-editor__field">
              <span className="flow-editor__label">Text size <output>{selectedShape.fontSize ?? DEFAULT_TEXT_SIZE}px</output></span>
              <input
                type="range"
                min={MIN_TEXT_SIZE}
                max={MAX_TEXT_SIZE}
                step="1"
                value={selectedShape.fontSize ?? DEFAULT_TEXT_SIZE}
                aria-label="Text size"
                onChange={(event) => {
                  const value = Number(event.target.value)
                  setFontSizeDraft({ shapeId: selectedShape.id, value: String(value) })
                  updateShape(selectedShape.id, { fontSize: value })
                }}
              />
              <input
                type="number"
                min={MIN_TEXT_SIZE}
                max={MAX_TEXT_SIZE}
                step="1"
                value={fontSizeDraft?.shapeId === selectedShape.id ? fontSizeDraft.value : String(selectedShape.fontSize ?? DEFAULT_TEXT_SIZE)}
                aria-label="Text size in pixels"
                onChange={(event) => {
                  const value = event.target.value
                  setFontSizeDraft({ shapeId: selectedShape.id, value })
                  const numericValue = Number(value)
                  if (value !== '' && Number.isFinite(numericValue) && numericValue >= MIN_TEXT_SIZE && numericValue <= MAX_TEXT_SIZE) {
                    const fontSize = Math.round(numericValue)
                    setFontSizeDraft({ shapeId: selectedShape.id, value: String(fontSize) })
                    updateShape(selectedShape.id, { fontSize })
                  }
                }}
                onBlur={(event) => {
                  const numericValue = Number(event.target.value)
                  const fontSize = event.target.value === '' || !Number.isFinite(numericValue)
                    ? selectedShape.fontSize ?? DEFAULT_TEXT_SIZE
                    : Math.min(MAX_TEXT_SIZE, Math.max(MIN_TEXT_SIZE, Math.round(numericValue)))
                  setFontSizeDraft({ shapeId: selectedShape.id, value: String(fontSize) })
                  updateShape(selectedShape.id, { fontSize })
                }}
              />
            </div>
            <Swatches
              label="Fill colour"
              value={selectedShape.fillColor}
              colours={FILL_COLOURS}
              fallback="#ffffff"
              resetLabel="Use default fill colour"
              onChange={(fillColor) => updateShape(selectedShape.id, { fillColor })}
            />
            <Swatches
              label="Text colour"
              value={selectedShape.textColor}
              colours={TEXT_COLOURS}
              fallback="#1c2b2b"
              resetLabel="Use default text colour"
              onChange={(textColor) => updateShape(selectedShape.id, { textColor })}
            />
          </>
        ) : null}
        {selectedLine ? (
          <>
            <label className="flow-editor__field">
              <span className="flow-editor__label">Line style</span>
              <select value={selectedLine.style} onChange={(event) => updateLine(selectedLine.id, { style: event.target.value as DiagramLine['style'] })}>
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
              </select>
            </label>
            <label className="flow-editor__field">
              <span className="flow-editor__label">Arrow ends</span>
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
      </div>
    </aside>
  )
}
