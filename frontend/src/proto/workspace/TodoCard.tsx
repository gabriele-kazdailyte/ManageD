import { useLayoutEffect, useRef, useState } from 'react'
import { ActionIcon, Checkbox, Popover, Progress, Text, TextInput, Tooltip } from '@mantine/core'
import { IconChecklist, IconGripVertical, IconPlus, IconX } from '@tabler/icons-react'
import type { AssetDelta, AssetSnapshot, TodoItem } from '../../api/assets'
import {
  MAX_ITEM_TEXT_LENGTH,
  addItemDelta,
  deleteItemDelta,
  editTextDelta,
  reorderDelta,
  setDeadlineDelta,
  setDoneDelta,
} from '../../context/todoDeltas'
import { getDeadlineStatus, type DeadlineStatus } from '../../utils/deadlineStatus'
import { hueFor, useLook } from './looks'

const STATUS_LABEL: Record<DeadlineStatus, string> = {
  pending: 'Not done, deadline not passed',
  missed: 'Not done, deadline passed',
  'on-time': 'Done on or before deadline',
  late: 'Done after deadline',
}

function shortDate(deadline: string) {
  const [year, month, day] = deadline.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

function parseDeadline(value: string) {
  const match = /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(value)
  if (!match) {
    return null
  }
  const [, year, month, day] = match
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) {
    return null
  }
  return `${year}-${month}-${day}`
}

type RowProps = {
  item: TodoItem
  isDragged: boolean
  isDropTarget: boolean
  onToggle: (isDone: boolean) => void
  onRename: (text: string) => void
  onSetDeadline: (deadlineDate: string | null) => void
  onRemove: () => void
  onMove: (direction: -1 | 1) => void
  onDragStart: () => void
  onDragEnd: () => void
  onDragOver: () => void
  onDrop: () => void
}

