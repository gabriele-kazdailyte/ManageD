import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { AssetSnapshot } from '../api/assets'
import FlowChartAsset from './FlowChartAsset'
import { render } from '../test/render'

const asset: AssetSnapshot = {
  id: 'chart-1',
  title: 'Flow Chart',
  templateType: 'FlowChart',
  x: 0,
  y: 0,
  sizeX: 0,
  sizeY: 0,
  zPos: 0,
  items: [],
  noteContent: '',
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('opens a maximized editor, adds shapes, and saves edited labels', async () => {
  vi.useFakeTimers()
  const onUpdate = vi.fn()
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)

  expect(screen.getByLabelText('Blank flow chart')).toBeTruthy()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })
  expect(onUpdate).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  expect(screen.getByRole('dialog')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))
  expect(screen.getByRole('button', { name: 'rectangle shape' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Shape text'), { target: { value: 'Start here' } })

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })

  expect(onUpdate).toHaveBeenCalledWith(asset, {
    noteContent: expect.stringContaining('"text":"Start here"'),
  })
})

it('opens immediately when created from the flowchart toolbar', async () => {
  const onEditorOpened = vi.fn()
  render(
    <FlowChartAsset
      asset={asset}
      isDeleting={false}
      onDelete={() => {}}
      onUpdate={() => {}}
      openOnMount
      onEditorOpened={onEditorOpened}
    />,
  )

  expect(screen.getByRole('dialog')).toBeTruthy()
  await waitFor(() => expect(onEditorOpened).toHaveBeenCalledExactlyOnceWith(asset.id))
})

it("shows another user's update after a local save", async () => {
  vi.useFakeTimers()
  const onUpdate = vi.fn()
  const { rerender } = render(
    <FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))
  fireEvent.change(screen.getByLabelText('Shape text'), { target: { value: 'My saved edit' } })

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })

  expect(onUpdate).toHaveBeenCalledWith(asset, {
    noteContent: expect.stringContaining('"text":"My saved edit"'),
  })

  rerender(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)
  expect(within(screen.getByRole('img', { name: 'Flow chart diagram preview' })).getByText('My saved edit')).toBeTruthy()

  const anotherUserUpdate: AssetSnapshot = {
    ...asset,
    noteContent: JSON.stringify({
      shapes: [{ id: 'other', type: 'rectangle', text: "Another user's update", x: 100, y: 120 }],
      lines: [],
    }),
  }
  rerender(
    <FlowChartAsset asset={anotherUserUpdate} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />,
  )

  const preview = screen.getByRole('img', { name: 'Flow chart diagram preview' })
  expect(preview.textContent).toContain("Another user's")
  expect(preview.textContent).toContain('update')
  expect(within(preview).queryByText('My saved edit')).toBeNull()
})

it('saves the latest diagram when unmounted before the debounce completes', () => {
  vi.useFakeTimers()
  const onUpdate = vi.fn()
  const { unmount } = render(
    <FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))
  unmount()

  expect(onUpdate).toHaveBeenCalledExactlyOnceWith(asset, {
    noteContent: expect.stringContaining('"shapes"'),
  })
})

it('changes and saves the selected shape text size while keeping it within the shape', async () => {
  vi.useFakeTimers()
  const onUpdate = vi.fn()
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))

  fireEvent.change(screen.getByLabelText('Shape text'), { target: { value: 'OK' } })
  fireEvent.change(screen.getByLabelText('Text size in pixels'), { target: { value: '32' } })

  expect(screen.getByText('32px')).toBeTruthy()
  expect((screen.getByLabelText('Text size') as HTMLInputElement).value).toBe('32')
  expect(document.querySelector('.flow-editor__shape text')?.getAttribute('font-size')).toBe('32')

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })

  expect(onUpdate).toHaveBeenCalledWith(asset, {
    noteContent: expect.stringContaining('"fontSize":32'),
  })
})

it('colors the selected shape and its text, then saves both colors', async () => {
  vi.useFakeTimers()
  const onUpdate = vi.fn()
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))

  fireEvent.change(screen.getByLabelText('Shape fill colour'), { target: { value: '#facc15' } })
  fireEvent.change(screen.getByLabelText('Shape text colour'), { target: { value: '#dc2626' } })

  const shape = document.querySelector('.flow-editor__shape')!
  expect(shape.querySelector('rect')?.getAttribute('style')).toContain('fill: rgb(250, 204, 21)')
  expect(shape.querySelector('text')?.getAttribute('style')).toContain('fill: rgb(220, 38, 38)')

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })

  expect(onUpdate).toHaveBeenCalledWith(asset, {
    noteContent: expect.stringContaining('"fillColor":"#facc15"'),
  })
  expect(onUpdate).toHaveBeenCalledWith(asset, {
    noteContent: expect.stringContaining('"textColor":"#dc2626"'),
  })
})

