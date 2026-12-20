import { describe, expect, it } from 'vitest'
import { canManageWorkspace } from './workspaceAccess'

describe('canManageWorkspace', () => {
  it('lets the owner manage the workspace', () => {
    expect(canManageWorkspace('alice', 'alice')).toBe(true)
  })

  it('does not let other members manage it', () => {
    expect(canManageWorkspace('alice', 'bob')).toBe(false)
  })

  it('lets anyone manage a workspace from before owners existed', () => {
    expect(canManageWorkspace(null, 'bob')).toBe(true)
  })
})
