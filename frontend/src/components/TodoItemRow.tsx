import { useLayoutEffect, useRef, useState } from 'react'
import { ActionIcon, Checkbox, Popover, TextInput, Tooltip } from '@mantine/core'
import { IconGripVertical, IconX } from '@tabler/icons-react'
import type { TodoItem } from '../api/assets'
import { MAX_ITEM_TEXT_LENGTH } from '../context/todoDeltas'
import { noPasswordManager } from '../utils/noPasswordManager'
import { getDeadlineStatus, type DeadlineStatus } from '../utils/deadlineStatus'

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

function TodoItemRow(props: RowProps) {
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
    void document.fonts?.ready.then(fit)
  }, [shown])

  // Closing the date popup, by any route, drops a half-typed date so the next time it opens it shows the real one.
  const closeDeadline = () => {
    setDeadlineOpen(false)
    setDeadlineDraft(null)
  }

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
      className={['asset-item', isDragged ? 'asset-item--dragged' : '', isDropTarget ? 'asset-item--over' : ''].join(' ')}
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
        className="asset-item__handle"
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
        className="asset-item__check"
        size="xs"
        radius="xl"
        checked={item.isDone}
        onChange={(event) => props.onToggle(event.currentTarget.checked)}
        aria-label={`Mark "${item.text}" as done`}
      />
      <div className="asset-item__body">
        <textarea
          ref={textRef}
          rows={1}
          className="asset-item__text"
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
          {...noPasswordManager}
        />
        <Popover
          opened={deadlineOpen}
          onChange={(open) => (open ? setDeadlineOpen(true) : closeDeadline())}
          position="bottom-start"
          shadow="md"
          withArrow={false}
          trapFocus
        >
          <Popover.Target>
            <button
              type="button"
              className="asset-due"
              data-status={status ?? 'none'}
              onClick={() => (deadlineOpen ? closeDeadline() : setDeadlineOpen(true))}
              aria-label={item.deadlineDate ? `Due ${item.deadlineDate}. ${STATUS_LABEL[status!]}` : `Set deadline for "${item.text}"`}
            >
              {item.deadlineDate ? (
                <>
                  <span className="asset-due__dot" aria-hidden="true" />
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
              {...noPasswordManager}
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
                className="asset-linkbtn"
                aria-label={`Clear deadline for "${item.text}"`}
                onClick={() => {
                  props.onSetDeadline(null)
                  closeDeadline()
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
          className="asset-item__remove"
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

export default TodoItemRow
