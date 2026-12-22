import { useEffect, useRef, useState } from 'react'

type ActiveResizeCleanup = (() => void) | null

export function useTableResize(getZoom: () => number = () => 1, defaultColumnWidth = 180, defaultRowHeight = 34) {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})
  const [rowNameWidthOverride, setRowNameWidthOverride] = useState<number | null>(null)
  const [rowHeights, setRowHeights] = useState<Record<string, number>>({})
  const cleanupRef = useRef<ActiveResizeCleanup>(null)

  useEffect(() => () => cleanupRef.current?.(), [])

  const beginColumnResize = (event: React.PointerEvent, columnId: string, startWidth = columnWidths[columnId] ?? defaultColumnWidth) => {
    event.preventDefault()
    event.stopPropagation()
    cleanupRef.current?.()

    const startX = event.clientX
    const initialWidth = startWidth
    const move = (pointerEvent: PointerEvent) => {
      setColumnWidths((current) => ({
        ...current,
        [columnId]: Math.max(80, initialWidth + (pointerEvent.clientX - startX) / getZoom()),
      }))
    }

    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      cleanupRef.current = null
    }

    cleanupRef.current = stop
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  const beginRowNameResize = (event: React.PointerEvent, startWidth: number) => {
    event.preventDefault()
    event.stopPropagation()
    cleanupRef.current?.()
    const startX = event.clientX
    const move = (pointerEvent: PointerEvent) => {
      setRowNameWidthOverride(Math.max(80, startWidth + (pointerEvent.clientX - startX) / getZoom()))
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      cleanupRef.current = null
    }
    cleanupRef.current = stop
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  const beginRowResize = (event: React.PointerEvent, rowId: string) => {
    event.preventDefault()
    event.stopPropagation()
    cleanupRef.current?.()

    const startY = event.clientY
    const startHeight = rowHeights[rowId] ?? defaultRowHeight
    const move = (pointerEvent: PointerEvent) => {
      setRowHeights((current) => ({
        ...current,
        [rowId]: Math.max(26, startHeight + (pointerEvent.clientY - startY) / getZoom()),
      }))
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      cleanupRef.current = null
    }

    cleanupRef.current = stop
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  return { columnWidths, rowNameWidthOverride, rowHeights, beginColumnResize, beginRowNameResize, beginRowResize }
}