it('shows saved shapes and connections in the workspace card preview', () => {
  const savedAsset: AssetSnapshot = {
    ...asset,
    noteContent: JSON.stringify({
      shapes: [
        { id: 'start', type: 'rectangle', text: 'Start', x: 100, y: 120 },
        { id: 'finish', type: 'oval', text: 'Finish', x: 420, y: 120 },
      ],
      lines: [{ id: 'connection', from: 'start', to: 'finish', startArrow: false, endArrow: true, style: 'solid' }],
    }),
  }
  render(<FlowChartAsset asset={savedAsset} isDeleting={false} onDelete={() => {}} onUpdate={() => {}} />)

  const preview = screen.getByRole('img', { name: 'Flow chart diagram preview' })
  expect(preview.querySelectorAll('.flow-chart__preview-shape')).toHaveLength(2)
  expect(preview.querySelectorAll('.flow-chart__preview-line')).toHaveLength(1)
  expect(screen.queryByLabelText('Blank flow chart')).toBeNull()
})

it('uses saved fill and text colors in the board preview', () => {
  const savedAsset: AssetSnapshot = {
    ...asset,
    noteContent: JSON.stringify({
      shapes: [{
        id: 'start',
        type: 'rectangle',
        text: 'Start',
        x: 100,
        y: 120,
        fillColor: '#facc15',
        textColor: '#dc2626',
      }],
      lines: [],
    }),
  }
  render(<FlowChartAsset asset={savedAsset} isDeleting={false} onDelete={() => {}} onUpdate={() => {}} />)

  const shape = screen.getByRole('img', { name: 'Flow chart diagram preview' }).querySelector('.flow-chart__preview-shape')
  expect(shape?.querySelector('rect')?.getAttribute('style')).toContain('fill: rgb(250, 204, 21)')
  expect(shape?.querySelector('text')?.getAttribute('style')).toContain('fill: rgb(220, 38, 38)')
})

it('connects shapes and exposes line style and arrow-end controls', () => {
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add oval' }))
  fireEvent.click(screen.getByRole('button', { name: 'Connect shapes' }))
  expect(screen.getByRole('button', { name: 'Choose start shape' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'rectangle shape' }))
  expect(screen.getByRole('button', { name: 'Choose destination' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'oval shape' }))
  expect(screen.getByRole('button', { name: 'Connect shapes' })).toBeTruthy()

  const line = screen.getByRole('button', { name: 'Connector line' })
  fireEvent.click(line)

  expect(screen.getByLabelText('Line style')).toBeTruthy()
  expect(screen.getByLabelText('Arrow ends')).toBeTruthy()

  fireEvent.change(screen.getByLabelText('Line style'), { target: { value: 'dashed' } })
  fireEvent.change(screen.getByLabelText('Arrow ends'), { target: { value: 'none' } })
  expect(line.getAttribute('stroke-dasharray')).toBe('12 8')
  expect(line.getAttribute('marker-start')).toBeNull()
  expect(line.getAttribute('marker-end')).toBeNull()
})

it('selects, moves, and deletes shapes using the keyboard', async () => {
  vi.useFakeTimers()
  const savedAsset: AssetSnapshot = {
    ...asset,
    noteContent: JSON.stringify({
      shapes: [
        { id: 'start', type: 'rectangle', text: 'Start', x: 100, y: 120 },
        { id: 'finish', type: 'oval', text: 'Finish', x: 420, y: 120 },
      ],
      lines: [{ id: 'connection', from: 'start', to: 'finish', startArrow: false, endArrow: true, style: 'solid' }],
    }),
  }
  const onUpdate = vi.fn()
  render(<FlowChartAsset asset={savedAsset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

  const startShape = screen.getByRole('button', { name: 'rectangle shape' })
  startShape.focus()
  fireEvent.keyDown(startShape, { key: 'Enter' })
  expect(startShape.getAttribute('aria-pressed')).toBe('true')

  fireEvent.keyDown(startShape, { key: 'ArrowRight' })
  expect(startShape.getAttribute('transform')).toBe('translate(110 120)')

  fireEvent.keyDown(startShape, { key: 'Delete' })
  expect(screen.queryByRole('button', { name: 'rectangle shape' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Connector line' })).toBeNull()

  const finishShape = screen.getByRole('button', { name: 'oval shape' })
  finishShape.focus()
  fireEvent.keyDown(finishShape, { key: 'Backspace' })
  expect(screen.queryByRole('button', { name: 'oval shape' })).toBeNull()

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })

  const savedDiagram = JSON.parse(onUpdate.mock.calls[0][1].noteContent)
  expect(savedDiagram.shapes).toEqual([])
  expect(savedDiagram.lines).toEqual([])
})

it('resizes a selected shape and wraps and shrinks its text to fit', async () => {
  vi.useFakeTimers()
  const onUpdate = vi.fn()
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))

  const canvas = document.querySelector<SVGSVGElement>('.flow-editor__canvas')!
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 1200,
    bottom: 720,
    width: 1200,
    height: 720,
    toJSON: () => ({}),
  })

  const resizeHandle = screen.getByRole('button', { name: 'Resize rectangle shape' })
  fireEvent.pointerDown(resizeHandle, { pointerId: 1, clientX: 540, clientY: 260 })
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 600, clientY: 300 })
  fireEvent.pointerUp(canvas, { pointerId: 1 })

  fireEvent.change(screen.getByLabelText('Shape text'), {
    target: { value: 'A long label that should wrap and shrink to fit inside the rectangle' },
  })
  const label = canvas.querySelector('.flow-editor__shape text')
  expect(label?.querySelectorAll('tspan').length).toBeGreaterThan(1)
  expect(Number(label?.getAttribute('font-size'))).toBeLessThan(16)

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })
  expect(onUpdate).toHaveBeenCalledWith(asset, {
    noteContent: expect.stringContaining('"width":240'),
  })
})

