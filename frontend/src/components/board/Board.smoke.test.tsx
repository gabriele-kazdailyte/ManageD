import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import type { AssetSnapshot } from '../../api/assets'
import Board from './Board'
import { assetsToNodes, handleBeforeDelete } from './boardModel'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import type { AssetSnapshot } from '../../api/assets'
import Board from './Board'
import { render } from '../../test/render'

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.DOMMatrixReadOnly = class {
    m22 = 1
    constructor() {}
  } as unknown as typeof DOMMatrixReadOnly
})

afterEach(cleanup)

it('renders cards as nodes', () => {
  render(
    <div style={{ width: 800, height: 600 }}>
      <Board
        workspaceId="w"
        assets={[
          { id: 'a', title: 'Groceries', templateType: 'Todo', x: 10, y: 10, sizeX: 0, sizeY: 0, zPos: 0, items: [], noteContent: '' },
          { id: 'b', title: 'Memo', templateType: 'Note', x: -50, y: 20, sizeX: 0, sizeY: 0, zPos: 0, items: [], noteContent: 'hi' },
        ]}
        isLoading={false}
        error={null}
        deletingIds={new Set()}
        onDrop={() => {}}
        onDelete={() => {}}
        onUpdate={() => {}}
      />
    </div>,
  )
  expect(screen.getByText('Groceries')).toBeTruthy()
  expect(screen.getByText('Memo')).toBeTruthy()
})

it('brings a card to front when it is clicked, but not when its × is clicked', () => {
  const onUpdate = vi.fn()
  const onDelete = vi.fn()
  const lower: AssetSnapshot = { id: 'a', title: 'Groceries', templateType: 'Todo', x: 10, y: 10, sizeX: 0, sizeY: 0, zPos: 0, items: [], noteContent: '' }
  const upper: AssetSnapshot = { ...lower, id: 'b', title: 'Chores', x: 300, zPos: 1 }
  render(
    <div style={{ width: 800, height: 600 }}>
      <Board
        workspaceId="w"
        assets={[lower, upper]}
        isLoading={false}
        error={null}
        deletingIds={new Set()}
        onDrop={() => {}}
        onDelete={onDelete}
        onUpdate={onUpdate}
      />
    </div>,
  )

  fireEvent.click(screen.getByLabelText('Delete Groceries'))
  expect(onUpdate).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText('Groceries'))
  expect(onUpdate).toHaveBeenCalledExactlyOnceWith(lower, { zPos: 2 })
})

it('blocks board deletion while a modal editor is open and allows it otherwise', () => {
  const onDelete = vi.fn()
  const chart: AssetSnapshot = {
    id: 'chart',
    title: 'Flow Chart',
    templateType: 'FlowChart',
    x: 10,
    y: 10,
    sizeX: 0,
    sizeY: 0,
    zPos: 0,
    items: [],
    noteContent: '',
  }
  const [node] = assetsToNodes([chart], new Set())
  const { rerender } = render(<section aria-modal="true" />)

  expect(handleBeforeDelete([node], onDelete)).toBe(false)
  expect(onDelete).not.toHaveBeenCalled()

  rerender(<section />)
  expect(handleBeforeDelete([node], onDelete)).toBe(false)
  expect(onDelete).toHaveBeenCalledExactlyOnceWith(chart)
})

it('opens a flowchart editor requested by the board after creation', async () => {
  const chart: AssetSnapshot = {
    id: 'chart',
    title: 'Flow Chart',
    templateType: 'FlowChart',
    x: 10,
    y: 10,
    sizeX: 0,
    sizeY: 0,
    zPos: 0,
    items: [],
    noteContent: '',
  }
  const onEditorOpened = vi.fn()
  render(
    <div style={{ width: 800, height: 600 }}>
      <Board
        workspaceId="w"
        assets={[chart]}
        isLoading={false}
        error={null}
        deletingIds={new Set()}
        onDrop={() => {}}
        onDelete={() => {}}
        onUpdate={() => {}}
        openEditorAssetId={chart.id}
        onEditorOpened={onEditorOpened}
      />
    </div>,
  )

  expect(screen.getByRole('dialog')).toBeTruthy()
  await waitFor(() => expect(onEditorOpened).toHaveBeenCalledExactlyOnceWith(chart.id))
})
