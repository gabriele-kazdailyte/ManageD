import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Popover, TextInput } from '@mantine/core'
import { apiFetch } from '../api/session'
import { useWorkspaceList } from '../context/WorkspaceListContext'
import { noPasswordManager } from '../utils/noPasswordManager'

type NewWorkspaceProps = {
  // The element that opens the form, so each place can show its own trigger.
  children: ReactNode
}

function NewWorkspace({ children }: NewWorkspaceProps) {
  const { reload } = useWorkspaceList()
  const navigate = useNavigate()
  const [opened, setOpened] = useState(false)
  const [name, setName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = name.trim()

    if (!trimmed) {
      setError('Enter a workspace name.')
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const response = await apiFetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      })

      if (!response.ok) {
        throw new Error(`Could not create workspace (HTTP ${response.status}).`)
      }

      const workspace = (await response.json()) as { id: string }
      setName('')
      setOpened(false)
      reload()
      navigate(`/workspaces/${encodeURIComponent(workspace.id)}`)
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create workspace.')
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-start" width={280} trapFocus returnFocus>
      <Popover.Target>
        <span className="new-workspace__trigger" onClick={() => setOpened((open) => !open)}>
          {children}
        </span>
      </Popover.Target>
      <Popover.Dropdown p="sm">
        <form onSubmit={handleSubmit}>
          <TextInput
            label="Workspace name"
            placeholder="e.g. Q4 planning"
            data-autofocus
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            maxLength={100}
            disabled={isCreating}
            error={error}
            {...noPasswordManager}
          />
          <Button type="submit" fullWidth mt="sm" loading={isCreating}>
            Create workspace
          </Button>
        </form>
      </Popover.Dropdown>
    </Popover>
  )
}

export default NewWorkspace
