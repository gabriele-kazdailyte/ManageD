import type { ComponentType } from 'react'
import type { NodeTypes } from '@xyflow/react'
import { IconChecklist, IconNote, IconTable } from '@tabler/icons-react'
import type { TemplateType } from '../api/assets'
import { MIN_CARD_HEIGHT, MIN_CARD_WIDTH, MIN_FLOWCHART_HEIGHT, MIN_FLOWCHART_WIDTH } from './board/boardModel'
import FlowChartNode from './board/FlowChartNode'
import NoteNode from './board/NoteNode'
import TodoNode from './board/TodoNode'
import TableNode from './board/TableNode'
import FlowChartToolIcon from './FlowChartToolIcon'

export type AssetCardIcon = ComponentType<{ size?: number; stroke?: number }>

export type AssetCardDefinition = {
  templateType: TemplateType
  node: NodeTypes[string]
  icon: AssetCardIcon
  minSize: { width: number; height: number }
  minimapColor: string
  dragMime: string
  toolbarLabel: string
  defaultTitle: string
  supportsPresets: boolean
  openOnCreate: boolean
  toolbarIcon?: AssetCardIcon
}

export const ASSET_CARD_REGISTRY: readonly AssetCardDefinition[] = [
  {
    templateType: 'Todo',
    node: TodoNode,
    icon: IconChecklist,
    minSize: { width: MIN_CARD_WIDTH, height: MIN_CARD_HEIGHT },
    minimapColor: '#6fb3b8',
    dragMime: 'application/todo-list',
    toolbarLabel: 'Todo List',
    defaultTitle: 'Todo List',
    supportsPresets: true,
    openOnCreate: false,
  },
  {
    templateType: 'Note',
    node: NoteNode,
    icon: IconNote,
    minSize: { width: MIN_CARD_WIDTH, height: MIN_CARD_HEIGHT },
    minimapColor: '#fbe9a0',
    dragMime: 'application/sticky-note',
    toolbarLabel: 'Sticky Note',
    defaultTitle: 'Sticky Note',
    supportsPresets: false,
    openOnCreate: false,
    toolbarIcon: IconNote,
  },
  {
    templateType: 'FlowChart',
    node: FlowChartNode,
    icon: FlowChartToolIcon,
    minSize: { width: MIN_FLOWCHART_WIDTH, height: MIN_FLOWCHART_HEIGHT },
    minimapColor: '#badfe7',
    dragMime: 'application/flow-chart',
    toolbarLabel: 'Flow Chart',
    defaultTitle: 'Flow Chart',
    supportsPresets: false,
    openOnCreate: true,
    toolbarIcon: FlowChartToolIcon,
  },
  {
    templateType: 'Table',
    node: TableNode,
    icon: IconTable,
    minSize: { width: MIN_CARD_WIDTH, height: MIN_CARD_HEIGHT },
    minimapColor: '#cfe4e4',
    dragMime: 'application/table',
    toolbarLabel: 'Table',
    defaultTitle: 'Table',
    supportsPresets: false,
    openOnCreate: false,
    toolbarIcon: IconTable,
  },
]

export const ASSET_NODE_TYPES: NodeTypes = {
  ...Object.fromEntries(ASSET_CARD_REGISTRY.map((definition) => [definition.templateType, definition.node])),
  default: ASSET_CARD_REGISTRY[0].node,
}

export function getAssetCardDefinition(templateType: TemplateType): AssetCardDefinition {
  return ASSET_CARD_REGISTRY.find((definition) => definition.templateType === templateType) ?? ASSET_CARD_REGISTRY[0]
}
