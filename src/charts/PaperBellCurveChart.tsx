import { useState } from 'react'
import { ChartTooltip } from './ChartTooltip.js'
import { CHART_INK, SEQUENTIAL_BLUE, type ColorScheme } from './palette.js'
import { formatCompactNumber, linearScale, niceTicks } from './scale.js'
import { roundedBarPath } from './shapes.js'
import type { AggregateBucket } from './types.js'
import { useContainerWidth } from './useContainerWidth.js'

export interface PaperBellCurveChartProps {
  mean: number
  stdDev: number
  /** Total observations the mean/stdDev were computed from — scales the curve to match `histogram` counts. */
  sampleSize?: number
  /** Actual observed bins (label -> count), drawn as bars under the fitted curve. */
  histogram?: AggregateBucket[]
  binWidth?: number
  height?: number
  colorScheme?: ColorScheme
  valueFormatter?: (value: number) => string
  className?: string
}

const MARGIN = { top: 12, right: 16, bottom: 28, left: 44 }
const CURVE_SAMPLES = 60

function normalPdf(x: number, mean: number, stdDev: number): number {
  if (stdDev <= 0) return x === mean ? Infinity : 0
  const exponent = -((x - mean) ** 2) / (2 * stdDev ** 2)
  return (1 / (stdDev * Math.sqrt(2 * Math.PI))) * Math.exp(exponent)
}

export function PaperBellCurveChart({
  mean,
  stdDev,
  sampleSize = 1,
  histogram,
  binWidth = 1,
  height = 220,
  colorScheme = 'light',
  valueFormatter = formatCompactNumber,
  className,
}: PaperBellCurveChartProps) {
  const { ref: containerRef, width } = useContainerWidth(480)
  const [hoverX, setHoverX] = useState<number | null>(null)
  const ink = CHART_INK[colorScheme]
  const color = SEQUENTIAL_BLUE[450]

  const plotWidth = width - MARGIN.left - MARGIN.right
  const plotHeight = height - MARGIN.top - MARGIN.bottom

  const safeStdDev = stdDev > 0 ? stdDev : 1
  const domainMin = mean - 3 * safeStdDev
  const domainMax = mean + 3 * safeStdDev

  const curvePoints = Array.from({ length: CURVE_SAMPLES + 1 }, (_, i) => {
    const x = domainMin + (i / CURVE_SAMPLES) * (domainMax - domainMin)
    const expectedCount = normalPdf(x, mean, safeStdDev) * sampleSize * binWidth
    return { x, y: expectedCount }
  })

  const maxCurveY = Math.max(...curvePoints.map((p) => p.y), 0)
  const maxHistogramY = histogram ? Math.max(...histogram.map((b) => b.value), 0) : 0
  const ticks = niceTicks(0, Math.max(maxCurveY, maxHistogramY) || 1)
  const tickMax = ticks[ticks.length - 1] || 1

  const xScale = linearScale([domainMin, domainMax], [0, plotWidth])
  const yScale = linearScale([0, tickMax], [plotHeight, 0])

  const linePath = curvePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.x)} ${yScale(p.y)}`).join(' ')
  const areaPath = `M ${xScale(domainMin)} ${yScale(0)} L ${curvePoints
    .map((p) => `${xScale(p.x)} ${yScale(p.y)}`)
    .join(' L ')} L ${xScale(domainMax)} ${yScale(0)} Z`

  const handleMove = (event: React.MouseEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const relativeX = event.clientX - bounds.left
    setHoverX(domainMin + (relativeX / Math.max(bounds.width, 1)) * (domainMax - domainMin))
  }

  const hoverY = hoverX !== null ? normalPdf(hoverX, mean, safeStdDev) * sampleSize * binWidth : null

  return (
    <div ref={containerRef} className={['relative', className].filter(Boolean).join(' ')}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Distribution chart"
      >
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={plotWidth} y1={yScale(tick)} y2={yScale(tick)} stroke={ink.gridline} strokeWidth={1} />
              <text x={-8} y={yScale(tick)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill={ink.secondaryText}>
                {valueFormatter(tick)}
              </text>
            </g>
          ))}
          <line x1={0} x2={plotWidth} y1={plotHeight} y2={plotHeight} stroke={ink.baseline} strokeWidth={1} />

          {histogram
            ? histogram.map((bin, i) => {
                const n = histogram.length
                const binX = domainMin + (i / n) * (domainMax - domainMin)
                const binPlotWidth = plotWidth / n
                const barHeight = plotHeight - yScale(bin.value)
                return (
                  <path
                    key={bin.key}
                    d={roundedBarPath(xScale(binX) + 1, yScale(bin.value), binPlotWidth - 2, barHeight, 2)}
                    fill={color}
                    opacity={0.18}
                  />
                )
              })
            : null}

          <path d={areaPath} fill={color} opacity={0.1} stroke="none" />
          <path d={linePath} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

          <line x1={xScale(mean)} x2={xScale(mean)} y1={0} y2={plotHeight} stroke={ink.secondaryText} strokeWidth={1} strokeDasharray="3 3" />
          <text x={xScale(mean)} y={-2} textAnchor="middle" fontSize={10} fill={ink.secondaryText}>
            mean {valueFormatter(mean)}
          </text>

          {hoverX !== null ? (
            <line x1={xScale(hoverX)} x2={xScale(hoverX)} y1={0} y2={plotHeight} stroke={ink.baseline} strokeWidth={1} strokeDasharray="3 3" />
          ) : null}

          <rect
            x={0}
            y={0}
            width={plotWidth}
            height={plotHeight}
            fill="transparent"
            onMouseMove={handleMove}
            onMouseLeave={() => setHoverX(null)}
          />
        </g>
      </svg>

      {hoverX !== null && hoverY !== null ? (
        <ChartTooltip x={MARGIN.left + xScale(hoverX)} y={MARGIN.top + yScale(hoverY)} visible>
          <p className="font-medium text-base-content">{valueFormatter(hoverX)}</p>
          <p className="text-base-content/70">~{valueFormatter(hoverY)} expected</p>
        </ChartTooltip>
      ) : null}
    </div>
  )
}
