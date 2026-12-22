import { Menu, Tooltip, UnstyledButton } from '@mantine/core'
import { IconCheck, IconChecklist, IconChevronDown, IconNote, IconTable } from '@tabler/icons-react'
import { IconCheck, IconChevronDown } from '@tabler/icons-react'
import type { PresetInfo } from '../api/assets'
import { ASSET_CARD_REGISTRY, type AssetCardDefinition } from './assetRegistry'
import './Toolbar.css'

type ToolbarProps = {
  presets: PresetInfo[]
  selectedPreset: string | null
  onPresetChange: (presetName: string | null) => void
  onCreateAsset: (definition: AssetCardDefinition) => void
  blockLabel?: string
}

function dragStart(type: string, label: string) {
  return (event: React.DragEvent<HTMLElement>) => {
    event.dataTransfer.setData(type, label)
    event.dataTransfer.effectAllowed = 'copy'
  }
}

function toolClassName(definition: AssetCardDefinition) {
  return `toolbar__tool toolbar__tool--${definition.templateType.toLowerCase()}`
}

function Toolbar({
  presets,
  selectedPreset,
  onPresetChange,
  onCreateAsset,
  blockLabel,
}: ToolbarProps) {
  const presetDefinition = ASSET_CARD_REGISTRY.find((definition) => definition.supportsPresets)
  const standaloneDefinitions = ASSET_CARD_REGISTRY.filter((definition) => !definition.supportsPresets)
  const flowChartDefinition = standaloneDefinitions.find((definition) => definition.templateType === 'FlowChart')
  const noteDefinition = standaloneDefinitions.find((definition) => definition.templateType === 'Note')
  const tableDefinition = standaloneDefinitions.find((definition) => definition.templateType === 'Table')

  const renderAssetTool = (definition: AssetCardDefinition) => (
    <Tooltip key={definition.templateType} label={definition.toolbarLabel} openDelay={200}>
      <UnstyledButton
        className={`toolbar__tool toolbar__tool--${definition.templateType.toLowerCase()}`}
        draggable
        onDragStart={dragStart(definition.dragMime, definition.defaultTitle)}
        onClick={() => onCreateAsset(definition)}
        aria-label={`Draggable ${definition.toolbarLabel} block`}
      >
        {definition.templateType === 'Note'
          ? <IconNote size={20} stroke={2} />
          : <span aria-hidden="true">FC</span>}
      </UnstyledButton>
    </Tooltip>
  )
  const presetLabel = blockLabel ?? presetDefinition?.toolbarLabel ?? ''
  const PresetIcon = presetDefinition?.icon

  return (
    <div className="toolbar" role="toolbar" aria-label="Add to board">
      {presetDefinition && PresetIcon ? (
        <Menu position="bottom-start" width={230} clickOutsideEvents={['pointerdown', 'touchstart']}>
          <Menu.Target>
            <Tooltip label={selectedPreset ? `${presetLabel} · ${selectedPreset}` : presetLabel} openDelay={200}>
              <UnstyledButton
                className={toolClassName(presetDefinition)}
                draggable
                onDragStart={dragStart(presetDefinition.dragMime, presetDefinition.defaultTitle)}
                aria-label={`Draggable ${presetLabel} block`}
              >
                <PresetIcon size={20} stroke={2} />
                <IconChevronDown size={11} className="toolbar__caret" aria-hidden="true" />
              </UnstyledButton>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown aria-label="Start new lists from preset">
            <Menu.Label>Start new lists from</Menu.Label>
            <Menu.Item
              onClick={() => onPresetChange(null)}
              rightSection={selectedPreset === null ? <IconCheck size={14} /> : null}
            >
              Empty list
            </Menu.Item>
            {presets.map((preset) => (
              <Menu.Item
                key={preset.name}
                onClick={() => onPresetChange(preset.name)}
                rightSection={selectedPreset === preset.name ? <IconCheck size={14} /> : null}
              >
                {preset.name} ({preset.itemCount})
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      ) : null}

      {noteDefinition ? renderAssetTool(noteDefinition) : null}
      {flowChartDefinition ? renderAssetTool(flowChartDefinition) : null}
      {tableDefinition ? (
        <Tooltip label="Table" openDelay={200}>
          <UnstyledButton
            className="toolbar__tool toolbar__tool--table"
            className={toolClassName(definition)}
            draggable
            onDragStart={dragStart(tableDefinition.dragMime, tableDefinition.defaultTitle)}
            onClick={() => onCreateAsset(tableDefinition)}
            aria-label="Draggable Table block"
          >
            <IconTable size={20} stroke={2} />
            <definition.icon size={20} stroke={2} />
          </UnstyledButton>
        </Tooltip>
      ) : null}
    </div>
  )
}

export default Toolbar
