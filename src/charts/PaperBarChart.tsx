import { useState } from 'react'
import { ChartLegend } from './ChartLegend.js'
import { ChartTooltip } from './ChartTooltip.js'
import { CHART_INK, categoricalColor, SEQUENTIAL_BLUE, type ColorScheme } from './palette.js'
import { formatCompactNumber, linearScale, niceTicks } from './scale.js'
import { roundedBarPath, roundedHorizontalBarPath } from './shapes.js'
import type { AggregateBucket } from './types.js'
import { useContainerWidth } from './useContainerWidth.js'

export interface BarChartSeries {
  id: string
  label: string
  buckets: AggregateBucket[]
}

export interface PaperBarChartProps {
  /** Single series shorthand — renders in the one sequential hue. */
  buckets?: AggregateBucket[]
  /** Multiple series sharing the same keys — renders grouped (or stacked), categorical, with a legend. */
  series?: BarChartSeries[]
  /** `horizontal` suits long category labels or ranked comparisons. */
  orientation?: 'vertical' | 'horizontal'
  /** Stack multi-series bars into one segmented bar per key instead of grouping them side by side. */
  stacked?: boolean
  height?: number
  colorScheme?: ColorScheme
  valueFormatter?: (value: number) => string
  className?: string
}

const BAR_MAX_WIDTH = 24
const BAR_GAP = 2
const STACK_SEGMENT_GAP = 2

