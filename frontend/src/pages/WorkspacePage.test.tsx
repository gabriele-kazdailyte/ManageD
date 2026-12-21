import { HubConnectionState } from '@microsoft/signalr'
import { act, cleanup, createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPresets, type AssetSnapshot } from '../api/assets'
import { createWorkspaceConnection, type Viewer } from '../api/hub'
import { setSessionEndedHandler } from '../api/session'
import { UserContext } from '../context/UserContext'
import { ViewContext, type WorkspaceView } from '../context/ViewContext'
import WorkspacePage from './WorkspacePage'
import { render } from '../test/render'

vi.mock('../api/hub', async (importActual) => ({
  ...(await importActual<typeof import('../api/hub')>()),
  createWorkspaceConnection: vi.fn(),
}))
vi.mock('../api/assets', async (importActual) => ({
  ...(await importActual<typeof import('../api/assets')>()),
  loadPresets: vi.fn(),
}))
vi.mock('../api/workspaces', () => ({ listMembers: vi.fn().mockResolvedValue([]), addMember: vi.fn() }))

const alice: Viewer = { userId: 'alice', displayName: 'Alice' }
const bob: Viewer = { userId: 'bob', displayName: 'Bob' }

function card(id: string, title: string, change: Partial<AssetSnapshot> = {}): AssetSnapshot {
  return { id, title, templateType: 'Todo', x: 10, y: 10, sizeX: 0, sizeY: 0, zPos: 0, items: [], noteContent: '', ...change }
}

const groceries = card('a', 'Groceries', {
  items: [{ id: 'milk', text: 'Milk', isDone: false, order: 0, deadlineDate: null, completedDate: null }],
})
const chores = card('b', 'Chores', { x: 400 })

function fakeConnection() {
  const handlers = new Map<string, (payload: unknown) => void>()
  const lifecycle = { reconnecting: () => {}, reconnected: () => {}, close: () => {} }
  const server = {
    joined: { assets: [groceries, chores], viewers: [alice] },
    errors: new Map<string, unknown>(),
  }
  const connection = {
    state: HubConnectionState.Connected,
    start: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn().mockResolvedValue(undefined),
    invoke: vi.fn(async (method: string, ...args: unknown[]): Promise<unknown> => {
      if (server.errors.has(method)) {
        throw server.errors.get(method)
      }
      return method === 'JoinWorkspace' ? server.joined : args[0]
    }),
    on: (event: string, handler: (payload: unknown) => void) => handlers.set(event, handler),
    onreconnecting: (handler: () => void) => { lifecycle.reconnecting = handler },
    onreconnected: (handler: () => void) => { lifecycle.reconnected = handler },
    onclose: (handler: () => void) => { lifecycle.close = handler },
  }
  const emit = (event: string, payload: unknown) => act(async () => handlers.get(event)?.(payload))
  const change = (event: keyof typeof lifecycle) => act(async () => lifecycle[event]())
  return { connection, server, emit, change }
}

let hub: ReturnType<typeof fakeConnection>

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.DOMMatrixReadOnly = class {
    m22 = 1
  } as unknown as typeof DOMMatrixReadOnly
})

