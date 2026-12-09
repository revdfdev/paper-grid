import { useState } from 'react'
import { ChartTooltip } from './ChartTooltip.js'
import { CHART_INK, SEQUENTIAL_BLUE, type ColorScheme } from './palette.js'
import { formatCompactNumber } from './scale.js'
import { useContainerWidth } from './useContainerWidth.js'

export interface HeatmapCell {
  row: string
  col: string
  value: number
}

export interface PaperHeatmapChartProps {
  cells: HeatmapCell[]
  rows: string[]
  cols: string[]
  height?: number
  colorScheme?: ColorScheme
  valueFormatter?: (value: number) => string
  className?: string
}

const CELL_GAP = 2
const ROW_LABEL_WIDTH = 96
const COL_LABEL_HEIGHT = 28
const SEQUENTIAL_STEPS = [100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700] as const

function sequentialColorFor(normalized: number): string {
  const index = Math.round(Math.min(1, Math.max(0, normalized)) * (SEQUENTIAL_STEPS.length - 1))
  return SEQUENTIAL_BLUE[SEQUENTIAL_STEPS[index]]
}

export function PaperHeatmapChart({
  cells,
  rows,
  cols,
  height = 260,
  colorScheme = 'light',
  valueFormatter = formatCompactNumber,
  className,
}: PaperHeatmapChartProps) {
  const { ref: containerRef, width } = useContainerWidth(480)
  const [hover, setHover] = useState<{ row: string; col: string; value: number } | null>(null)
  const ink = CHART_INK[colorScheme]

  const valueByKey = new Map(cells.map((c) => [`${c.row}\u0000${c.col}`, c.value]))
  const maxValue = Math.max(...cells.map((c) => c.value), 0)

  const plotWidth = Math.max(width - ROW_LABEL_WIDTH, 1)
  const plotHeight = Math.max(height - COL_LABEL_HEIGHT, 1)
  const cellWidth = cols.length > 0 ? plotWidth / cols.length : 0
  const cellHeight = rows.length > 0 ? plotHeight / rows.length : 0

  return (
    <div ref={containerRef} className={['relative', className].filter(Boolean).join(' ')}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Heatmap"
      >
        <g transform={`translate(${ROW_LABEL_WIDTH},${COL_LABEL_HEIGHT})`}>
          {cols.map((col, colIndex) => (
            <text
              key={`${col}-${colIndex}`}
              x={colIndex * cellWidth + cellWidth / 2}
              y={-10}
              textAnchor="middle"
              fontSize={10}
              fill={ink.secondaryText}
            >
              {col}
            </text>
          ))}
          {rows.map((row, rowIndex) => (
            <text key={`${row}-${rowIndex}`} x={-8} y={rowIndex * cellHeight + cellHeight / 2} textAnchor="end" dominantBaseline="middle" fontSize={10} fill={ink.secondaryText}>
              {row}
            </text>
          ))}

          {rows.map((row, rowIndex) =>
            cols.map((col, colIndex) => {
              const value = valueByKey.get(`${row}\u0000${col}`) ?? 0
              const normalized = maxValue > 0 ? value / maxValue : 0
              const isHovered = hover?.row === row && hover?.col === col
              return (
                <rect
                  key={`${row}-${rowIndex}-${col}-${colIndex}`}
                  x={colIndex * cellWidth + CELL_GAP / 2}
                  y={rowIndex * cellHeight + CELL_GAP / 2}
                  width={Math.max(0, cellWidth - CELL_GAP)}
                  height={Math.max(0, cellHeight - CELL_GAP)}
                  rx={3}
                  fill={sequentialColorFor(normalized)}
                  stroke={isHovered ? ink.primaryText : 'none'}
                  strokeWidth={isHovered ? 1.5 : 0}
                  onMouseEnter={() => setHover({ row, col, value })}
                  onMouseLeave={() => setHover(null)}
                />
              )
            }),
          )}
        </g>
      </svg>

      {hover ? (
        <ChartTooltip
          x={ROW_LABEL_WIDTH + (cols.indexOf(hover.col) + 0.5) * cellWidth}
          y={COL_LABEL_HEIGHT + rows.indexOf(hover.row) * cellHeight}
          visible
        >
          <p className="font-medium text-base-content">
            {hover.row} · {hover.col}
          </p>
          <p className="text-base-content/70">{valueFormatter(hover.value)}</p>
        </ChartTooltip>
      ) : null}
    </div>
  )
}
