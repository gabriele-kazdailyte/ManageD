import { Menu, Tooltip, UnstyledButton } from '@mantine/core'
import { IconCheck, IconChecklist, IconChevronDown, IconNote } from '@tabler/icons-react'
import type { PresetInfo } from '../api/assets'
import './Toolbar.css'

type ToolbarProps = {
  presets: PresetInfo[]
  selectedPreset: string | null
  onPresetChange: (presetName: string | null) => void
  onCreateNote: () => void
}

function dragStart(type: string, label: string) {
  return (event: React.DragEvent<HTMLElement>) => {
    event.dataTransfer.setData(type, label)
    event.dataTransfer.effectAllowed = 'copy'
  }
}

// The two things that can be added to a board. Drag one onto the board to drop it where you want it, or click
// the note to put it in the middle, or click the todo list to choose what it starts from.
function Toolbar({ presets, selectedPreset, onPresetChange, onCreateNote }: ToolbarProps) {
  return (
    <div className="toolbar" role="toolbar" aria-label="Add to board">
      <Menu position="bottom-start" width={230} clickOutsideEvents={['pointerdown', 'touchstart']}>
        <Menu.Target>
          <Tooltip label={selectedPreset ? `Todo list · ${selectedPreset}` : 'Todo list'} openDelay={200}>
            <UnstyledButton
              className="toolbar__tool toolbar__tool--todo"
              draggable
              onDragStart={dragStart('application/todo-list', 'Todo List')}
              aria-label="Draggable Todo List block"
            >
              <IconChecklist size={20} stroke={2} />
              <IconChevronDown size={11} className="toolbar__caret" aria-hidden="true" />
            </UnstyledButton>
          </Tooltip>
        </Menu.Target>
        <Menu.Dropdown aria-label="Start new lists from preset">
          <Menu.Label>Start new lists from</Menu.Label>
          <Menu.Item onClick={() => onPresetChange(null)} rightSection={selectedPreset === null ? <IconCheck size={14} /> : null}>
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

      <Tooltip label="Sticky note" openDelay={200}>
        <UnstyledButton
          className="toolbar__tool toolbar__tool--note"
          draggable
          onDragStart={dragStart('application/sticky-note', 'Sticky Note')}
          onClick={onCreateNote}
          aria-label="Draggable Sticky Note block"
        >
          <IconNote size={20} stroke={2} />
        </UnstyledButton>
      </Tooltip>
    </div>
  )
}

export default Toolbar
