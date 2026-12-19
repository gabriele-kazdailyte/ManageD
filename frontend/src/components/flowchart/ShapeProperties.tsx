import { DEFAULT_TEXT_SIZE, MAX_TEXT_SIZE, MIN_TEXT_SIZE, type DiagramLine, type DiagramShape } from '../flowChartModel'

type ShapePropertiesProps = {
  selectedShape: DiagramShape | undefined
  selectedLine: DiagramLine | undefined
  fontSizeDraft: { shapeId: string; value: string } | null
  setFontSizeDraft: (draft: { shapeId: string; value: string } | null) => void
  updateShape: (id: string, change: Partial<DiagramShape>) => void
  updateLine: (id: string, change: Partial<DiagramLine>) => void
  contentError: string | null
  dirty: boolean
}

export default function ShapeProperties({
  selectedShape,
  selectedLine,
  fontSizeDraft,
  setFontSizeDraft,
  updateShape,
  updateLine,
  contentError,
  dirty,
}: ShapePropertiesProps) {
  return (
    <aside className="flow-editor__properties" aria-label="Selection properties">
      {selectedShape ? (
        <>
          <label>
            Shape text
            <input
              value={selectedShape.text}
              maxLength={200}
              onChange={(event) => updateShape(selectedShape.id, { text: event.target.value })}
            />
          </label>
          <label>
            Text size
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
            <output>{selectedShape.fontSize ?? DEFAULT_TEXT_SIZE}px</output>
          </label>
          <label>
            Fill colour
            <input
              type="color"
              value={selectedShape.fillColor ?? '#ffffff'}
              aria-label="Shape fill colour"
              onChange={(event) => updateShape(selectedShape.id, { fillColor: event.target.value })}
            />
          </label>
          {selectedShape.fillColor ? (
            <button type="button" onClick={() => updateShape(selectedShape.id, { fillColor: undefined })}>
              Use default fill colour
            </button>
          ) : null}
          <label>
            Text colour
            <input
              type="color"
              value={selectedShape.textColor ?? '#1c2b2b'}
              aria-label="Shape text colour"
              onChange={(event) => updateShape(selectedShape.id, { textColor: event.target.value })}
            />
          </label>
          {selectedShape.textColor ? (
            <button type="button" onClick={() => updateShape(selectedShape.id, { textColor: undefined })}>
              Use default text colour
            </button>
          ) : null}
        </>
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
      <p aria-live="polite">{dirty ? 'Saving…' : 'Saved'}</p>
    </aside>
  )
}