function ItemRow(props: RowProps) {
  const { item, isDragged, isDropTarget } = props
  const [draft, setDraft] = useState<string | null>(null)
  const [deadlineDraft, setDeadlineDraft] = useState<string | null>(null)
  const [deadlineOpen, setDeadlineOpen] = useState(false)
  const cancelRef = useRef(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const shown = draft ?? item.text
  const status = getDeadlineStatus(item)

  useLayoutEffect(() => {
    const fit = () => {
      const field = textRef.current
      if (field) {
        field.style.height = 'auto'
        field.style.height = `${field.scrollHeight}px`
      }
    }
    fit()
    // The webfont changes line breaks once it arrives, so measure again then.
    void document.fonts.ready.then(fit)
  }, [shown])

  const commit = () => {
    if (cancelRef.current) {
      cancelRef.current = false
      setDraft(null)
      return
    }
    if (draft === null) {
      return
    }
    const text = draft.trim()
    setDraft(null)
    if (text !== '' && text !== item.text) {
      props.onRename(text)
    }
  }

  const deadlineText = deadlineDraft ?? (item.deadlineDate ? item.deadlineDate.replaceAll('-', '/') : '')

  return (
    <li
      className={['pw-item', isDragged ? 'pw-item--dragged' : '', isDropTarget ? 'pw-item--over' : ''].join(' ')}
      data-done={item.isDone ? '' : undefined}
      onDragOver={(event) => {
        event.preventDefault()
        props.onDragOver()
      }}
      onDrop={(event) => {
        event.preventDefault()
        event.stopPropagation()
        props.onDrop()
      }}
    >
      <span
        className="pw-item__handle"
        draggable
        role="button"
        tabIndex={0}
        aria-label={`Reorder "${item.text}" with the arrow keys`}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp') {
            event.preventDefault()
            props.onMove(-1)
          } else if (event.key === 'ArrowDown') {
            event.preventDefault()
            props.onMove(1)
          }
        }}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('application/todo-item', item.id)
          if (event.currentTarget.parentElement) {
            event.dataTransfer.setDragImage(event.currentTarget.parentElement, 12, 12)
          }
          props.onDragStart()
        }}
        onDragEnd={props.onDragEnd}
      >
        <IconGripVertical size={14} stroke={1.75} aria-hidden="true" />
      </span>
      <Checkbox
        className="pw-item__check"
        size="xs"
        radius="xl"
        color="ink"
        checked={item.isDone}
        onChange={(event) => props.onToggle(event.currentTarget.checked)}
        aria-label={`Mark "${item.text}" as done`}
      />
      <div className="pw-item__body">
        <textarea
          ref={textRef}
          rows={1}
          className="pw-item__text"
          value={shown}
          maxLength={MAX_ITEM_TEXT_LENGTH}
          onChange={(event) => setDraft(event.target.value.replace(/\r?\n/g, ' '))}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.currentTarget.blur()
            } else if (event.key === 'Escape') {
              cancelRef.current = true
              event.currentTarget.blur()
            }
          }}
          aria-label="Item text"
        />
        <Popover
          opened={deadlineOpen}
          onChange={(open) => {
            setDeadlineOpen(open)
            if (!open) {
              setDeadlineDraft(null)
            }
          }}
          position="bottom-start"
          shadow="md"
          withArrow={false}
          trapFocus
        >
          <Popover.Target>
            <button
              type="button"
              className="pw-due"
              data-status={status ?? 'none'}
              onClick={() => setDeadlineOpen((open) => !open)}
              aria-label={item.deadlineDate ? `Due ${item.deadlineDate}. ${STATUS_LABEL[status!]}` : `Set deadline for "${item.text}"`}
            >
              {item.deadlineDate ? (
                <>
                  <span className="pw-due__dot" aria-hidden="true" />
                  {shortDate(item.deadlineDate)}
                </>
              ) : (
                'Add date'
              )}
            </button>
          </Popover.Target>
          <Popover.Dropdown p="xs">
            <TextInput
              size="xs"
              label="Deadline"
              placeholder="YYYY/MM/DD"
              inputMode="numeric"
              data-autofocus
              value={deadlineText}
              onChange={(event) => {
                const value = event.currentTarget.value
                setDeadlineDraft(value)
                const parsed = parseDeadline(value)
                if (parsed) {
                  props.onSetDeadline(parsed)
                }
              }}
            />
            {item.deadlineDate ? (
              <button
                type="button"
                className="pw-linkbtn"
                onClick={() => {
                  setDeadlineDraft('')
                  props.onSetDeadline(null)
                  setDeadlineOpen(false)
                }}
              >
                Clear deadline
              </button>
            ) : null}
          </Popover.Dropdown>
        </Popover>
      </div>
      <Tooltip label="Remove item" openDelay={400}>
        <ActionIcon
          className="pw-item__remove"
          variant="subtle"
          color="gray"
          size="sm"
          onClick={props.onRemove}
          aria-label={`Remove "${item.text}"`}
        >
          <IconX size={14} />
        </ActionIcon>
      </Tooltip>
    </li>
  )
}

type TodoCardProps = {
  asset: AssetSnapshot
  isDeleting: boolean
  onDelete: (asset: AssetSnapshot) => void
  onUpdate: (asset: AssetSnapshot, delta: AssetDelta) => void
}

export default function TodoCard({ asset, isDeleting, onDelete, onUpdate }: TodoCardProps) {
  const look = useLook()
  const hue = hueFor(look, 'todo', asset.id)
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
    <article
      className="pw-card pw-card--todo"
      style={{ '--hue-bg': hue.bg, '--hue-head': hue.head, '--hue-ink': hue.ink } as React.CSSProperties}
    >
      <header className="pw-card__head asset-drag-handle">
        <span className="pw-card__icon" aria-hidden="true">
          <IconChecklist size={16} stroke={2} />
        </span>
        <Text className="pw-card__title" title={asset.title} lineClamp={2}>
          {asset.title}
        </Text>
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

      {total > 0 ? (
        <div className="pw-card__progress">
          <Progress value={(done / total) * 100} size={4} radius="xl" color="ink" aria-label={`${done} of ${total} done`} />
          <span className="pw-num">
            {done}/{total}
          </span>
        </div>
      ) : null}

      {total === 0 ? <p className="pw-card__empty">Nothing here yet. Add the first item below.</p> : null}

      <ul className={asset.sizeY > 0 ? 'pw-items nodrag nowheel' : 'pw-items nodrag'}>
        {asset.items.map((item) => (
          <ItemRow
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

      <div className="pw-card__add nodrag">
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
        />
      </div>
    </article>
  )
}
