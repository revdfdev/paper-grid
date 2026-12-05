import { CHART_INK, categoricalColor, type ColorScheme } from './palette.js'
import { formatCompactNumber, linearScale } from './scale.js'

export interface PaperStatTileProps {
  label: string
  value: number | string
  /** Signed; color depends on `upIsGood`. */
  deltaPercent?: number
  /** Whether an increase counts as good (default true) — flips delta color. */
  upIsGood?: boolean
  deltaPeriodLabel?: string
  /** 12-ish point sparkline, oldest to newest. */
  trend?: number[]
  colorScheme?: ColorScheme
}

const SPARKLINE_WIDTH = 72
const SPARKLINE_HEIGHT = 24

function Sparkline({ trend, scheme }: { trend: number[]; scheme: ColorScheme }) {
  if (trend.length < 2) return null
  const min = Math.min(...trend)
  const max = Math.max(...trend)
  const x = linearScale([0, trend.length - 1], [2, SPARKLINE_WIDTH - 2])
  const y = linearScale([min, max], [SPARKLINE_HEIGHT - 3, 3])
  const points = trend.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const last = trend[trend.length - 1]
  const ink = CHART_INK[scheme]

  return (
    <svg
      width={SPARKLINE_WIDTH}
      height={SPARKLINE_HEIGHT}
      viewBox={`0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`}
      aria-hidden
    >
      <polyline
        points={points}
        fill="none"
        stroke={ink.secondaryText}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={x(trend.length - 1)} cy={y(last)} r={4} fill={categoricalColor(0, scheme)} stroke={ink.surface} strokeWidth={2} />
    </svg>
  )
}

export function PaperStatTile({
  label,
  value,
  deltaPercent,
  upIsGood = true,
  deltaPeriodLabel,
  trend,
  colorScheme = 'light',
}: PaperStatTileProps) {
  const ink = CHART_INK[colorScheme]
  const displayValue = typeof value === 'number' ? formatCompactNumber(value) : value

  const hasDelta = deltaPercent !== undefined && deltaPercent !== 0
  const isIncrease = (deltaPercent ?? 0) > 0
  const isGoodDirection = isIncrease === upIsGood
  const deltaColor = hasDelta ? (isGoodDirection ? ink.successText : '#dc3c3d') : undefined

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-base-300 bg-base-100 p-4">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-base-content/60">{label}</p>
        <p className="mt-1 text-2xl font-semibold text-base-content">{displayValue}</p>
        {hasDelta ? (
          <p className="mt-1 text-xs font-medium" style={{ color: deltaColor }}>
            {isIncrease ? '▲' : '▼'} {Math.abs(deltaPercent!).toFixed(1)}%
            {deltaPeriodLabel ? <span className="text-base-content/50"> {deltaPeriodLabel}</span> : null}
          </p>
        ) : null}
      </div>
      {trend && trend.length >= 2 ? <Sparkline trend={trend} scheme={colorScheme} /> : null}
    </div>
  )
}
