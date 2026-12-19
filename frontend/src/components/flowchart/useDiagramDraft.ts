import { useEffect, useRef, useState } from 'react'
import type { AssetDelta, AssetSnapshot } from '../../api/assets'
import { EMPTY_DIAGRAM, parseDiagram, type Diagram } from '../flowChartModel'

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
  const currentDraft =
    draft.assetId === asset.id && draft.sourceContent === asset.noteContent
      ? draft
      : createDraft(asset.id, asset.noteContent)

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
    if (currentDraft.error || !currentDraft.dirty || asset.noteContent === JSON.stringify(currentDraft.diagram)) {
      pendingSaveRef.current = null
      return
    }
    const content = JSON.stringify(currentDraft.diagram)
    const save = () => {
      pendingSaveRef.current = null
      onUpdate(asset, { noteContent: content })
    }
    pendingSaveRef.current = save
    const timeoutId = window.setTimeout(save, 400)
    return () => window.clearTimeout(timeoutId)
  }, [asset, currentDraft, onUpdate])

  useEffect(() => () => pendingSaveRef.current?.(), [])

  return { ...currentDraft, updateDiagram }
}
