import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { AssetSnapshot } from '../api/assets'
import FlowChartAsset from './FlowChartAsset'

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
