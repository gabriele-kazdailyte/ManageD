import { useEffect, useState } from 'react'
import { IconChartDots, IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import FlowChartPreview from './FlowChartPreview'
import FlowChartEditor from './flowchart/FlowChartEditor'
import { useDiagramDraft } from './flowchart/useDiagramDraft'
import './AssetCard.css'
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
    <article className="asset-card flow-chart">
      <header className="asset-card__head flow-chart__header asset-drag-handle">
        <span className="asset-card__icon" aria-hidden="true">
          <IconChartDots size={16} stroke={2} />
        </span>
        <h2 className="asset-card__title flow-chart__title" title={asset.title}>{asset.title}</h2>
        <button type="button" className="flow-chart__edit nodrag" onClick={() => setIsOpen(true)}>
          Edit
        </button>
        <button
          type="button"
          className="asset-card__delete nodrag"
          onClick={() => onDelete(asset)}
          disabled={isDeleting}
          aria-label={`Delete ${asset.title}`}
        >
          <IconX size={16} />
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