beforeEach(() => {
  hub = fakeConnection()
  vi.mocked(createWorkspaceConnection).mockReturnValue(
    hub.connection as unknown as ReturnType<typeof createWorkspaceConnection>,
  )
  vi.mocked(loadPresets).mockResolvedValue([{ name: 'Sprint', itemCount: 3 }])
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

// Stands in for the sidebar, which owns the Board / Calendar switch.
function ViewSwitch({ children }: { children: ReactNode }) {
  const [view, setView] = useState<WorkspaceView>('board')

  return (
    <ViewContext.Provider value={{ view, setView }}>
      {(['board', 'calendar'] as const).map((value) => (
        <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
          {value === 'board' ? 'Board' : 'Calendar'}
        </button>
      ))}
      {children}
    </ViewContext.Provider>
  )
}

function renderPage() {
  return render(
    <UserContext.Provider value={{ identity: { ...alice, username: 'alice' }, logout: async () => {} }}>
      <MemoryRouter initialEntries={['/workspaces/w1']}>
        <Routes>
          <Route
            path="/workspaces/:workspaceId"
            element={
              <ViewSwitch>
                <WorkspacePage />
              </ViewSwitch>
            }
          />
        </Routes>
      </MemoryRouter>
    </UserContext.Provider>,
  )
}

async function openPage() {
  const view = renderPage()
  await screen.findByText('Groceries')
  return { ...view, user: userEvent.setup() }
}

const requestDelete = (title: string) => fireEvent.click(screen.getByLabelText(`Delete ${title}`))
const dialog = () => screen.getByRole('dialog')
const dialogButton = (name: string) => within(dialog()).getByRole<HTMLButtonElement>('button', { name })
const calls = (method: string) => hub.connection.invoke.mock.calls.filter(([name]) => name === method)

function drop(data: Record<string, string>) {
  const board = document.querySelector('.react-flow')!
  const event = createEvent.drop(board)
  Object.defineProperty(event, 'dataTransfer', { value: { getData: (type: string) => data[type] ?? '' } })
  fireEvent(board, event)
}

describe('loading and connection', () => {
  it('joins the workspace as the current user and shows its cards', async () => {
    await openPage()

    // The server takes the user from the session cookie, so only the workspace is sent.
    expect(hub.connection.invoke).toHaveBeenCalledWith('JoinWorkspace', 'w1')
    expect(screen.getByText('Chores')).toBeTruthy()
    expect(screen.queryByText('Loading…')).toBeNull()
  })

  it('shows an error when the server cannot be reached', async () => {
    hub.connection.start.mockRejectedValue(new Error('offline'))
    renderPage()

    expect((await screen.findByRole('alert')).textContent).toBe('Could not connect to the server.')
  })

  it('reports an ended session when the hub refuses the connection with a 401', async () => {
    const sessionEnded = vi.fn()
    setSessionEndedHandler(sessionEnded)
    hub.connection.start.mockRejectedValue(
      new Error("Failed to complete negotiation with the server: Error: Unauthorized: Status code '401'"),
    )

    try {
      renderPage()

      await waitFor(() => expect(sessionEnded).toHaveBeenCalledTimes(1))
      expect(screen.queryByText('Could not connect to the server.')).toBeNull()
    } finally {
      setSessionEndedHandler(null)
    }
  })

  it('shows why joining was refused', async () => {
    hub.server.errors.set('JoinWorkspace', new Error('Failed. HubException: You are not a member of this workspace.'))
    renderPage()

    expect((await screen.findByRole('alert')).textContent).toBe('You are not a member of this workspace.')
    // A board that failed to load must not look like an empty one.
    expect(screen.queryByText('Your board is empty')).toBeNull()
  })

  it('reports a lost connection and joins again after reconnecting', async () => {
    await openPage()

    await hub.change('reconnecting')
    expect(screen.getByRole('alert').textContent).toContain('Reconnecting')

    await hub.change('reconnected')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(calls('JoinWorkspace')).toHaveLength(2)

    await hub.change('close')
    expect(screen.getByRole('alert').textContent).toContain('Disconnected from the server.')
  })

  it('shows the reconnecting spinner only for the connection message, not for other errors', async () => {
    await openPage()

    await hub.change('reconnecting')
    expect(screen.getByRole('alert').className).toContain('status-banner--warn')

    hub.connection.state = HubConnectionState.Reconnecting
    drop({ 'application/todo-list': 'Todo List' })

    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Not connected to the server.'))
    expect(screen.getByRole('alert').className).toContain('status-banner--error')
  })

  it('closes the connection when the page is left', async () => {
    const { unmount } = await openPage()

    unmount()

    expect(hub.connection.stop).toHaveBeenCalledTimes(1)
  })
})

describe('changes from other people', () => {
  it('shows cards being created, renamed and deleted', async () => {
    await openPage()

    await hub.emit('AssetCreated', { asset: card('c', 'Holiday plan') })
    expect(screen.getByText('Holiday plan')).toBeTruthy()

    await hub.emit('AssetUpdated', { assetId: 'c', delta: { title: 'Trip plan' } })
    expect(screen.getByText('Trip plan')).toBeTruthy()

    await hub.emit('AssetDeleted', { assetId: 'c' })
    expect(screen.queryByText('Trip plan')).toBeNull()
  })

  it('shows who else is online', async () => {
    await openPage()

    await hub.emit('UserJoined', bob)
    expect(screen.getByRole('group', { name: 'Online now: Bob' })).toBeTruthy()

    await hub.emit('UserLeft', { userId: 'bob' })
    expect(screen.queryByRole('group', { name: /Online now/ })).toBeNull()
  })
})

describe('views', () => {
  it('switches between the board and the calendar', async () => {
    const { user } = await openPage()

    await user.click(screen.getByRole('button', { name: 'Calendar' }))
    expect(screen.getByRole('button', { name: 'Calendar' }).getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.react-flow')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Board' }))
    expect(document.querySelector('.react-flow')).toBeTruthy()
    expect(screen.getByText('Groceries')).toBeTruthy()
  })

  it('shows connection problems in the calendar too', async () => {
    const { user } = await openPage()
    await user.click(screen.getByRole('button', { name: 'Calendar' }))
    expect(screen.queryByRole('alert')).toBeNull()

    await hub.change('reconnecting')

    expect(screen.getByRole('alert').textContent).toContain('Reconnecting')
  })
})

