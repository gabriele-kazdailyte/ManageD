import { Menu, Tooltip, UnstyledButton } from '@mantine/core'
import { IconCheck, IconChecklist, IconChevronDown, IconNote } from '@tabler/icons-react'
import type { PresetInfo } from '../api/assets'
import { ASSET_CARD_REGISTRY, type AssetCardDefinition } from './assetRegistry'
import TodoList from './TodoList'
import './Toolbar.css'

type ToolbarProps = {
  presets: PresetInfo[]
  selectedPreset: string | null
  onPresetChange: (presetName: string | null) => void
  onCreateAsset: (definition: AssetCardDefinition) => void
}

function Toolbar({
  blockLabel = 'Todo List',
  presets,
  selectedPreset,
  onPresetChange,
  onCreateAsset,
}: ToolbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const blockRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isMenuOpen) {
      return
    }

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }
    const handleMouseDown = (event: MouseEvent) => {
      if (!blockRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleMouseDown)
    }
  }, [isMenuOpen])

  const choose = (presetName: string | null) => {
    onPresetChange(presetName)
    setIsMenuOpen(false)
  }
  return (
    <div className="toolbar" aria-label="Toolbar">
      <div className="toolbar__dropzone" aria-label="Toolbar drop zone">
        <div className="toolbar__block" ref={blockRef}>
          <TodoList
            label={blockLabel}
            hint={selectedPreset}
            onClick={() => setIsMenuOpen((open) => !open)}
          />
          {isMenuOpen ? (
            <ul className="toolbar__menu" role="listbox" aria-label="Start new lists from preset">
              <li>
                <button type="button" role="option" aria-selected={selectedPreset === null} onClick={() => choose(null)}>
                  Empty list
                </button>
              </li>
              {presets.map((preset) => (
                <li key={preset.name}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedPreset === preset.name}
                    onClick={() => choose(preset.name)}
                  >
                    {preset.name} ({preset.itemCount})
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {ASSET_CARD_REGISTRY.filter((definition) => !definition.supportsPresets).map((definition) => (
          <TodoList
            key={definition.templateType}
            label={definition.toolbarLabel}
            type={definition.dragMime}
            onClick={() => onCreateAsset(definition)}
          />
        ))}
      </div>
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