export function PaperBarChart({
  buckets,
  series,
  orientation = 'vertical',
  stacked = false,
  height = 220,
  colorScheme = 'light',
  valueFormatter = formatCompactNumber,
  className,
}: PaperBarChartProps) {
  const { ref: containerRef, width } = useContainerWidth(480)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  const resolvedSeries: BarChartSeries[] = series ?? [{ id: 'value', label: 'Value', buckets: buckets ?? [] }]
  const keys = resolvedSeries[0]?.buckets.map((b) => b.key) ?? []
  const ink = CHART_INK[colorScheme]
  const isStacked = stacked && resolvedSeries.length > 1
  const colorFor = (seriesIndex: number) => (series ? categoricalColor(seriesIndex, colorScheme) : SEQUENTIAL_BLUE[450])

  const stackTotalAt = (keyIndex: number) => resolvedSeries.reduce((sum, s) => sum + (s.buckets[keyIndex]?.value ?? 0), 0)
  const maxValue = isStacked
    ? Math.max(...keys.map((_, i) => stackTotalAt(i)), 0)
    : Math.max(...resolvedSeries.flatMap((s) => s.buckets.map((b) => b.value)), 0)
  const ticks = niceTicks(0, maxValue || 1)
  const tickMax = ticks[ticks.length - 1] || 1

  const isHorizontal = orientation === 'horizontal'
  const MARGIN = isHorizontal ? { top: 8, right: 16, bottom: 24, left: 96 } : { top: 12, right: 12, bottom: 28, left: 44 }
  const plotWidth = width - MARGIN.left - MARGIN.right
  const plotHeight = height - MARGIN.top - MARGIN.bottom

  const crossAxisSize = isHorizontal ? plotHeight : plotWidth
  const valueAxisSize = isHorizontal ? plotWidth : plotHeight
  const valueScale = linearScale([0, tickMax], isHorizontal ? [0, valueAxisSize] : [valueAxisSize, 0])
  const groupSize = keys.length > 0 ? crossAxisSize / keys.length : 0
  const barThickness = isStacked
    ? Math.min(BAR_MAX_WIDTH, groupSize - BAR_GAP * 2)
    : Math.min(BAR_MAX_WIDTH, (groupSize - BAR_GAP * (resolvedSeries.length + 1)) / resolvedSeries.length)

  const tooltipAnchor = (keyIndex: number) => {
    const groupPos = keyIndex * groupSize + groupSize / 2
    const valuePos = isStacked ? stackTotalAt(keyIndex) : (resolvedSeries[0]?.buckets[keyIndex]?.value ?? 0)
    return isHorizontal
      ? { x: MARGIN.left + valueScale(valuePos), y: MARGIN.top + groupPos }
      : { x: MARGIN.left + groupPos, y: MARGIN.top + valueScale(valuePos) }
  }

  return (
    <div
      ref={containerRef}
      className={['relative', className].filter(Boolean).join(' ')}
    >
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Bar chart">
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {ticks.map((tick) =>
            isHorizontal ? (
              <g key={tick}>
                <line x1={valueScale(tick)} x2={valueScale(tick)} y1={0} y2={plotHeight} stroke={ink.gridline} strokeWidth={1} />
                <text x={valueScale(tick)} y={plotHeight + 16} textAnchor="middle" fontSize={10} fill={ink.secondaryText}>
                  {valueFormatter(tick)}
                </text>
              </g>
            ) : (
              <g key={tick}>
                <line x1={0} x2={plotWidth} y1={valueScale(tick)} y2={valueScale(tick)} stroke={ink.gridline} strokeWidth={1} />
                <text x={-8} y={valueScale(tick)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill={ink.secondaryText}>
                  {valueFormatter(tick)}
                </text>
              </g>
            ),
          )}
          <line
            x1={0}
            x2={isHorizontal ? 0 : plotWidth}
            y1={isHorizontal ? 0 : plotHeight}
            y2={isHorizontal ? plotHeight : plotHeight}
            stroke={ink.baseline}
            strokeWidth={1}
          />

          {keys.map((key, keyIndex) => {
            const groupPos = keyIndex * groupSize
            const thicknessOffset = (groupSize - (isStacked ? barThickness : resolvedSeries.length * (barThickness + BAR_GAP))) / 2

            let cumulative = 0
            const segments = resolvedSeries.map((s, seriesIndex) => {
              const value = s.buckets[keyIndex]?.value ?? 0
              if (isStacked) {
                const from = cumulative
                cumulative += value
                return { seriesIndex, value, from, to: cumulative }
              }
              return { seriesIndex, value, from: 0, to: value }
            })

            return (
              <g key={`${key}-${keyIndex}`}>
                {segments.map((segment) => {
                  if (segment.value <= 0 && isStacked) return null
                  const isLastSegment = isStacked && segment.seriesIndex === resolvedSeries.length - 1
                  const gapStart = isStacked && segment.from > 0 ? STACK_SEGMENT_GAP / 2 : 0
                  const gapEnd = isStacked && segment.to < cumulative ? STACK_SEGMENT_GAP / 2 : 0
                  const radius = isStacked ? (isLastSegment ? 4 : 0) : 4

                  if (isHorizontal) {
                    const barY = isStacked
                      ? groupPos + thicknessOffset
                      : groupPos + thicknessOffset + segment.seriesIndex * (barThickness + BAR_GAP)
                    const x0 = valueScale(segment.from) + gapStart
                    const x1 = valueScale(segment.to) - gapEnd
                    return (
                      <path
                        key={segmentKey(segment.seriesIndex)}
                        d={roundedHorizontalBarPath(x0, barY, Math.max(0, x1 - x0), barThickness, radius)}
                        fill={colorFor(segment.seriesIndex)}
                        opacity={hoverIndex === null || hoverIndex === keyIndex ? 1 : 0.45}
                      />
                    )
                  }

                  const barX = isStacked
                    ? groupPos + thicknessOffset
                    : groupPos + thicknessOffset + segment.seriesIndex * (barThickness + BAR_GAP)
                  const y0 = valueScale(segment.from) - gapStart
                  const y1 = valueScale(segment.to) + gapEnd
                  return (
                    <path
                      key={segmentKey(segment.seriesIndex)}
                      d={roundedBarPath(barX, y1, barThickness, Math.max(0, y0 - y1), radius)}
                      fill={colorFor(segment.seriesIndex)}
                      opacity={hoverIndex === null || hoverIndex === keyIndex ? 1 : 0.45}
                    />
                  )
                })}

                <rect
                  x={isHorizontal ? 0 : groupPos}
                  y={isHorizontal ? groupPos : 0}
                  width={isHorizontal ? plotWidth : groupSize}
                  height={isHorizontal ? groupSize : plotHeight}
                  fill="transparent"
                  onMouseEnter={() => setHoverIndex(keyIndex)}
                  onMouseLeave={() => setHoverIndex(null)}
                />

                {isHorizontal ? (
                  <text x={-8} y={groupPos + groupSize / 2} textAnchor="end" dominantBaseline="middle" fontSize={10} fill={ink.secondaryText}>
                    {key}
                  </text>
                ) : (
                  <text x={groupPos + groupSize / 2} y={plotHeight + 16} textAnchor="middle" fontSize={10} fill={ink.secondaryText}>
                    {key}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      </svg>

      {hoverIndex !== null
        ? (() => {
            const anchor = tooltipAnchor(hoverIndex)
            return (
              <ChartTooltip x={anchor.x} y={anchor.y} visible>
                <p className="font-medium text-base-content">{keys[hoverIndex]}</p>
                {resolvedSeries.map((s, i) => (
                  <p key={s.id} className="flex items-center gap-1.5 text-base-content/70">
                    <span className="size-2 rounded-full" style={{ backgroundColor: colorFor(i) }} />
                    {s.label}: {valueFormatter(s.buckets[hoverIndex]?.value ?? 0)}
                  </p>
                ))}
              </ChartTooltip>
            )
          })()
        : null}

      {series && series.length >= 2 ? (
        <ChartLegend items={series.map((s, i) => ({ label: s.label, color: colorFor(i) }))} />
      ) : null}
    </div>
  )
}

function segmentKey(seriesIndex: number) {
  return `s${seriesIndex}`
}
