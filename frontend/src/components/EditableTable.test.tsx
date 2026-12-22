import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EditableTableData } from './editableTableModel'
import { render } from '../test/render'
import EditableTable from './EditableTable'

const table: EditableTableData = {
  columns: [{ id: 'c1', name: 'Column 1' }],
  rows: [
    { id: 'r1', title: 'Row 1', cells: { c1: 'Alpha' } },
  ],
  fontSize: 12,
}

afterEach(cleanup)

describe('EditableTable', () => {
  it('renders and handles table actions', async () => {
    const user = userEvent.setup()
    const onAddColumn = vi.fn()
    const onDeleteColumn = vi.fn()
    const onUpdateColumnName = vi.fn()
    const onAddRow = vi.fn()
    const onDeleteRow = vi.fn()
    const onUpdateRowTitle = vi.fn()
    const onUpdateCell = vi.fn()
    const onFontSizeChange = vi.fn()

    render(
      <EditableTable
        table={table}
        formatting={{ onFontSizeChange }}
        structure={{
          onAddColumn,
          onDeleteColumn,
          onAddRow,
          onDeleteRow,
        }}
        columns={{
          onUpdateColumnName,
          onUpdateCell,
        }}
        rows={{ onUpdateRowTitle }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Add column' }))
    await user.click(screen.getByRole('button', { name: 'Add row' }))
    expect(onAddColumn).toHaveBeenCalledOnce()
    expect(onAddRow).toHaveBeenCalledOnce()

    await user.clear(screen.getByRole('textbox', { name: 'Column name Column 1' }))
    await user.type(screen.getByRole('textbox', { name: 'Column name Column 1' }), 'Name')
    expect(onUpdateColumnName).toHaveBeenCalled()

    await user.clear(screen.getByRole('textbox', { name: 'Name for row 1' }))
    await user.type(screen.getByRole('textbox', { name: 'Name for row 1' }), 'First')
    expect(onUpdateRowTitle).toHaveBeenCalled()

    await user.clear(screen.getByRole('textbox', { name: 'Column 1, row 1' }))
    await user.type(screen.getByRole('textbox', { name: 'Column 1, row 1' }), 'Beta')
    expect(onUpdateCell).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Delete Column 1 column' }))
    await user.click(screen.getByRole('button', { name: 'Delete row 1' }))
    expect(onDeleteColumn).toHaveBeenCalledWith('c1')
    expect(onDeleteRow).toHaveBeenCalledWith('r1')

    const fontSize = screen.getByRole('spinbutton', { name: 'Table font size in points' })
    await user.clear(fontSize)
    await user.type(fontSize, '16')
    await user.tab()
    expect(onFontSizeChange).toHaveBeenCalledWith(16)
  })

  it('renders an empty table', () => {
    render(
      <EditableTable
        table={{ columns: [], rows: [] }}
        formatting={{}}
        structure={{
          onAddColumn: vi.fn(),
          onDeleteColumn: vi.fn(),
          onAddRow: vi.fn(),
          onDeleteRow: vi.fn(),
        }}
        columns={{ onUpdateColumnName: vi.fn(), onUpdateCell: vi.fn() }}
        rows={{ onUpdateRowTitle: vi.fn() }}
      />,
    )

    expect(screen.getByRole('button', { name: 'Add column' })).toBeTruthy()
  })
})
