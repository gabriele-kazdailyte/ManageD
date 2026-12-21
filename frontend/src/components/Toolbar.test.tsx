import { cleanup, createEvent, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '../test/render'
import Toolbar from './Toolbar'

const presets = [
  { name: 'Daily standup', itemCount: 4 },
  { name: 'Groceries', itemCount: 6 },
]

function setup(selectedPreset: string | null = null, blockLabel = 'Todo List') {
  const onPresetChange = vi.fn()
  const onCreateAsset = vi.fn()
  const user = userEvent.setup()
  render(
    <Toolbar
      presets={presets}
      selectedPreset={selectedPreset}
      onPresetChange={onPresetChange}
      onCreateAsset={onCreateAsset}
      blockLabel={blockLabel}
    />,
  )
  return { onPresetChange, onCreateAsset, user }
}

const todoTool = (label = 'Todo List') => screen.getByRole('button', { name: `Draggable ${label} block` })
const noteTool = () => screen.getByRole('button', { name: 'Draggable Sticky Note block' })

afterEach(cleanup)

describe('Toolbar', () => {
  it('shows todo list, sticky note, and flow chart blocks', () => {
    setup()
    expect(todoTool()).toBeTruthy()
    expect(noteTool()).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Draggable Flow Chart block' })).toBeTruthy()
  })

  it('names the list block after its card type when no label is given', () => {
    render(<Toolbar presets={presets} selectedPreset={null} onPresetChange={vi.fn()} onCreateAsset={vi.fn()} />)
    expect(todoTool('Todo List')).toBeTruthy()
  })

  it('uses the label it is given for the list block', () => {
    setup(null, 'Checklist')
    expect(todoTool('Checklist')).toBeTruthy()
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

  it('reports null when Empty list is chosen', async () => {
    const { onPresetChange, user } = setup('Groceries')
    await user.click(todoTool())
    await user.click(await screen.findByRole('menuitem', { name: 'Empty list' }))
    expect(onPresetChange).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('creates a note when the sticky note block is clicked', async () => {
    const { user, onCreateAsset } = setup()
    await user.click(noteTool())
    expect(onCreateAsset).toHaveBeenCalledWith(expect.objectContaining({ templateType: 'Note' }))
  })

  it('drags each tool with its own type', () => {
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

  it('creates a flow chart when its block is clicked', async () => {
    const { user, onCreateAsset } = setup()
    await user.click(screen.getByRole('button', { name: 'Draggable Flow Chart block' }))
    expect(onCreateAsset).toHaveBeenCalledWith(expect.objectContaining({ templateType: 'FlowChart' }))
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
