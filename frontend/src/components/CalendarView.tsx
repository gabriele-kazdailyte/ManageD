import { useMemo, useState } from 'react'
import { ActionIcon, Button, Popover, Tooltip } from '@mantine/core'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import type { AssetSnapshot } from '../api/assets'
import { getDeadlineStatus, type DeadlineStatus } from '../utils/deadlineStatus'
import { chipColors } from '../workspaceStyle'
import './CalendarView.css'

const LEGEND: { status: DeadlineStatus; label: string }[] = [
  { status: 'on-time', label: 'Done on time or early' },
  { status: 'late', label: 'Done late' },
  { status: 'missed', label: 'Not done and overdue' },
  { status: 'pending', label: 'Not done and not yet overdue' },
]

const STATUS_LABEL: Record<DeadlineStatus, string> = {
  'on-time': 'Done on or before deadline',
  late: 'Done after deadline',
  missed: 'Not done, deadline passed',
  pending: 'Not done, deadline not passed',
}

const MAX_VISIBLE = 2

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

type Entry = {
  assetId: string
  assetTitle: string
  itemId: string
  text: string
  isDone: boolean
  deadlineDate: string
  completedDate: string | null
}

function Chip({ entry, todayKey }: { entry: Entry; todayKey: string }) {
  const colors = chipColors(entry.assetId)
  const status = getDeadlineStatus(entry, todayKey)
  return (
    <Tooltip label={`${entry.assetTitle}: ${entry.text}`} openDelay={200} multiline maw={260} events={{ hover: true, focus: true, touch: true }}>
      <div
        className="calendar__event"
        data-done={entry.isDone ? '' : undefined}
        role="group"
        aria-label={`${entry.assetTitle}: ${entry.text}`}
        tabIndex={0}
        style={{ '--chip-bg': colors.bg, '--chip-ink': colors.fg } as React.CSSProperties}
      >
        {status ? <span className="calendar__dot" data-status={status} role="img" aria-label={STATUS_LABEL[status]} /> : null}
        <span className="calendar__text">{entry.text}</span>
      </div>
    </Tooltip>
  )
}

function CalendarView({ assets }: { assets: AssetSnapshot[] }) {
  const [month, setMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })
  const todayKey = dateKey(new Date())
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const entriesByDate = useMemo(() => {
    const entries = new Map<string, Entry[]>()
    for (const asset of assets) {
      for (const item of asset.items) {
        if (!item.deadlineDate) {
          continue
        }
        const entry: Entry = {
          assetId: asset.id,
          assetTitle: asset.title,
          itemId: item.id,
          text: item.text,
          isDone: item.isDone,
          deadlineDate: item.deadlineDate,
          completedDate: item.completedDate,
        }
        entries.set(item.deadlineDate, [...(entries.get(item.deadlineDate) ?? []), entry])
      }
    }
    return entries
  }, [assets])

  const offset = (month.getDay() + 6) % 7
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - offset)
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    return { date, key: dateKey(date) }
  })
  const weeks = Array.from({ length: 6 }, (_, index) => days.slice(index * 7, index * 7 + 7))
  const weekdays = Array.from({ length: 7 }, (_, index) => new Date(2024, 0, index + 1).toLocaleDateString(undefined, { weekday: 'short' }))
  const hasAny = entriesByDate.size > 0

  return (
    <section className="calendar" aria-labelledby="calendar-title">
      <header className="calendar__head">
        <h2 id="calendar-title" className="calendar__title" aria-live="polite">
          {monthLabel}
        </h2>
        <div className="calendar__nav" role="group" aria-label="Calendar navigation">
          <ActionIcon variant="default" size="lg" radius="xl" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            <IconChevronLeft size={18} />
          </ActionIcon>
          <ActionIcon variant="default" size="lg" radius="xl" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
            <IconChevronRight size={18} />
          </ActionIcon>
          <Button variant="default" size="sm" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
            Today
          </Button>
        </div>
        <ul className="calendar__legend" aria-label="Deadline status legend">
          {LEGEND.map(({ status, label }) => (
            <li key={status}>
              <span className="calendar__dot" data-status={status} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </header>

      <div className="calendar__grid" role="table" aria-label={monthLabel}>
        <div className="calendar__week" role="row">
          {weekdays.map((weekday) => (
            <div className="calendar__weekday" role="columnheader" key={weekday}>
              {weekday}
            </div>
          ))}
        </div>
        {weeks.map((week, weekIndex) => (
          <div className="calendar__week" role="row" key={weekIndex}>
            {week.map(({ date, key }) => {
              const entries = entriesByDate.get(key) ?? []
              const shown = entries.slice(0, MAX_VISIBLE)
              const hidden = entries.slice(MAX_VISIBLE)
              return (
                <div
                  className="calendar__day"
                  data-outside={key.startsWith(monthKey) ? undefined : ''}
                  data-today={key === todayKey ? '' : undefined}
                  role="cell"
                  key={key}
                  aria-label={`${date.toLocaleDateString()}, ${entries.length} deadlines`}
                >
                  <span className="calendar__date calendar__num">{date.getDate()}</span>
                  <div className="calendar__events">
                    {shown.map((entry) => (
                      <Chip key={`${entry.assetId}-${entry.itemId}`} entry={entry} todayKey={todayKey} />
                    ))}
                    {hidden.length > 0 ? (
                      <Popover position="bottom-start" width={260} withinPortal>
                        <Popover.Target>
                          <button type="button" className="calendar__more">
                            +{hidden.length} more
                          </button>
                        </Popover.Target>
                        <Popover.Dropdown p="xs">
                          <div className="calendar__morelist">
                            {entries.map((entry) => (
                              <Chip key={`${entry.assetId}-${entry.itemId}`} entry={entry} todayKey={todayKey} />
                            ))}
                          </div>
                        </Popover.Dropdown>
                      </Popover>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {hasAny ? null : <p className="calendar__empty">No deadlines yet. Add a date to an item on the board and it shows up here.</p>}
    </section>
  )
}

export default CalendarView
