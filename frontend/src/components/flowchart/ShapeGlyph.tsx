import type { ShapeType } from '../flowChartModel'

// The outline of each shape, for tool tiles and the properties header.
export default function ShapeGlyph({ type, size = 20 }: { type: ShapeType; size?: number }) {
  const outline = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round' as const }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {type === 'rectangle' ? <rect x="3" y="6" width="18" height="12" rx="3" {...outline} /> : null}
      {type === 'oval' ? <ellipse cx="12" cy="12" rx="9" ry="6" {...outline} /> : null}
      {type === 'rhombus' ? <path d="M12 3l9 9-9 9-9-9z" {...outline} /> : null}
      {type === 'triangle' ? <path d="M12 4l9 16H3z" {...outline} /> : null}
    </svg>
  )
}