it('loads saved shape dimensions and removes connected lines when a shape is deleted', async () => {
  vi.useFakeTimers()
  const savedAsset: AssetSnapshot = {
    ...asset,
    noteContent: JSON.stringify({
      shapes: [
        { id: 'start', type: 'rectangle', text: 'Start', x: 100, y: 120, width: 240, height: 120 },
        { id: 'finish', type: 'oval', text: 'Finish', x: 420, y: 120 },
      ],
      lines: [{ id: 'connection', from: 'start', to: 'finish', startArrow: false, endArrow: true, style: 'solid' }],
    }),
  }
  const onUpdate = vi.fn()
  render(<FlowChartAsset asset={savedAsset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  const startShape = screen.getByRole('button', { name: 'rectangle shape' })
  expect(startShape.querySelector('rect')?.getAttribute('width')).toBe('240')
  expect(screen.getByRole('button', { name: 'Connector line' })).toBeTruthy()

  fireEvent.click(startShape)
  fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }))
  expect(screen.queryByRole('button', { name: 'rectangle shape' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Connector line' })).toBeNull()

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })

  const savedDiagram = JSON.parse(onUpdate.mock.calls[0][1].noteContent)
  expect(savedDiagram.shapes.map((shape: { id: string }) => shape.id)).toEqual(['finish'])
  expect(savedDiagram.lines).toEqual([])
})

it('moves a shape and saves its new position', async () => {
  vi.useFakeTimers()
  const onUpdate = vi.fn()
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={onUpdate} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))

  const canvas = document.querySelector<SVGSVGElement>('.flow-editor__canvas')!
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 1200,
    bottom: 720,
    width: 1200,
    height: 720,
    toJSON: () => ({}),
  })

  const shape = screen.getByRole('button', { name: 'rectangle shape' })
  fireEvent.pointerDown(shape, { pointerId: 1, clientX: 370, clientY: 190 })
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 410, clientY: 230 })
  fireEvent.pointerUp(canvas, { pointerId: 1 })

  await act(async () => {
    await vi.advanceTimersByTimeAsync(450)
  })

  const savedDiagram = JSON.parse(onUpdate.mock.calls[0][1].noteContent)
  expect(savedDiagram.shapes[0].x).toBeCloseTo(400)
  expect(savedDiagram.shapes[0].y).toBeCloseTo(220)
})

it('offers text colours as dots, marks the current one, and can go back to the default', () => {
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add square / rectangle' }))

  const swatches = within(screen.getByRole('group', { name: 'Text colour' })).getAllByRole('button')
  expect(swatches.length).toBeGreaterThanOrEqual(9)
  expect(screen.getByRole('button', { name: 'Use default text colour' }).getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(screen.getByRole('button', { name: 'Text colour #8e211a' }))
  expect(screen.getByRole('button', { name: 'Text colour #8e211a' }).getAttribute('aria-pressed')).toBe('true')
  expect(document.querySelector<SVGTextElement>('.flow-editor__shape text')?.style.fill).toBe('rgb(142, 33, 26)')

  fireEvent.click(screen.getByRole('button', { name: 'Use default text colour' }))
  expect(screen.getByRole('button', { name: 'Text colour #8e211a' }).getAttribute('aria-pressed')).toBe('false')
})

it('zooms the card preview and the editor to the content of a saved chart', () => {
  const savedAsset: AssetSnapshot = {
    ...asset,
    noteContent: JSON.stringify({
      shapes: [
        { id: 'a', type: 'rectangle', text: 'A', x: 500, y: 300 },
        { id: 'b', type: 'oval', text: 'B', x: 700, y: 300 },
      ],
      lines: [],
    }),
  }
  render(<FlowChartAsset asset={savedAsset} isDeleting={false} onDelete={() => {}} onUpdate={() => {}} />)

  const box = (svg: Element | null) => svg?.getAttribute('viewBox')?.split(' ').map(Number) ?? []
  const [, , previewWidth] = box(screen.getByRole('img', { name: 'Flow chart diagram preview' }))
  expect(previewWidth).toBeLessThan(1200)

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  const [x, , width] = box(document.querySelector('.flow-editor__canvas'))
  expect(width).toBeLessThan(1200)
  expect(x).toBeLessThanOrEqual(500)
  expect(x + width).toBeGreaterThanOrEqual(850)
})

it('opens an empty chart on the whole canvas', () => {
  render(<FlowChartAsset asset={asset} isDeleting={false} onDelete={() => {}} onUpdate={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  expect(document.querySelector('.flow-editor__canvas')?.getAttribute('viewBox')).toBe('0 0 1200 720')
})