describe('empty board', () => {
  async function openEmptyPage() {
    hub.server.joined = { assets: [], viewers: [alice] }
    renderPage()
    await screen.findByText('Your board is empty')
    return userEvent.setup()
  }

  const created = () => [...calls('CreateAssetAt'), ...calls('CreateAsset')]

  it('offers a button for every kind of card', async () => {
    await openEmptyPage()

    expect(screen.getByRole('button', { name: 'Add a todo list' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add a sticky note' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add a flow chart' })).toBeTruthy()
  })

  it('creates a todo list from the selected preset', async () => {
    const user = await openEmptyPage()
    await user.click(screen.getByRole('button', { name: 'Draggable Todo List block' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sprint (3)' }))

    await user.click(screen.getByRole('button', { name: 'Add a todo list' }))

    await waitFor(() => expect(created()).toHaveLength(1))
    expect(created()[0].slice(1, 5)).toEqual(['w1', 'Todo List', 'Todo', 'Sprint'])
  })

  it('creates a flow chart without the preset', async () => {
    const user = await openEmptyPage()
    await user.click(screen.getByRole('button', { name: 'Draggable Todo List block' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sprint (3)' }))

    await user.click(screen.getByRole('button', { name: 'Add a flow chart' }))

    await waitFor(() => expect(created()).toHaveLength(1))
    expect(created()[0].slice(1, 5)).toEqual(['w1', 'Flow Chart', 'FlowChart', null])
  })

  it('shows an error when the card cannot be created', async () => {
    const user = await openEmptyPage()
    hub.server.errors.set('CreateAssetAt', new Error('Failed. HubException: Title is too long.'))
    hub.server.errors.set('CreateAsset', new Error('Failed. HubException: Title is too long.'))

    await user.click(screen.getByRole('button', { name: 'Add a sticky note' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Title is too long.')
  })
})

describe('dropping a block on the board', () => {
  it('creates a todo list from the selected preset', async () => {
    const { user } = await openPage()
    await user.click(screen.getByRole('button', { name: 'Draggable Todo List block' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sprint (3)' }))

    drop({ 'application/todo-list': 'Todo List' })

    await waitFor(() => expect(calls('CreateAssetAt')).toHaveLength(1))
    expect(calls('CreateAssetAt')[0].slice(1, 5)).toEqual(['w1', 'Todo List', 'Todo', 'Sprint'])
  })

  it('creates a sticky note without the preset', async () => {
    const { user } = await openPage()
    await user.click(screen.getByRole('button', { name: 'Draggable Todo List block' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sprint (3)' }))

    drop({ 'application/sticky-note': 'Sticky Note' })

    await waitFor(() => expect(calls('CreateAssetAt')).toHaveLength(1))
    expect(calls('CreateAssetAt')[0].slice(1, 5)).toEqual(['w1', 'Sticky Note', 'Note', null])
  })

  it('ignores anything that is not a block', async () => {
    await openPage()

    drop({ 'text/plain': 'hello' })

    expect(calls('CreateAssetAt')).toHaveLength(0)
  })

  it('shows an error when the card cannot be created', async () => {
    await openPage()
    hub.server.errors.set('CreateAssetAt', new Error('Failed. HubException: Title is too long.'))

    drop({ 'application/todo-list': 'Todo List' })

    expect((await screen.findByRole('alert')).textContent).toBe('Title is too long.')
  })

  it('does not try to create a card while disconnected', async () => {
    await openPage()
    hub.connection.state = HubConnectionState.Disconnected

    drop({ 'application/todo-list': 'Todo List' })

    expect((await screen.findByRole('alert')).textContent).toBe('Not connected to the server.')
    expect(calls('CreateAssetAt')).toHaveLength(0)
  })

  it('still works when the presets cannot be loaded', async () => {
    vi.mocked(loadPresets).mockRejectedValue(new Error('no presets'))
    await openPage()

    drop({ 'application/todo-list': 'Todo List' })

    await waitFor(() => expect(calls('CreateAssetAt')).toHaveLength(1))
  })
})

describe('editing a card', () => {
  it('shows the change at once and sends it', async () => {
    await openPage()

    fireEvent.click(screen.getByLabelText('Mark "Milk" as done'))

    expect(screen.getByLabelText<HTMLInputElement>('Mark "Milk" as done').checked).toBe(true)
    await waitFor(() =>
      expect(calls('UpdateAsset')).toContainEqual([
        'UpdateAsset',
        'a',
        expect.objectContaining({ updated: [expect.objectContaining({ id: 'milk', isDone: true })] }),
      ]),
    )
  })

  it('undoes the change and shows an error when the server rejects it', async () => {
    await openPage()
    hub.server.errors.set('UpdateAsset', new Error('An unexpected error occurred invoking UpdateAsset.'))

    fireEvent.click(screen.getByLabelText('Mark "Milk" as done'))

    expect((await screen.findByRole('alert')).textContent).toBe('Could not save the change.')
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('Mark "Milk" as done').checked).toBe(false))
  })

  it('does not change the card while disconnected', async () => {
    await openPage()
    hub.connection.state = HubConnectionState.Disconnected

    fireEvent.click(screen.getByLabelText('Mark "Milk" as done'))

    expect((await screen.findByRole('alert')).textContent).toBe('Not connected to the server.')
    expect(screen.getByLabelText<HTMLInputElement>('Mark "Milk" as done').checked).toBe(false)
  })
})

describe('deleting a card', () => {
  it('asks first and deletes after confirming', async () => {
    const { user } = await openPage()

    requestDelete('Groceries')
    expect(within(dialog()).getByText('Groceries')).toBeTruthy()
    expect(calls('DeleteAsset')).toHaveLength(0)

    await user.click(dialogButton('Delete item'))

    expect(calls('DeleteAsset')).toEqual([['DeleteAsset', 'a']])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('does not delete after cancelling with the button or Escape', async () => {
    const { user } = await openPage()

    requestDelete('Groceries')
    await user.click(dialogButton('Cancel'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    requestDelete('Groceries')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls('DeleteAsset')).toHaveLength(0)
  })

  it('keeps the dialog open with the error when deleting fails', async () => {
    const { user } = await openPage()
    hub.server.errors.set('DeleteAsset', new Error('An unexpected error occurred invoking DeleteAsset.'))

    requestDelete('Groceries')
    await user.click(dialogButton('Delete item'))

    expect(within(dialog()).getByRole('alert').textContent).toBe('Could not delete the asset.')
    expect(dialogButton('Delete item').disabled).toBe(false)
  })

  it('locks the dialog while the card is being deleted', async () => {
    const { user } = await openPage()
    let finish = () => {}
    hub.connection.invoke.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve }))

    requestDelete('Groceries')
    await user.click(dialogButton('Delete item'))
    expect(dialogButton('Deleting…').disabled).toBe(true)
    expect(dialogButton('Cancel').disabled).toBe(true)

    // Escape is ignored while the card is being deleted.
    await user.keyboard('{Escape}')
    expect(dialog()).toBeTruthy()

    await act(async () => finish())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('stops asking after "Don’t ask again" and reports later errors on the board', async () => {
    const { user } = await openPage()
    requestDelete('Groceries')
    await user.click(within(dialog()).getByRole('checkbox'))
    await user.click(dialogButton('Delete item'))

    hub.server.errors.set('DeleteAsset', new Error('Failed. HubException: Asset not found.'))
    requestDelete('Chores')

    expect((await screen.findByRole('alert')).textContent).toBe('Asset not found.')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls('DeleteAsset')).toHaveLength(2)
  })

  it('closes the dialog when someone else deletes the card', async () => {
    await openPage()
    requestDelete('Groceries')

    await hub.emit('AssetDeleted', { assetId: 'a' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('keeps the keyboard focus inside the dialog and returns it afterwards', async () => {
    const { user } = await openPage()
    const trigger = screen.getByLabelText('Delete Groceries')
    trigger.focus()
    requestDelete('Groceries')
    // Mantine moves focus into the dialog a moment after it opens.
    await waitFor(() => expect(document.activeElement).toBe(dialogButton('Cancel')))
    const checkbox = within(dialog()).getByRole('checkbox')

    await user.tab({ shift: true })
    expect(document.activeElement).toBe(checkbox)
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(dialogButton('Delete item'))
    await user.tab()
    expect(document.activeElement).toBe(checkbox)

    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })
})
