import { Menu, Tooltip, UnstyledButton } from '@mantine/core'
import { IconCheck, IconChecklist, IconChevronDown, IconNote, IconTable } from '@tabler/icons-react'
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

function Toolbar({
  presets,
  selectedPreset,
  onPresetChange,
  onCreateAsset,
  blockLabel = 'Todo List',
}: ToolbarProps) {
  const todoDefinition = ASSET_CARD_REGISTRY.find((definition) => definition.templateType === 'Todo')!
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

  return (
    <div className="toolbar" role="toolbar" aria-label="Add to board">
      <Menu position="bottom-start" width={230} clickOutsideEvents={['pointerdown', 'touchstart']}>
        <Menu.Target>
          <Tooltip label={selectedPreset ? `${blockLabel} · ${selectedPreset}` : blockLabel} openDelay={200}>
            <UnstyledButton
              className="toolbar__tool toolbar__tool--todo"
              draggable
              onDragStart={dragStart(todoDefinition.dragMime, todoDefinition.defaultTitle)}
              aria-label={`Draggable ${blockLabel} block`}
            >
              <IconChecklist size={20} stroke={2} />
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

      {noteDefinition ? renderAssetTool(noteDefinition) : null}
      {flowChartDefinition ? renderAssetTool(flowChartDefinition) : null}
      {tableDefinition ? (
        <Tooltip label="Table" openDelay={200}>
          <UnstyledButton
            className="toolbar__tool toolbar__tool--table"
            draggable
            onDragStart={dragStart(tableDefinition.dragMime, tableDefinition.defaultTitle)}
            onClick={() => onCreateAsset(tableDefinition)}
            aria-label="Draggable Table block"
          >
            <IconTable size={20} stroke={2} />
          </UnstyledButton>
        </Tooltip>
      ) : null}
    </div>
  )
}

export default Toolbar
