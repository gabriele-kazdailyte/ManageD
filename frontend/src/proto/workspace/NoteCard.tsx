import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { ActionIcon, Text } from '@mantine/core'
import { IconEye, IconNote, IconPencil, IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot } from '../../api/assets'
import { hueFor, useLook } from './looks'

type NoteCardProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
}

export default function NoteCard({ asset, isDeleting, onDelete, onUpdate }: NoteCardProps) {
  const look = useLook()
  const hue = hueFor(look, 'note', asset.id)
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
      className="pw-card pw-card--note"
      style={{ '--hue-bg': hue.bg, '--hue-head': hue.head, '--hue-ink': hue.ink } as React.CSSProperties}
    >
      <header className="pw-card__head asset-drag-handle">
        <span className="pw-card__icon" aria-hidden="true">
          <IconNote size={16} stroke={2} />
        </span>
        <Text className="pw-card__title" title={asset.title} lineClamp={2}>
          {asset.title}
        </Text>
        <ActionIcon
          className="nodrag"
          variant="subtle"
          color="gray"
          size="sm"
          onClick={() => setIsPreview((current) => !current)}
          aria-label={isPreview ? 'Edit note' : 'Preview Markdown'}
        >
          {isPreview ? <IconPencil size={16} /> : <IconEye size={16} />}
        </ActionIcon>
        <ActionIcon
          className="pw-card__delete nodrag"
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
        <div className={asset.sizeY > 0 ? 'pw-note__preview nodrag nowheel' : 'pw-note__preview nodrag'}>
          {content ? <ReactMarkdown>{content}</ReactMarkdown> : <p className="pw-card__empty">Nothing here yet. Click the pencil to write.</p>}
        </div>
      ) : (
        <textarea
          className="pw-note__input nodrag nowheel"
          value={content}
          maxLength={5000}
          placeholder="Write a note…"
          aria-label="Sticky note Markdown"
          onChange={(event) =>
            setDraft({ assetId: asset.id, savedContent: asset.noteContent, content: event.target.value })
          }
        />
      )}
      <p className="pw-note__status" aria-live="polite">
        {dirty ? 'Saving…' : 'Saved'}
      </p>
    </article>
  )
}
