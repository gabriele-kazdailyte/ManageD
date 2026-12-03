import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PresetInfo } from '../api/assets'
import Toolbar from './Toolbar'

const presets: PresetInfo[] = [
  { name: 'Daily standup', itemCount: 4 },
  { name: 'Groceries', itemCount: 6 },
]

function setup(props: Partial<React.ComponentProps<typeof Toolbar>> = {}) {
  const onPresetChange = vi.fn()
  const onCreateNote = vi.fn()
  const onCreateFlowChart = vi.fn()
  const user = userEvent.setup()
  render(
    <Toolbar
      presets={presets}
      selectedPreset={null}
      onPresetChange={onPresetChange}
      onCreateNote={onCreateNote}
      onCreateFlowChart={onCreateFlowChart}
      {...props}
    />,
  )
  return { onPresetChange, onCreateNote, onCreateFlowChart, user }
}

const todoBlock = () => screen.getByRole('button', { name: 'Draggable Todo List block' })

afterEach(cleanup)

describe('Toolbar', () => {
  it('shows todo list, sticky note, and flow chart blocks', () => {
    setup()

    expect(todoBlock()).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Draggable Sticky Note block' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Draggable Flow Chart block' })).toBeTruthy()
  })

  it('uses the label it is given for the list block', () => {
    setup({ blockLabel: 'Checklist' })

    expect(screen.getByRole('button', { name: 'Draggable Checklist block' })).toBeTruthy()
  })

  it('starts with the preset menu closed', () => {
    setup()

    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('lists the empty option and every preset with its item count', async () => {
    const { user } = setup()

    await user.click(todoBlock())

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['Empty list', 'Daily standup (4)', 'Groceries (6)'])
  })

  it('marks the selected preset', async () => {
    const { user } = setup({ selectedPreset: 'Groceries' })

    await user.click(todoBlock())

    expect(screen.getByRole('option', { name: 'Groceries (6)' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Empty list' }).getAttribute('aria-selected')).toBe('false')
  })

  it('marks "Empty list" when no preset is selected', async () => {
    const { user } = setup()

    await user.click(todoBlock())

    expect(screen.getByRole('option', { name: 'Empty list' }).getAttribute('aria-selected')).toBe('true')
  })

  it('shows the selected preset as a hint on the block', () => {
    setup({ selectedPreset: 'Daily standup' })

    expect(todoBlock().textContent).toContain('Daily standup')
  })

  it('reports the chosen preset and closes the menu', async () => {
    const { user, onPresetChange } = setup()

    await user.click(todoBlock())
    await user.click(screen.getByRole('option', { name: 'Daily standup (4)' }))

    expect(onPresetChange).toHaveBeenCalledWith('Daily standup')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('reports null when "Empty list" is chosen', async () => {
    const { user, onPresetChange } = setup({ selectedPreset: 'Groceries' })

    await user.click(todoBlock())
    await user.click(screen.getByRole('option', { name: 'Empty list' }))

    expect(onPresetChange).toHaveBeenCalledWith(null)
  })

  it('closes the menu when the block is clicked a second time', async () => {
    const { user } = setup()

    await user.click(todoBlock())
    await user.click(todoBlock())

    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('closes the menu on Escape', async () => {
    const { user } = setup()
    await user.click(todoBlock())

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('keeps the menu open for other keys', async () => {
    const { user } = setup()
    await user.click(todoBlock())

    await user.keyboard('a')

    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('closes the menu when the user clicks outside it', async () => {
    const { user } = setup()
    await user.click(todoBlock())

    fireEvent.mouseDown(document.body)

    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('keeps the menu open when the user presses the mouse inside it', async () => {
    const { user } = setup()
    await user.click(todoBlock())

    fireEvent.mouseDown(screen.getByRole('listbox'))

    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('creates a note when the sticky note block is clicked', async () => {
    const { user, onCreateNote } = setup()

    await user.click(screen.getByRole('button', { name: 'Draggable Sticky Note block' }))

    expect(onCreateNote).toHaveBeenCalledTimes(1)
  })

  it('drags the sticky note block as a note', () => {
    setup()
    const block = screen.getByRole('button', { name: 'Draggable Sticky Note block' })
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' }

    const event = createEvent.dragStart(block)
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
    fireEvent(block, event)

    expect(dataTransfer.setData).toHaveBeenCalledWith('application/sticky-note', 'Sticky Note')
  })

  it('creates a flow chart when its block is clicked', async () => {
    const { user, onCreateFlowChart } = setup()

    await user.click(screen.getByRole('button', { name: 'Draggable Flow Chart block' }))

    expect(onCreateFlowChart).toHaveBeenCalledTimes(1)
  })

  it('drags the flow chart block as a flow chart', () => {
    setup()
    const block = screen.getByRole('button', { name: 'Draggable Flow Chart block' })
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' }

    const event = createEvent.dragStart(block)
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
    fireEvent(block, event)

    expect(dataTransfer.setData).toHaveBeenCalledWith('application/flow-chart', 'Flow Chart')
  })
})
