import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssetSnapshot, TodoItem } from '../api/assets'
import { render } from '../test/render'
import CalendarView from './CalendarView'

// "Today" is fixed to 21 November 2026, so the tests don't depend on the real date.
const TODAY = new Date(2026, 10, 21, 12, 0, 0)

const item = (id: string, overrides: Partial<TodoItem> = {}): TodoItem => ({
  id,
  text: `Task ${id}`,
  isDone: false,
  order: 0,
  deadlineDate: null,
  completedDate: null,
  ...overrides,
})

const asset = (id: string, title: string, items: TodoItem[]): AssetSnapshot => ({
  id,
  title,
  templateType: 'Todo',
  x: 0,
  y: 0,
  sizeX: 0,
  sizeY: 0,
  zPos: 0,
  items,
  noteContent: '',
})

const monthTitle = (year: number, monthIndex: number) =>
  new Date(year, monthIndex, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

// The same label the calendar puts on a day cell, so the test works in any language setting.
const dayCell = (year: number, monthIndex: number, day: number, deadlines: number) =>
  screen.getByRole('cell', { name: `${new Date(year, monthIndex, day).toLocaleDateString()}, ${deadlines} deadlines` })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(TODAY)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('month view', () => {
  it('opens on the current month', () => {
    render(<CalendarView assets={[]} />)

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(monthTitle(2026, 10))
  })

  it('shows six weeks of seven days', () => {
    render(<CalendarView assets={[]} />)

    expect(screen.getAllByRole('cell')).toHaveLength(42)
    expect(screen.getAllByRole('columnheader')).toHaveLength(7)
  })

  it('starts the first week on Monday', () => {
    render(<CalendarView assets={[]} />)

    // 1 November 2026 is a Sunday, so the grid starts on Monday 26 October.
    expect(screen.getAllByRole('cell')[0].getAttribute('aria-label')).toContain(new Date(2026, 9, 26).toLocaleDateString())
  })

  it('marks today and the days of other months', () => {
    render(<CalendarView assets={[]} />)

    expect(dayCell(2026, 10, 21, 0).hasAttribute('data-today')).toBe(true)
    expect(dayCell(2026, 10, 20, 0).hasAttribute('data-today')).toBe(false)
    expect(dayCell(2026, 9, 26, 0).hasAttribute('data-outside')).toBe(true)
    expect(dayCell(2026, 10, 10, 0).hasAttribute('data-outside')).toBe(false)
  })

  it('shows the legend for all four statuses', () => {
    render(<CalendarView assets={[]} />)

    const legend = screen.getByRole('list', { name: 'Deadline status legend' })
    const labels = within(legend).getAllByRole('listitem').map((entry) => entry.textContent)
    expect(labels.some((text) => text?.includes('Done on time or early'))).toBe(true)
    expect(labels.some((text) => text?.includes('Done late'))).toBe(true)
    expect(labels.some((text) => text?.includes('Not done and overdue'))).toBe(true)
    expect(labels.some((text) => text?.includes('Not done and not yet overdue'))).toBe(true)
  })
})

describe('deadlines', () => {
  it('puts a task on the day of its deadline', () => {
    const assets = [asset('a1', 'Groceries', [item('1', { text: 'Buy milk', deadlineDate: '2026-11-25' })])]
    render(<CalendarView assets={assets} />)

    const cell = dayCell(2026, 10, 25, 1)
    expect(within(cell).getByText('Buy milk')).toBeTruthy()
    expect(within(cell).getByLabelText('Groceries: Buy milk')).toBeTruthy()
  })

  it('gives each task a tooltip with the list title and text', () => {
    const assets = [asset('a1', 'Groceries', [item('1', { text: 'Buy milk', deadlineDate: '2026-11-25' })])]
    render(<CalendarView assets={assets} />)

    expect(within(dayCell(2026, 10, 25, 1)).getByLabelText('Groceries: Buy milk')).toBeTruthy()
  })

  it('shows two tasks on the same day, also from different lists', () => {
    const assets = [
      asset('a1', 'Groceries', [item('1', { deadlineDate: '2026-11-25' })]),
      asset('a2', 'Work', [item('3', { deadlineDate: '2026-11-25' })]),
    ]
    render(<CalendarView assets={assets} />)

    const cell = dayCell(2026, 10, 25, 2)
    expect(within(cell).getByLabelText(/^Groceries: /)).toBeTruthy()
    expect(within(cell).getByLabelText(/^Work: /)).toBeTruthy()
    expect(within(cell).queryByRole('button', { name: /more/ })).toBeNull()
  })

  it('shows "+N more" when a day has more than two tasks, and lists them all when opened', async () => {
    const user = userEvent.setup()
    const assets = [
      asset('a1', 'Groceries', [item('1', { deadlineDate: '2026-11-25' }), item('2', { deadlineDate: '2026-11-25' })]),
      asset('a2', 'Work', [item('3', { deadlineDate: '2026-11-25' })]),
    ]
    render(<CalendarView assets={assets} />)

    const cell = dayCell(2026, 10, 25, 3)
    expect(within(cell).getAllByLabelText(/^Groceries: /)).toHaveLength(2)
    expect(within(cell).queryByLabelText(/^Work: /)).toBeNull()

    await user.click(within(cell).getByRole('button', { name: '+1 more' }))

    expect(await screen.findAllByLabelText(/^Groceries: /)).toHaveLength(4)
    expect(screen.getByLabelText(/^Work: /)).toBeTruthy()
  })

  it('leaves out tasks without a deadline', () => {
    const assets = [asset('a1', 'Groceries', [item('1', { text: 'No date' })])]
    render(<CalendarView assets={assets} />)

    expect(screen.queryByText('No date')).toBeNull()
  })

  it('does not show a task in a month that does not contain its deadline', () => {
    const assets = [asset('a1', 'Groceries', [item('1', { text: 'Later', deadlineDate: '2027-03-10' })])]
    render(<CalendarView assets={assets} />)

    expect(screen.queryByText('Later')).toBeNull()
  })

  it('styles a finished task differently', () => {
    const assets = [asset('a1', 'Groceries', [item('1', { text: 'Done task', isDone: true, deadlineDate: '2026-11-25' })])]
    render(<CalendarView assets={assets} />)

    const event = within(dayCell(2026, 10, 25, 1)).getByLabelText('Groceries: Done task')
    expect(event.hasAttribute('data-done')).toBe(true)
  })

  it.each([
    ['not done, deadline ahead', { isDone: false, deadlineDate: '2026-11-25' }, 'Not done, deadline not passed'],
    ['not done, due today', { isDone: false, deadlineDate: '2026-11-21' }, 'Not done, deadline not passed'],
    ['not done, deadline passed', { isDone: false, deadlineDate: '2026-11-10' }, 'Not done, deadline passed'],
    ['done before the deadline', { isDone: true, deadlineDate: '2026-11-25', completedDate: '2026-11-20' }, 'Done on or before deadline'],
    ['done after the deadline', { isDone: true, deadlineDate: '2026-11-10', completedDate: '2026-11-15' }, 'Done after deadline'],
  ])('shows the right status dot: %s', (_name, overrides, label) => {
    const assets = [asset('a1', 'Groceries', [item('1', overrides)])]
    render(<CalendarView assets={assets} />)

    const day = (overrides.deadlineDate as string).slice(8)
    const cell = dayCell(2026, 10, Number(day), 1)
    expect(within(cell).getByRole('img', { name: label })).toBeTruthy()
  })
})

describe('changing the month', () => {
  it('goes to the previous month', async () => {
    const user = userEvent.setup()
    render(<CalendarView assets={[]} />)

    await user.click(screen.getByRole('button', { name: 'Previous month' }))

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(monthTitle(2026, 9))
  })

  it('goes to the next month, also across the new year', async () => {
    const user = userEvent.setup()
    render(<CalendarView assets={[]} />)

    await user.click(screen.getByRole('button', { name: 'Next month' }))
    await user.click(screen.getByRole('button', { name: 'Next month' }))

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(monthTitle(2027, 0))
  })

  it('shows the tasks of the month it moved to', async () => {
    const user = userEvent.setup()
    const assets = [asset('a1', 'Groceries', [item('1', { text: 'December task', deadlineDate: '2026-12-15' })])]
    render(<CalendarView assets={assets} />)

    await user.click(screen.getByRole('button', { name: 'Next month' }))

    expect(screen.getByText('December task')).toBeTruthy()
  })

  it('Today brings it back to the current month', async () => {
    const user = userEvent.setup()
    render(<CalendarView assets={[]} />)
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    await user.click(screen.getByRole('button', { name: 'Next month' }))

    await user.click(screen.getByRole('button', { name: 'Today' }))

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(monthTitle(2026, 10))
  })
})
