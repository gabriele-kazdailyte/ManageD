import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TodoList from './TodoList'

afterEach(cleanup)

describe('TodoList block', () => {
  it('shows the label and the hint', () => {
    render(<TodoList label="Todo List" hint="Daily standup" />)

    const block = screen.getByRole('button', { name: 'Draggable Todo List block' })
    expect(block.textContent).toContain('Todo List')
    expect(block.textContent).toContain('Daily standup')
  })

  it('shows no hint by default', () => {
    render(<TodoList label="Todo List" />)

    expect(document.querySelector('.draggable-block__hint')).toBeNull()
  })

  it('puts its label in the drag data under the given type', () => {
    render(<TodoList label="Sticky Note" type="application/sticky-note" />)
    const block = screen.getByRole('button', { name: 'Draggable Sticky Note block' })
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' }

    const event = createEvent.dragStart(block)
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
    fireEvent(block, event)

    expect(dataTransfer.setData).toHaveBeenCalledWith('application/sticky-note', 'Sticky Note')
    expect(dataTransfer.effectAllowed).toBe('copy')
  })

  it('uses the todo list type when none is given', () => {
    render(<TodoList label="Todo List" />)
    const block = screen.getByRole('button', { name: 'Draggable Todo List block' })
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' }

    const event = createEvent.dragStart(block)
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
    fireEvent(block, event)

    expect(dataTransfer.setData).toHaveBeenCalledWith('application/todo-list', 'Todo List')
  })

  it('calls onClick when it is clicked', async () => {
    const onClick = vi.fn()
    render(<TodoList label="Todo List" onClick={onClick} />)

    await userEvent.click(screen.getByRole('button', { name: 'Draggable Todo List block' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.each(['{Enter}', ' '])('calls onClick for the key %j', async (key) => {
    const onClick = vi.fn()
    render(<TodoList label="Todo List" onClick={onClick} />)

    screen.getByRole('button', { name: 'Draggable Todo List block' }).focus()
    await userEvent.keyboard(key)

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('ignores other keys', async () => {
    const onClick = vi.fn()
    render(<TodoList label="Todo List" onClick={onClick} />)

    screen.getByRole('button', { name: 'Draggable Todo List block' }).focus()
    await userEvent.keyboard('a')

    expect(onClick).not.toHaveBeenCalled()
  })

  it('leaves key presses alone when there is no onClick', () => {
    render(<TodoList label="Todo List" />)
    const block = screen.getByRole('button', { name: 'Draggable Todo List block' })

    expect(fireEvent.keyDown(block, { key: 'Enter' })).toBe(true)
  })

  it.each(['Enter', ' '])('stops the browser default for the key %j', (key) => {
    render(<TodoList label="Todo List" onClick={vi.fn()} />)
    const block = screen.getByRole('button', { name: 'Draggable Todo List block' })

    expect(fireEvent.keyDown(block, { key })).toBe(false)
  })
})
