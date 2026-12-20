import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { ActionIcon, Button, Text } from '@mantine/core'
import { IconNote, IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import { noPasswordManager } from '../utils/noPasswordManager'
import './AssetCard.css'

type NoteCardProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
}

function StickyNoteAsset({ asset, isDeleting, onDelete, onUpdate }: NoteCardProps) {
  const [draft, setDraft] = useState({ assetId: asset.id, savedContent: asset.noteContent, content: asset.noteContent })
  const [isPreview, setIsPreview] = useState(true)
  const content =
    draft.assetId === asset.id && draft.savedContent === asset.noteContent ? draft.content : asset.noteContent

  useEffect(() => {
    if (content === asset.noteContent) {
      return
    }
    const timeoutId = window.setTimeout(() => onUpdate(asset, { noteContent: content }), 500)
    return () => window.clearTimeout(timeoutId)
  }, [asset, content, onUpdate])

  const dirty = content !== asset.noteContent

  return (
    <article
      className="asset-card asset-card--note"
    >
      <header className="asset-card__head asset-drag-handle">
        <span className="asset-card__icon" aria-hidden="true">
          <IconNote size={16} stroke={2} />
        </span>
        <Text className="asset-card__title" title={asset.title} lineClamp={2}>
          {asset.title}
        </Text>
        <Button
          className="nodrag"
          variant="subtle"
          color="dark"
          size="compact-sm"
          radius="md"
          onClick={() => setIsPreview((current) => !current)}
          aria-label={isPreview ? 'Edit note' : 'Preview Markdown'}
        >
          {isPreview ? 'Edit' : 'Preview'}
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
      {isPreview ? (
        <div className={asset.sizeY > 0 ? 'note-preview nodrag nowheel' : 'note-preview nodrag'}>
          {content ? <ReactMarkdown>{content}</ReactMarkdown> : <p className="asset-card__empty">Nothing to preview yet.</p>}
        </div>
      ) : (
        <textarea
          className="note-input nodrag nowheel"
          value={content}
          maxLength={5000}
          placeholder="Write a note…"
          aria-label="Sticky note Markdown"
          {...noPasswordManager}
          onChange={(event) =>
            setDraft({ assetId: asset.id, savedContent: asset.noteContent, content: event.target.value })
          }
        />
      )}
      <p className="note-status" aria-live="polite">
        {dirty ? 'Unsaved changes' : 'Saved'}
      </p>
    </article>
  )
}

export default StickyNoteAsset
