import { cleanup, createEvent, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AssetSnapshot } from '../../api/assets'
import { render } from '../../test/render'
import Board from './Board'

beforeAll(() => {
  globalThis.DOMMatrixReadOnly = class {
    m22 = 1
  } as unknown as typeof DOMMatrixReadOnly
})

afterEach(cleanup)

const card: AssetSnapshot = {
  id: 'a1',
  title: 'Groceries',
  templateType: 'Todo',
  x: 10,
  y: 10,
  sizeX: 0,
  sizeY: 0,
  zPos: 0,
  items: [],
  noteContent: '',
}

function renderBoard(overrides: { assets?: AssetSnapshot[]; error?: string | null; isLoading?: boolean } = {}) {
  const onDrop = vi.fn()
  render(
    <Board
      workspaceId="w"
      assets={overrides.assets ?? []}
      isLoading={overrides.isLoading ?? false}
      error={overrides.error ?? null}
      emptyState={<p>Your board is empty</p>}
      deletingIds={new Set<string>()}
      onDrop={onDrop}
      onDelete={() => {}}
      onUpdate={() => {}}
    />,
  )
  return { onDrop }
}

describe('the empty board', () => {
  it('shows the empty state when there are no cards and nothing went wrong', () => {
    renderBoard()

    expect(screen.getByText('Your board is empty')).toBeTruthy()
  })

  it('does not show it while the board is loading', () => {
    renderBoard({ isLoading: true })

    expect(screen.queryByText('Your board is empty')).toBeNull()
  })

  it('does not show it when something went wrong, so a board that failed to load does not look empty', () => {
    renderBoard({ error: 'You are not a member of this workspace.' })

    expect(screen.queryByText('Your board is empty')).toBeNull()
    expect(screen.getByRole('alert').textContent).toBe('You are not a member of this workspace.')
  })

  it('does not show it when there are cards', () => {
    renderBoard({ assets: [card] })

    expect(screen.queryByText('Your board is empty')).toBeNull()
  })

  it('lets a card be dropped onto the empty state, since it sits inside the board', () => {
    const { onDrop } = renderBoard()
    const box = screen.getByText('Your board is empty')

    const event = createEvent.drop(box)
    Object.defineProperty(event, 'dataTransfer', { value: { getData: () => 'Todo List' } })
    fireEvent(box, event)

    expect(onDrop).toHaveBeenCalledTimes(1)
  })
})

describe('a card type this version does not know', () => {
  it('is drawn as the first registered card, with its title and drag handle', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderBoard({ assets: [{ ...card, title: 'From a newer version', templateType: 'Kanban' as AssetSnapshot['templateType'] }] })

    const title = screen.getByText('From a newer version')
    expect(title.closest('.asset-drag-handle')).not.toBeNull()
    warn.mockRestore()
  })
})
