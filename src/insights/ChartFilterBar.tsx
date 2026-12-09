import { MultiSelectFilter } from '../components/GridFilterRow.js'
import type { ColumnDef, FilterValue } from '../types.js'

/**
 * Lets the user slice a chart's query down before saving it — the filter
 * travels with the saved config (`SavedChartConfig.query.filters`), so a
 * dashboard widget built from it re-applies the same slice against the full
 * backend dataset rather than just whatever page the grid happened to show.
 */
export function ChartFilterBar<T>({
  columns,
  filters,
  onFilterChange,
}: {
  columns: ColumnDef<T>[]
  filters: Record<string, FilterValue>
  onFilterChange: (columnId: string, value: FilterValue) => void
}) {
  const filterable = columns.filter((c) => c.filter)
  if (filterable.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-base-content/60">Filter</span>
      {filterable.map((column) => (
        <div key={column.columnId}>
          {column.filter?.type === 'text' ? (
            <input
              type="text"
              value={typeof filters[column.columnId] === 'string' ? (filters[column.columnId] as string) : ''}
              onChange={(event) => onFilterChange(column.columnId, event.target.value)}
              placeholder={column.name}
              className="input input-bordered input-sm w-full"
              aria-label={`Filter ${column.name}`}
            />
          ) : (
            <MultiSelectFilter column={column} value={filters[column.columnId]} onChange={onFilterChange} portal={false} />
          )}
        </div>
      ))}
    </div>
  )
}
