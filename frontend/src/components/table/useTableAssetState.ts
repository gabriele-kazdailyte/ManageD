import { useEffect, useRef, useState } from 'react'
import type { AssetDelta, AssetSnapshot } from '../../api/assets'
import type { EditableTableData } from '../editableTableModel'
import { parseEditableTableContent, serializeEditableTable } from './editableTableSerialization'

export function useTableAssetState(
  asset: AssetSnapshot,
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void,
  onTableChange?: (table: EditableTableData) => void,
) {
  const [table, setTable] = useState(() => parseEditableTableContent(asset.noteContent))
  const tableRef = useRef(table)
  const tableDirtyRef = useRef(false)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (tableDirtyRef.current && asset.noteContent !== serializeEditableTable(tableRef.current)) return
      tableDirtyRef.current = false
      const nextTable = parseEditableTableContent(asset.noteContent)
      tableRef.current = nextTable
      setTable(nextTable)
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [asset.noteContent])

  const update = (next: EditableTableData) => {
    tableDirtyRef.current = true
    tableRef.current = next
    setTable(next)
    onTableChange?.(next)
    onUpdate(asset, { noteContent: serializeEditableTable(next) })
  }

  return { table, update }
}

export function useTableTitle(asset: AssetSnapshot, onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void) {
  const [titleDraft, setTitleDraft] = useState(asset.title)

  useEffect(() => {
    const timeout = window.setTimeout(() => setTitleDraft(asset.title), 0)
    return () => window.clearTimeout(timeout)
  }, [asset.title])

  const commitTitle = () => {
    const trimmedTitle = titleDraft.trim()
    if (!trimmedTitle) {
      setTitleDraft(asset.title)
      return
    }
    setTitleDraft(trimmedTitle)
    if (trimmedTitle !== asset.title) onUpdate(asset, { title: trimmedTitle })
  }

  return { titleDraft, setTitleDraft, commitTitle }
}
