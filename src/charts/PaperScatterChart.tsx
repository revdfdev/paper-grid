import { useState } from 'react'
import { ChartTooltip } from './ChartTooltip.js'
import { CHART_INK, SEQUENTIAL_BLUE, type ColorScheme } from './palette.js'
import { formatCompactNumber, linearScale, niceTicks } from './scale.js'
import { useContainerWidth } from './useContainerWidth.js'

export interface ScatterPoint {
  x: number
  y: number
  label?: string
}

export interface PaperScatterChartProps {
  points: ScatterPoint[]
  xLabel?: string
  yLabel?: string
  height?: number
  colorScheme?: ColorScheme
  valueFormatter?: (value: number) => string
  className?: string
}

const MARGIN = { top: 12, right: 16, bottom: 36, left: 48 }
const MARKER_RADIUS = 4.5
const HOVER_RADIUS_PX = 18

export function PaperScatterChart({
  points,
  xLabel,
  yLabel,
  height = 260,
  colorScheme = 'light',
  valueFormatter = formatCompactNumber,
  className,
}: PaperScatterChartProps) {
  const { ref: containerRef, width } = useContainerWidth(480)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const ink = CHART_INK[colorScheme]
  const color = SEQUENTIAL_BLUE[450]

  const plotWidth = width - MARGIN.left - MARGIN.right
  const plotHeight = height - MARGIN.top - MARGIN.bottom

  const xValues = points.map((p) => p.x)
  const yValues = points.map((p) => p.y)
  const xTicks = niceTicks(Math.min(0, ...xValues), Math.max(0, ...xValues))
  const yTicks = niceTicks(Math.min(0, ...yValues), Math.max(0, ...yValues))

  const xScale = linearScale([xTicks[0], xTicks[xTicks.length - 1] || 1], [0, plotWidth])
  const yScale = linearScale([yTicks[0], yTicks[yTicks.length - 1] || 1], [plotHeight, 0])

  const handleMove = (event: React.MouseEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const scaleX = bounds.width > 0 ? plotWidth / bounds.width : 1
    const scaleY = bounds.height > 0 ? plotHeight / bounds.height : 1
    const px = (event.clientX - bounds.left) * scaleX
    const py = (event.clientY - bounds.top) * scaleY
    let nearest: number | null = null
    let nearestDist = Infinity
    points.forEach((p, i) => {
      const dx = xScale(p.x) - px
      const dy = yScale(p.y) - py
      const dist = Math.hypot(dx, dy)
      if (dist < nearestDist) {
        nearestDist = dist
        nearest = i
      }
    })
    setHoverIndex(nearestDist <= HOVER_RADIUS_PX * 3 ? nearest : null)
  }

  return (
    <div ref={containerRef} className={['relative', className].filter(Boolean).join(' ')}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Scatter chart"
      >
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {yTicks.map((tick) => (
            <g key={`y-${tick}`}>
              <line x1={0} x2={plotWidth} y1={yScale(tick)} y2={yScale(tick)} stroke={ink.gridline} strokeWidth={1} />
              <text x={-8} y={yScale(tick)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill={ink.secondaryText}>
                {valueFormatter(tick)}
              </text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <text key={`x-${tick}`} x={xScale(tick)} y={plotHeight + 16} textAnchor="middle" fontSize={10} fill={ink.secondaryText}>
              {valueFormatter(tick)}
            </text>
          ))}
          <line x1={0} x2={plotWidth} y1={plotHeight} y2={plotHeight} stroke={ink.baseline} strokeWidth={1} />
          <line x1={0} x2={0} y1={0} y2={plotHeight} stroke={ink.baseline} strokeWidth={1} />

          {points.map((p, i) => (
            <circle
              key={i}
              cx={xScale(p.x)}
              cy={yScale(p.y)}
              r={MARKER_RADIUS}
              fill={color}
              fillOpacity={hoverIndex === null || hoverIndex === i ? 0.75 : 0.3}
              stroke={ink.surface}
              strokeWidth={hoverIndex === i ? 2 : 0}
            />
          ))}

          <rect
            x={0}
            y={0}
            width={plotWidth}
            height={plotHeight}
            fill="transparent"
            onMouseMove={handleMove}
            onMouseLeave={() => setHoverIndex(null)}
          />

          {xLabel ? (
            <text x={plotWidth / 2} y={plotHeight + 30} textAnchor="middle" fontSize={10} fill={ink.secondaryText}>
              {xLabel}
            </text>
          ) : null}
          {yLabel ? (
            <text
              x={-plotHeight / 2}
              y={-36}
              textAnchor="middle"
              fontSize={10}
              fill={ink.secondaryText}
              transform="rotate(-90)"
            >
              {yLabel}
            </text>
          ) : null}
        </g>
      </svg>

      {hoverIndex !== null ? (
        <ChartTooltip x={MARGIN.left + xScale(points[hoverIndex].x)} y={MARGIN.top + yScale(points[hoverIndex].y)} visible>
          {points[hoverIndex].label ? <p className="font-medium text-base-content">{points[hoverIndex].label}</p> : null}
          <p className="text-base-content/70">
            {xLabel ?? 'x'}: {valueFormatter(points[hoverIndex].x)}
          </p>
          <p className="text-base-content/70">
            {yLabel ?? 'y'}: {valueFormatter(points[hoverIndex].y)}
          </p>
        </ChartTooltip>
      ) : null}
    </div>
  )
}
