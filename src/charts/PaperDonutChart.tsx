import { useState } from 'react'
import { ChartTooltip } from './ChartTooltip.js'
import { CHART_INK, categoricalColor, type ColorScheme } from './palette.js'
import { formatCompactNumber } from './scale.js'
import type { AggregateBucket } from './types.js'

export interface PaperDonutChartProps {
  buckets: AggregateBucket[]
  /** Label shown under the center total, e.g. "vouchers". */
  totalLabel?: string
  height?: number
  colorScheme?: ColorScheme
  valueFormatter?: (value: number) => string
  className?: string
}

const INNER_RADIUS_RATIO = 0.62
const SEGMENT_GAP_DEG = 1.5

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) }
}

function donutSlicePath(cx: number, cy: number, outerR: number, innerR: number, startDeg: number, endDeg: number) {
  if (endDeg - startDeg >= 359.99) {
    return [
      `M ${cx} ${cy - outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy + outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy - outerR}`,
      `M ${cx} ${cy - innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy + innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy - innerR}`,
      'Z',
    ].join(' ')
  }
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  const o1 = polarToCartesian(cx, cy, outerR, endDeg)
  const o2 = polarToCartesian(cx, cy, outerR, startDeg)
  const i1 = polarToCartesian(cx, cy, innerR, startDeg)
  const i2 = polarToCartesian(cx, cy, innerR, endDeg)
  return [
    `M ${o1.x} ${o1.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 0 ${o2.x} ${o2.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 1 ${i2.x} ${i2.y}`,
    'Z',
  ].join(' ')
}

export function PaperDonutChart({
  buckets,
  totalLabel,
  height = 220,
  colorScheme = 'light',
  valueFormatter = formatCompactNumber,
  className,
}: PaperDonutChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const ink = CHART_INK[colorScheme]

  const total = buckets.reduce((sum, b) => sum + b.value, 0)
  const outerR = height / 2 - 4
  const innerR = outerR * INNER_RADIUS_RATIO
  const cx = outerR + 4
  const cy = height / 2

  let cursor = 0
  const slices = buckets.map((bucket, index) => {
    const fraction = total > 0 ? bucket.value / total : 0
    const startDeg = cursor * 360 + (index > 0 ? SEGMENT_GAP_DEG / 2 : 0)
    cursor += fraction
    const endDeg = cursor * 360 - (index < buckets.length - 1 ? SEGMENT_GAP_DEG / 2 : 0)
    return { bucket, startDeg, endDeg: Math.max(endDeg, startDeg), fraction, color: categoricalColor(index, colorScheme) }
  })

  return (
    <div className={['flex flex-wrap items-center gap-6', className].filter(Boolean).join(' ')}>
      <div className="relative shrink-0" style={{ width: outerR * 2 + 8, height }}>
        <svg width={outerR * 2 + 8} height={height} role="img" aria-label="Donut chart">
          {slices.map((slice, index) =>
            slice.endDeg > slice.startDeg ? (
              <path
                key={`${slice.bucket.key}-${index}`}
                d={donutSlicePath(cx, cy, outerR, innerR, slice.startDeg, slice.endDeg)}
                fill={slice.color}
                opacity={hoverIndex === null || hoverIndex === index ? 1 : 0.4}
                onMouseEnter={() => setHoverIndex(index)}
                onMouseLeave={() => setHoverIndex(null)}
              />
            ) : null,
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-semibold tabular-nums text-base-content">
            {valueFormatter(total)}
          </span>
          {totalLabel ? <span className="text-xs text-base-content/50">{totalLabel}</span> : null}
        </div>
        {hoverIndex !== null ? (
          <ChartTooltip x={cx} y={cy - outerR} visible>
            <p className="flex items-center gap-1.5 font-medium text-base-content">
              <span className="size-2 rounded-full" style={{ backgroundColor: slices[hoverIndex].color }} />
              {slices[hoverIndex].bucket.key}
            </p>
            <p className="text-base-content/70">
              {valueFormatter(slices[hoverIndex].bucket.value)} · {Math.round(slices[hoverIndex].fraction * 100)}%
            </p>
          </ChartTooltip>
        ) : null}
      </div>

      <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
        {slices.map((slice, index) => (
          <li
            key={slice.bucket.key}
            onMouseEnter={() => setHoverIndex(index)}
            onMouseLeave={() => setHoverIndex(null)}
            className="flex items-center gap-2 text-xs"
            style={{ opacity: hoverIndex === null || hoverIndex === index ? 1 : 0.5 }}
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} aria-hidden />
            <span className="truncate text-base-content/80">{slice.bucket.key}</span>
            <span className="ml-auto shrink-0 font-mono tabular-nums" style={{ color: ink.secondaryText }}>
              {valueFormatter(slice.bucket.value)} · {Math.round(slice.fraction * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
