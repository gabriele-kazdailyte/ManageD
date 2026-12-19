import { useEffect, useState } from 'react'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import FlowChartPreview from './FlowChartPreview'
import FlowChartEditor from './flowchart/FlowChartEditor'
import { useDiagramDraft } from './flowchart/useDiagramDraft'
import './FlowChartAsset.css'

type FlowChartAssetProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
  openOnMount?: boolean
  onEditorOpened?: (assetId: string) => void
}

const noop = () => {}

export default function FlowChartAsset({
  asset,
  isDeleting,
  onDelete,
  onUpdate,
  openOnMount = false,
  onEditorOpened = noop,
}: FlowChartAssetProps) {
  const [isOpen, setIsOpen] = useState(openOnMount)
  const { diagram, error, dirty, updateDiagram } = useDiagramDraft(asset, onUpdate)

  useEffect(() => {
    if (openOnMount) {
      const timeoutId = window.setTimeout(() => {
        setIsOpen(true)
        onEditorOpened(asset.id)
      }, 0)
      return () => window.clearTimeout(timeoutId)
    }
  }, [asset.id, onEditorOpened, openOnMount])

  return (
    <article className="flow-chart">
      <header className="flow-chart__header asset-drag-handle">
        <h2>{asset.title}</h2>
        <button type="button" className="flow-chart__edit nodrag" onClick={() => setIsOpen(true)}>Edit</button>
        <button
          type="button"
          className="flow-chart__delete nodrag"
          onClick={() => onDelete(asset)}
          disabled={isDeleting}
          aria-label={`Delete ${asset.title}`}
        >
          ×
        </button>
      </header>
      <FlowChartPreview assetId={asset.id} diagram={diagram} />
      {isOpen ? (
        <FlowChartEditor
          asset={asset}
          diagram={diagram}
          contentError={error}
          dirty={dirty}
          updateDiagram={updateDiagram}
          onClose={() => {
            setIsOpen(false)
            onEditorOpened(asset.id)
          }}
        />
      ) : null}
    </article>
  )
}