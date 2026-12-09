import { useEffect, useRef, useState } from 'react'
import { ChartLegend } from './ChartLegend.js'
import { ChartTooltip } from './ChartTooltip.js'
import { CHART_INK, categoricalColor, SEQUENTIAL_BLUE, type ColorScheme } from './palette.js'
import { formatCompactNumber, linearScale, niceTicks } from './scale.js'
import type { AggregateBucket } from './types.js'

export interface LineChartSeries {
  id: string
  label: string
  buckets: AggregateBucket[]
}

export interface PaperLineChartProps {
  buckets?: AggregateBucket[]
  series?: LineChartSeries[]
  /** Soft area fill under the line — only sensible with a single series. */
  areaFill?: boolean
  height?: number
  colorScheme?: ColorScheme
  valueFormatter?: (value: number) => string
  className?: string
}

const MARGIN = { top: 12, right: 16, bottom: 28, left: 44 }

export function PaperLineChart({
  buckets,
  series,
  areaFill = false,
  height = 220,
  colorScheme = 'light',
  valueFormatter = formatCompactNumber,
  className,
}: PaperLineChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(480)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const sync = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth)
    }
    sync()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const resolvedSeries: LineChartSeries[] = series ?? [{ id: 'value', label: 'Value', buckets: buckets ?? [] }]
  const keys = resolvedSeries[0]?.buckets.map((b) => b.key) ?? []
  const ink = CHART_INK[colorScheme]

  const plotWidth = width - MARGIN.left - MARGIN.right
  const plotHeight = height - MARGIN.top - MARGIN.bottom

  const allValues = resolvedSeries.flatMap((s) => s.buckets.map((b) => b.value))
  const maxValue = allValues.length > 0 ? Math.max(...allValues, 0) : 0
  const minValue = allValues.length > 0 ? Math.min(...allValues, 0) : 0
  const ticks = niceTicks(minValue, maxValue || 1)
  const yDomain: [number, number] = [ticks[0] ?? 0, ticks[ticks.length - 1] ?? 1]

  const xScale = linearScale([0, Math.max(1, keys.length - 1)], [0, plotWidth])
  const yScale = linearScale(yDomain, [plotHeight, 0])

  const colorFor = (seriesIndex: number) =>
    series ? categoricalColor(seriesIndex, colorScheme) : SEQUENTIAL_BLUE[450]

  const linePath = (s: LineChartSeries) =>
    s.buckets.map((b, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(b.value)}`).join(' ')

  const areaPath = (s: LineChartSeries) => {
    const line = s.buckets.map((b, i) => `${xScale(i)} ${yScale(b.value)}`).join(' L ')
    return `M ${xScale(0)} ${yScale(0)} L ${line} L ${xScale(s.buckets.length - 1)} ${yScale(0)} Z`
  }

  const handleMove = (event: React.MouseEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const scaleX = bounds.width > 0 ? width / bounds.width : 1
    const relativeX = (event.clientX - bounds.left) * scaleX - MARGIN.left
    const index = Math.round((relativeX / Math.max(plotWidth, 1)) * Math.max(1, keys.length - 1))
    setHoverIndex(Math.min(Math.max(index, 0), keys.length - 1))
  }

  return (
    <div ref={containerRef} className={['relative', className].filter(Boolean).join(' ')}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Line chart"
        ref={(el) => {
          if (el) setWidth(el.clientWidth)
        }}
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
          <line x1={0} x2={plotWidth} y1={yScale(0)} y2={yScale(0)} stroke={ink.baseline} strokeWidth={1} />

          {resolvedSeries.map((s, seriesIndex) => (
            <g key={s.id}>
              {areaFill && resolvedSeries.length === 1 ? (
                <path d={areaPath(s)} fill={colorFor(seriesIndex)} opacity={0.1} stroke="none" />
              ) : null}
              <path d={linePath(s)} fill="none" stroke={colorFor(seriesIndex)} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              {hoverIndex !== null ? (
                <circle
                  cx={xScale(hoverIndex)}
                  cy={yScale(s.buckets[hoverIndex]?.value ?? 0)}
                  r={4}
                  fill={colorFor(seriesIndex)}
                  stroke={ink.surface}
                  strokeWidth={2}
                />
              ) : null}
            </g>
          ))}

          {hoverIndex !== null ? (
            <line x1={xScale(hoverIndex)} x2={xScale(hoverIndex)} y1={0} y2={plotHeight} stroke={ink.baseline} strokeWidth={1} strokeDasharray="3 3" />
          ) : null}

          {keys.map((key, i) =>
            i === 0 || i === keys.length - 1 || i === hoverIndex ? (
              <text key={key} x={xScale(i)} y={plotHeight + 16} textAnchor="middle" fontSize={10} fill={ink.secondaryText}>
                {key}
              </text>
            ) : null,
          )}

          <rect
            x={0}
            y={0}
            width={plotWidth}
            height={plotHeight}
            fill="transparent"
            onMouseMove={handleMove}
            onMouseLeave={() => setHoverIndex(null)}
          />
        </g>
      </svg>

      {hoverIndex !== null ? (
        <ChartTooltip x={MARGIN.left + xScale(hoverIndex)} y={MARGIN.top + yScale(resolvedSeries[0]?.buckets[hoverIndex]?.value ?? 0)} visible>
          <p className="font-medium text-base-content">{keys[hoverIndex]}</p>
          {resolvedSeries.map((s, i) => (
            <p key={s.id} className="flex items-center gap-1.5 text-base-content/70">
              <span className="size-2 rounded-full" style={{ backgroundColor: colorFor(i) }} />
              {s.label}: {valueFormatter(s.buckets[hoverIndex]?.value ?? 0)}
            </p>
          ))}
        </ChartTooltip>
      ) : null}

      {series && series.length >= 2 ? (
        <ChartLegend items={series.map((s, i) => ({ label: s.label, color: colorFor(i) }))} />
      ) : null}
    </div>
  )
}
