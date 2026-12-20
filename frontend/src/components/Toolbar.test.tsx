import { cleanup, createEvent, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '../test/render'
import Toolbar from './Toolbar'

const presets = [
  { name: 'Daily standup', itemCount: 4 },
  { name: 'Groceries', itemCount: 6 },
]

function setup(selectedPreset: string | null = null) {
  const onPresetChange = vi.fn()
  const onCreateNote = vi.fn()
  const user = userEvent.setup()
  render(<Toolbar presets={presets} selectedPreset={selectedPreset} onPresetChange={onPresetChange} onCreateNote={onCreateNote} />)
  return { onPresetChange, onCreateNote, user }
}

const todoTool = () => screen.getByRole('button', { name: 'Draggable Todo List block' })
const noteTool = () => screen.getByRole('button', { name: 'Draggable Sticky Note block' })

afterEach(cleanup)

describe('Toolbar', () => {
  it('has a todo list tool and a sticky note tool', () => {
    setup()

    expect(todoTool()).toBeTruthy()
    expect(noteTool()).toBeTruthy()
  })

  it('starts with the preset menu closed', () => {
    setup()

    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('lists the empty option and every preset with its item count', async () => {
    const { user } = setup()

    await user.click(todoTool())

    const items = screen.getAllByRole('menuitem').map((item) => item.textContent)
    expect(items).toEqual(['Empty list', 'Daily standup (4)', 'Groceries (6)'])
  })

  it('reports the chosen preset', async () => {
    const { onPresetChange, user } = setup()
    await user.click(todoTool())

    await user.click(await screen.findByRole('menuitem', { name: 'Groceries (6)' }))

    expect(onPresetChange).toHaveBeenCalledExactlyOnceWith('Groceries')
  })

  it('reports null when "Empty list" is chosen', async () => {
    const { onPresetChange, user } = setup('Groceries')
    await user.click(todoTool())

    await user.click(await screen.findByRole('menuitem', { name: 'Empty list' }))

    expect(onPresetChange).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('closes the menu on Escape', async () => {
    const { user } = setup()
    await user.click(todoTool())
    expect(screen.getByRole('menu')).toBeTruthy()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('creates a note when the sticky note tool is clicked', async () => {
    const { onCreateNote, user } = setup()

    await user.click(noteTool())

    expect(onCreateNote).toHaveBeenCalledTimes(1)
  })

  it('drags each tool with its own type, so the board knows what to create', () => {
    setup()
    const dragData = (tool: HTMLElement) => {
      const setData = vi.fn()
      const event = createEvent.dragStart(tool)
      Object.defineProperty(event, 'dataTransfer', { value: { setData, effectAllowed: '' } })
      fireEvent(tool, event)
      return setData
    }

    expect(dragData(todoTool())).toHaveBeenCalledWith('application/todo-list', 'Todo List')
    expect(dragData(noteTool())).toHaveBeenCalledWith('application/sticky-note', 'Sticky Note')
  })
})
