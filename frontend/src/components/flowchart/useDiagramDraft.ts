import { useEffect, useRef, useState } from 'react'
import type { AssetDelta, AssetSnapshot } from '../../api/assets'
import { EMPTY_DIAGRAM, parseDiagram, type Diagram } from '../flowChartModel'

export const MAX_DIAGRAM_CONTENT_LENGTH = 50_000

export type DiagramDraft = {
  assetId: string
  sourceContent: string
  diagram: Diagram
  error: string | null
  dirty: boolean
}

function createDraft(assetId: string, content: string): DiagramDraft {
  try {
    return { assetId, sourceContent: content, diagram: parseDiagram(content), error: null, dirty: false }
  } catch {
    return {
      assetId,
      sourceContent: content,
      diagram: EMPTY_DIAGRAM,
      error: 'Could not read the saved flow chart data.',
      dirty: false,
    }
  }
}

export function useDiagramDraft(
  asset: AssetSnapshot,
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void,
) {
  const [draft, setDraft] = useState(() => createDraft(asset.id, asset.noteContent))
  const pendingSaveRef = useRef<(() => void) | null>(null)
  const locallySavedContentRef = useRef<string | null>(null)
  const currentDraft =
    draft.assetId === asset.id && (
      draft.dirty ||
      draft.sourceContent === asset.noteContent ||
      locallySavedContentRef.current === draft.sourceContent
    )
      ? draft
      : createDraft(asset.id, asset.noteContent)

  useEffect(() => {
    if (locallySavedContentRef.current === asset.noteContent) {
      locallySavedContentRef.current = null
    }
  }, [asset.noteContent])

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
        error: null,
        dirty: true,
      }
    })
  }

  useEffect(() => {
    if (currentDraft.error || !currentDraft.dirty || asset.noteContent === JSON.stringify(currentDraft.diagram)) {
      pendingSaveRef.current = null
      return
    }
    const content = JSON.stringify(currentDraft.diagram)
    const save = () => {
      pendingSaveRef.current = null
      if (content.length > MAX_DIAGRAM_CONTENT_LENGTH) {
        setDraft((current) => current.assetId === asset.id
          ? { ...current, error: 'The flow chart is too large. Keep it under 50,000 characters.' }
          : current)
        return
      }
      locallySavedContentRef.current = content
      setDraft((current) => current.assetId === asset.id
        ? { ...current, sourceContent: content, dirty: false }
        : current)
      onUpdate(asset, { noteContent: content })
    }
    pendingSaveRef.current = save
    const timeoutId = window.setTimeout(save, 400)
    return () => window.clearTimeout(timeoutId)
  }, [asset.id, asset.noteContent, currentDraft, onUpdate])

  useEffect(() => () => pendingSaveRef.current?.(), [])

  return { ...currentDraft, updateDiagram }
}
