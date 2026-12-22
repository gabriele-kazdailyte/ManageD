import {
  diagramBounds,
  getTextLayout,
  lineSegment,
  shapeSize,
  type Diagram,
} from './flowChartModel'

type FlowChartPreviewProps = {
  assetId: string
  diagram: Diagram
}

function FlowChartPreview({ assetId, diagram }: FlowChartPreviewProps) {
  if (diagram.shapes.length === 0) {
    return (
      <div className="flow-chart__blank nodrag" aria-label="Blank flow chart">
        No shapes yet. Select Edit to build the flowchart.
      </div>
    )
  }

  const bounds = diagramBounds(diagram)
  return (
    <svg
      className="flow-chart__preview nodrag"
      viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
      role="img"
      aria-label="Flow chart diagram preview"
    >
      <defs>
        <marker id={`flow-preview-arrow-${assetId}`} markerUnits="userSpaceOnUse" markerWidth="30" markerHeight="30" refX="9" refY="15" orient="auto-start-reverse" style={{ color: 'var(--text)' }}>
          <path d="M 2 3 L 28 15 L 2 27 L 9 15 z" fill="currentColor" />
        </marker>
      </defs>
      {diagram.lines.map((line) => {
        const from = diagram.shapes.find((shape) => shape.id === line.from)
        const to = diagram.shapes.find((shape) => shape.id === line.to)
        if (!from || !to) {
          return null
        }
        const { x1, y1, x2, y2 } = lineSegment(line, from, to, 19)
        return (
          <line
            key={line.id}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            className="flow-chart__preview-line"
            strokeDasharray={line.style === 'dashed' ? '12 8' : line.style === 'dotted' ? '2 8' : undefined}
            strokeLinecap={line.style === 'dotted' ? 'round' : undefined}
            markerStart={line.startArrow ? `url(#flow-preview-arrow-${assetId})` : undefined}
            markerEnd={line.endArrow ? `url(#flow-preview-arrow-${assetId})` : undefined}
          />
        )
      })}
      {diagram.shapes.map((shape) => {
        const size = shapeSize(shape)
        const textLayout = getTextLayout(shape, size.width, size.height)
        return (
          <g key={shape.id} className="flow-chart__preview-shape" transform={`translate(${shape.x} ${shape.y})`}>
            {shape.type === 'oval' ? (
                <ellipse
                  cx={size.width / 2}
                  cy={size.height / 2}
                  rx={size.width / 2}
                  ry={size.height / 2}
                  style={{ fill: shape.fillColor ?? 'var(--accent-bg)' }}
                />
            ) : shape.type === 'rhombus' ? (
                <polygon
                  points={`${size.width / 2},0 ${size.width},${size.height / 2} ${size.width / 2},${size.height} 0,${size.height / 2}`}
                  style={{ fill: shape.fillColor ?? 'var(--accent-bg)' }}
                />
            ) : shape.type === 'triangle' ? (
                <polygon
                  points={`${size.width / 2},0 ${size.width},${size.height} 0,${size.height}`}
                  style={{ fill: shape.fillColor ?? 'var(--accent-bg)' }}
                />
            ) : (
                <rect width={size.width} height={size.height} rx={14} style={{ fill: shape.fillColor ?? 'var(--accent-bg)' }} />
            )}
            <text
              x={size.width / 2}
              y={textLayout.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={textLayout.fontSize}
              style={{ fill: shape.textColor ?? 'var(--text-h)' }}
            >
              {textLayout.lines.map((line, index) => (
                <tspan key={`${index}-${line}`} x={size.width / 2} dy={index === 0 ? `${-(textLayout.lines.length - 1) * 0.6}em` : '1.2em'}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default FlowChartPreview
