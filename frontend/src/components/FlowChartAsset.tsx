import { useEffect, useState } from 'react'
import { ActionIcon, Button, Text } from '@mantine/core'
import { IconPencil, IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import FlowChartPreview from './FlowChartPreview'
import FlowChartEditor from './flowchart/FlowChartEditor'
import { useDiagramDraft } from './flowchart/useDiagramDraft'
import FlowChartToolIcon from './FlowChartToolIcon'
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
    <article className="asset-card asset-card--flow">
      <header className="asset-card__head asset-drag-handle">
        <span className="asset-card__icon" aria-hidden="true">
          <FlowChartToolIcon size={16} stroke={2} />
        </span>
        <Text className="asset-card__title" title={asset.title}>
          {asset.title}
        </Text>
        <Button
          className="nodrag"
          variant="light"
          size="compact-sm"
          leftSection={<IconPencil size={14} />}
          onClick={() => setIsOpen(true)}
        >
          Edit
        </Button>
        <ActionIcon
          className="asset-card__delete nodrag"
          variant="subtle"
          color="gray"
          size="sm"
          onClick={() => onDelete(asset)}
          disabled={isDeleting}
          aria-label={`Delete ${asset.title}`}
        >
          <IconX size={16} />
        </ActionIcon>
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