import type { ColumnDef } from '../types.js'
import { ColumnChooser } from './ColumnChooser.js'
import { BarChartIcon } from './icons.js'

export function GridRail<T>({
  onOpenInsights,
  columnChooser,
  columns,
  hiddenColumnIds,
  portal = true,
  onToggleColumn,
}: {
  onOpenInsights?: () => void
  columnChooser: boolean
  columns: ColumnDef<T>[]
  hiddenColumnIds: Set<string>
  portal?: boolean
  onToggleColumn: (columnId: string) => void
}) {
  if (!onOpenInsights && !columnChooser) return null

  return (
    <div className="flex w-10 shrink-0 flex-col items-center gap-1 pt-1">
      {onOpenInsights ? (
        <div className="tooltip tooltip-left" data-tip="Insights">
          <button
            type="button"
            onClick={onOpenInsights}
            aria-label="Insights"
            className="flex size-9 items-center justify-center rounded-md text-base-content/50 transition-colors hover:bg-base-200 hover:text-base-content"
          >
            <BarChartIcon className="size-4" />
          </button>
        </div>
      ) : null}
      {columnChooser ? (
        <ColumnChooser columns={columns} hiddenColumnIds={hiddenColumnIds} portal={portal} onToggle={onToggleColumn} iconOnly />
      ) : null}
    </div>
  )
}
