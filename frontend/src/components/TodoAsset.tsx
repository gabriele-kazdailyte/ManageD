import { useState } from 'react'
import { ActionIcon, Progress, Text } from '@mantine/core'
import { IconChecklist, IconPlus, IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot } from '../api/assets'
import {
  MAX_ITEM_TEXT_LENGTH,
  addItemDelta,
  deleteItemDelta,
  editTextDelta,
  reorderDelta,
  setDeadlineDelta,
  setDoneDelta,
} from '../context/todoDeltas'
import TodoItemRow from './TodoItemRow'
import { noPasswordManager } from '../utils/noPasswordManager'
import './AssetCard.css'

type TodoCardProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
}

function TodoAsset({ asset, isDeleting, onDelete, onUpdate }: TodoCardProps) {
  const [newText, setNewText] = useState('')
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const done = asset.items.filter((item) => item.isDone).length
  const total = asset.items.length

  const handleAdd = () => {
    const text = newText.trim()
    setNewText('')
    if (text !== '') {
      onUpdate(asset, addItemDelta(asset.items, text))
    }
  }
  const endDrag = () => {
    setDraggedId(null)
    setOverId(null)
  }
  const move = (itemId: string, direction: -1 | 1) => {
    const from = asset.items.findIndex((item) => item.id === itemId)
    const delta = reorderDelta(asset.items, from, from + direction)
    if (delta) {
      onUpdate(asset, delta)
    }
  }

  return (
    <article className="asset-card asset-card--todo">
      <header className="asset-card__head asset-drag-handle">
        <span className="asset-card__icon" aria-hidden="true">
          <IconChecklist size={16} stroke={2} />
        </span>
        <Text className="asset-card__title" title={asset.title} lineClamp={2}>
          {asset.title}
        </Text>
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

      {total > 0 ? (
        <div className="asset-card__progress">
          <Progress value={(done / total) * 100} size={4} radius="xl" aria-label={`${done} of ${total} done`} />
          <span className="asset-num">
            {done}/{total}
          </span>
        </div>
      ) : null}

      {total === 0 ? <p className="asset-card__empty">No items yet</p> : null}

      <ul className={asset.sizeY > 0 ? 'asset-items nodrag nowheel' : 'asset-items nodrag'}>
        {asset.items.map((item) => (
          <TodoItemRow
            key={item.id}
            item={item}
            isDragged={draggedId === item.id}
            isDropTarget={draggedId !== null && draggedId !== item.id && overId === item.id}
            onToggle={(isDone) => onUpdate(asset, setDoneDelta(item.id, isDone))}
            onRename={(text) => onUpdate(asset, editTextDelta(item.id, text))}
            onSetDeadline={(deadlineDate) => onUpdate(asset, setDeadlineDelta(item.id, deadlineDate))}
            onRemove={() => onUpdate(asset, deleteItemDelta(item.id))}
            onMove={(direction) => move(item.id, direction)}
            onDragStart={() => setDraggedId(item.id)}
            onDragEnd={endDrag}
            onDragOver={() => setOverId(item.id)}
            onDrop={() => {
              const from = asset.items.findIndex((candidate) => candidate.id === draggedId)
              const to = asset.items.findIndex((candidate) => candidate.id === item.id)
              endDrag()
              const delta = reorderDelta(asset.items, from, to)
              if (delta) {
                onUpdate(asset, delta)
              }
            }}
          />
        ))}
      </ul>

      <div className="asset-card__add nodrag">
        <IconPlus size={14} aria-hidden="true" />
        <input
          type="text"
          placeholder="Add item…"
          value={newText}
          maxLength={MAX_ITEM_TEXT_LENGTH}
          onChange={(event) => setNewText(event.target.value)}
          onBlur={handleAdd}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              handleAdd()
            }
          }}
          aria-label="Add item"
          {...noPasswordManager}
        />
      </div>
    </article>
  )
}

export default TodoAsset
