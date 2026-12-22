import { describe, expect, it } from 'vitest'
import { ASSET_CARD_REGISTRY, ASSET_NODE_TYPES, getAssetCardDefinition } from './assetRegistry'

describe('asset card registry', () => {
  it('gives every card type a minimum size, larger for a flow chart', () => {
    expect(getAssetCardDefinition('Todo').minSize).toEqual({ width: 200, height: 160 })
    expect(getAssetCardDefinition('FlowChart').minSize).toEqual({ width: 280, height: 200 })
  })

  it('has one entry per card type', () => {
    const types = ASSET_CARD_REGISTRY.map((definition) => definition.templateType)
    expect(types).toEqual(['Todo', 'Note', 'FlowChart', 'Table'])
  })

  it('gives every card type its own node component on the board', () => {
    for (const definition of ASSET_CARD_REGISTRY) {
      expect(ASSET_NODE_TYPES[definition.templateType]).toBe(definition.node)
    }
    expect(Object.keys(ASSET_NODE_TYPES)).toHaveLength(ASSET_CARD_REGISTRY.length + 1)
  })

  it('draws a card type the board does not know as the first registered card', () => {
    expect(ASSET_NODE_TYPES.default).toBe(ASSET_CARD_REGISTRY[0].node)
  })

  it('gives every card type its own drag type, so a drop creates the right card', () => {
    const dragMimes = new Set(ASSET_CARD_REGISTRY.map((definition) => definition.dragMime))
    expect(dragMimes.size).toBe(ASSET_CARD_REGISTRY.length)
  })

  it('lets only one card type use presets', () => {
    expect(ASSET_CARD_REGISTRY.filter((definition) => definition.supportsPresets)).toHaveLength(1)
  })

  it('finds a definition by its type and falls back to the first one', () => {
    expect(getAssetCardDefinition('FlowChart').toolbarLabel).toBe('Flow Chart')
    expect(getAssetCardDefinition('Unknown' as never)).toBe(ASSET_CARD_REGISTRY[0])
  })
})
