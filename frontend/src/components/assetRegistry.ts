import type { TemplateType } from '../api/assets'

export type AssetCardDefinition = {
  templateType: TemplateType
  nodeType: string
  dragMime: string
  toolbarLabel: string
  defaultTitle: string
  supportsPresets: boolean
  openOnCreate: boolean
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
  },
  {
    templateType: 'FlowChart',
    nodeType: 'flowChart',
    dragMime: 'application/flow-chart',
    toolbarLabel: 'Flow Chart',
    defaultTitle: 'Flow Chart',
    supportsPresets: false,
    openOnCreate: true,
  },
  {
    templateType: 'Table',
    nodeType: 'table',
    dragMime: 'application/table',
    toolbarLabel: 'Table',
    defaultTitle: 'Table',
    supportsPresets: false,
    openOnCreate: false,
  },
]

export function getAssetCardDefinition(templateType: TemplateType): AssetCardDefinition {
  return ASSET_CARD_REGISTRY.find((definition) => definition.templateType === templateType) ?? ASSET_CARD_REGISTRY[0]
}

