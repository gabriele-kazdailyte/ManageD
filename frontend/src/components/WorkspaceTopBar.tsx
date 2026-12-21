import { Text, Tooltip } from '@mantine/core'
import type { PresetInfo } from '../api/assets'
import type { Viewer } from '../api/hub'
import { useWorkspaceName } from '../context/WorkspaceListContext'
import Presence from './Presence'
import ShareMenu from './ShareMenu'
import Toolbar from './Toolbar'
import type { AssetCardDefinition } from './assetRegistry'
import './WorkspaceTopBar.css'

type WorkspaceTopBarProps = {
  workspaceId: string
  viewers: Viewer[]
  presets: PresetInfo[]
  selectedPreset: string | null
  onPresetChange: (presetName: string | null) => void
  onCreateAsset: (definition: AssetCardDefinition) => void
}

// The workspace name, what can be added to the board, who is here, and Share.
function WorkspaceTopBar({ workspaceId, viewers, presets, selectedPreset, onPresetChange, onCreateAsset }: WorkspaceTopBarProps) {
  const name = useWorkspaceName(workspaceId) ?? 'Workspace'

  return (
    <header className="topbar">
      <Tooltip label={name} openDelay={200} events={{ hover: true, focus: true, touch: true }}>
        <Text component="h1" className="topbar__name" tabIndex={0}>
          {name}
        </Text>
      </Tooltip>
      <span className="topbar__divider" aria-hidden="true" />
      <Toolbar presets={presets} selectedPreset={selectedPreset} onPresetChange={onPresetChange} onCreateAsset={onCreateAsset} />
      <span className="topbar__spacer" />
      <Presence viewers={viewers} />
      <ShareMenu workspaceId={workspaceId} />
    </header>
  )
}

export default WorkspaceTopBar
