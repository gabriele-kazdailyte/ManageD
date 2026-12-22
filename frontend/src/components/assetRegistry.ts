import type { TemplateType } from '../api/assets'
import { IconNote, IconTable, type TablerIcon } from '@tabler/icons-react'
import { createElement } from 'react'

function FlowChartToolbarIcon({ size = 20, stroke = 2 }: { size?: number; stroke?: number }) {
  return createElement(
    'span',
    { 'aria-hidden': true, style: { fontSize: size * 0.55, fontWeight: 800, lineHeight: 1, strokeWidth: stroke } },
    'FC',
  )
}

export type AssetCardDefinition = {
  templateType: TemplateType
  nodeType: string
  dragMime: string
  toolbarLabel: string
  defaultTitle: string
  supportsPresets: boolean
  openOnCreate: boolean
  toolbarIcon?: TablerIcon | typeof FlowChartToolbarIcon
}

export const ASSET_CARD_REGISTRY: readonly AssetCardDefinition[] = [
  {
    templateType: 'Todo',
    nodeType: 'todo',
    dragMime: 'application/todo-list',
    toolbarLabel: 'Todo List',
    defaultTitle: 'Todo List',
    supportsPresets: true,
    openOnCreate: false,
  },
  {
    templateType: 'Note',
    nodeType: 'note',
    dragMime: 'application/sticky-note',
    toolbarLabel: 'Sticky Note',
    defaultTitle: 'Sticky Note',
    supportsPresets: false,
    openOnCreate: false,
    toolbarIcon: IconNote,
  },
  {
    templateType: 'FlowChart',
    nodeType: 'flowChart',
    dragMime: 'application/flow-chart',
    toolbarLabel: 'Flow Chart',
    defaultTitle: 'Flow Chart',
    supportsPresets: false,
    openOnCreate: true,
    toolbarIcon: FlowChartToolbarIcon,
  },
  {
    templateType: 'Table',
    nodeType: 'table',
    dragMime: 'application/table',
    toolbarLabel: 'Table',
    defaultTitle: 'Table',
    supportsPresets: false,
    openOnCreate: false,
    toolbarIcon: IconTable,
  },
]

export function getAssetCardDefinition(templateType: TemplateType): AssetCardDefinition {
  return ASSET_CARD_REGISTRY.find((definition) => definition.templateType === templateType) ?? ASSET_CARD_REGISTRY[0]
}

