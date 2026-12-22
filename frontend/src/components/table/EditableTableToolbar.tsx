import { useEffect, useState } from 'react'
import { IconPlus } from '@tabler/icons-react'

type EditableTableToolbarProps = {
  fontSize: number
  onAddColumn: () => void
  onAddRow: () => void
  onFontSizeChange?: (fontSize: number) => void
}

export default function EditableTableToolbar({
  fontSize,
  onAddColumn,
  onAddRow,
  onFontSizeChange,
}: EditableTableToolbarProps) {
  const [fontSizeDraft, setFontSizeDraft] = useState(String(fontSize))

  useEffect(() => {
    const timeout = window.setTimeout(() => setFontSizeDraft(String(fontSize)), 0)
    return () => window.clearTimeout(timeout)
  }, [fontSize])

  const commitFontSize = () => {
    const parsed = Number(fontSizeDraft)
    if (Number.isFinite(parsed)) onFontSizeChange?.(Math.min(32, Math.max(8, parsed)))
  }

  return (
    <div className="editable-table__actions">
      <button type="button" className="editable-table__button" onClick={onAddColumn} aria-label="Add column" title="Add column">
        <IconPlus size={16} /> Add column
      </button>
      <button type="button" className="editable-table__button" onClick={onAddRow} aria-label="Add row" title="Add row">
        <IconPlus size={16} /> Add row
      </button>
      {onFontSizeChange ? (
        <label className="editable-table__font-size">
          <span>Size</span>
          <input
            type="number"
            min={8}
            max={32}
            step={1}
            value={fontSizeDraft}
            onChange={(event) => setFontSizeDraft(event.currentTarget.value)}
            onBlur={commitFontSize}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur()
              }
            }}
            aria-label="Table font size in points"
          />
          <span className="editable-table__point-label">pt</span>
        </label>
      ) : null}
    </div>
  )
}
