import { useEffect, useRef, useState, type SetStateAction } from 'react'
import type { AssetDelta, AssetSnapshot } from '../../api/assets'
import type { EditableTableData } from '../editableTableModel'
import { parseEditableTableContent, serializeEditableTable } from './editableTableSerialization'

export function useTableAssetState(
  asset: AssetSnapshot,
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void,
  onTableChange?: (table: EditableTableData) => void,
  isDeleting = false,
) {
  const [table, setTable] = useState(() => parseEditableTableContent(asset.noteContent))
  const tableRef = useRef(table)
  const tableDirtyRef = useRef(false)
  const saveTimeoutRef = useRef<number | null>(null)
  const isDeletingRef = useRef(false)
  const assetRef = useRef(asset)
  const onUpdateRef = useRef(onUpdate)

  useEffect(() => {
    assetRef.current = asset
    onUpdateRef.current = onUpdate
  }, [asset, onUpdate])

  useEffect(() => {
    if (isDeleting) {
      isDeletingRef.current = true
      if (saveTimeoutRef.current !== null) {
        window.clearTimeout(saveTimeoutRef.current)
        saveTimeoutRef.current = null
      }
    }
  }, [isDeleting])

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

  useEffect(() => () => {
    if (saveTimeoutRef.current !== null && !isDeletingRef.current) {
      window.clearTimeout(saveTimeoutRef.current)
      onUpdateRef.current(assetRef.current, { noteContent: serializeEditableTable(tableRef.current) })
    }
  }, [])

  const markDeleting = () => {
    isDeletingRef.current = true
    if (saveTimeoutRef.current !== null) {
      window.clearTimeout(saveTimeoutRef.current)
      saveTimeoutRef.current = null
    }
  }

  const update = (updateAction: SetStateAction<EditableTableData>) => {
    const next = typeof updateAction === 'function'
      ? updateAction(tableRef.current)
      : updateAction
    tableDirtyRef.current = true
    tableRef.current = next
    setTable(next)
    onTableChange?.(next)
    if (saveTimeoutRef.current !== null) window.clearTimeout(saveTimeoutRef.current)
    saveTimeoutRef.current = window.setTimeout(() => {
      saveTimeoutRef.current = null
      onUpdate(asset, { noteContent: serializeEditableTable(next) })
    }, 500)
  }

  return { table, update, markDeleting }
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
