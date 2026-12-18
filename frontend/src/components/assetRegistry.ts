import type { TemplateType } from '../api/assets'

export type AssetCardDefinition = {
  templateType: TemplateType
  nodeType: string
  dragMime: string
  toolbarLabel: string
  defaultTitle: string
  supportsPresets: boolean
  openOnCreate: boolean
  toolbarAction: 'note' | 'flowChart' | null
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
    toolbarAction: null,
  },
  {
    templateType: 'Note',
    nodeType: 'note',
    dragMime: 'application/sticky-note',
    toolbarLabel: 'Sticky Note',
    defaultTitle: 'Sticky Note',
    supportsPresets: false,
    openOnCreate: false,
    toolbarAction: 'note',
  },
  {
    templateType: 'FlowChart',
    nodeType: 'flowChart',
    dragMime: 'application/flow-chart',
    toolbarLabel: 'Flow Chart',
    defaultTitle: 'Flow Chart',
    supportsPresets: false,
    openOnCreate: true,
    toolbarAction: 'flowChart',
  },
]

export function getAssetCardDefinition(templateType: TemplateType): AssetCardDefinition {
  return ASSET_CARD_REGISTRY.find((definition) => definition.templateType === templateType) ?? ASSET_CARD_REGISTRY[0]
}

export function getAssetCardDefinitionByDragMime(dragMime: string): AssetCardDefinition | undefined {
  return ASSET_CARD_REGISTRY.find((definition) => definition.dragMime === dragMime)
}
