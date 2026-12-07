import type { ReactNode } from 'react'
import type { ColumnDef, Density, FilterValue } from '../types.js'
import { Search } from './icons.js'

function filterChipLabel<T>(column: ColumnDef<T>, value: FilterValue): string {
  if (column.filter?.type === 'multiSelect' && Array.isArray(value)) {
    const options = column.filter.options ?? []
    const labels = value.map((v) => options.find((o) => o.value === v)?.label ?? v)
    return `${column.name}: ${labels.join(', ')}`
  }
  return `${column.name}: "${value}"`
}

export function isFilterActive(value: FilterValue | undefined): boolean {
  if (value === undefined) return false
  return Array.isArray(value) ? value.length > 0 : value.trim().length > 0
}

export function GridToolbar<T>({
  searchable,
  search,
  onSearchChange,
  columns,
  density,
  onDensityChange,
  filters,
  onClearFilter,
  onClearAllFilters,
  globalFilters,
  toolbar,
}: {
  searchable: boolean
  search: string
  onSearchChange: (value: string) => void
  columns: ColumnDef<T>[]
  density: Density
  onDensityChange: (density: Density) => void
  filters: Record<string, FilterValue>
  onClearFilter: (columnId: string) => void
  onClearAllFilters: () => void
  globalFilters?: ReactNode
  toolbar?: ReactNode
}) {
  const activeFilterColumns = columns.filter((c) => isFilterActive(filters[c.columnId]))
  const hasActiveFilters = activeFilterColumns.length > 0 || search.trim().length > 0

  return (
    <div className="flex flex-col border-b border-base-300 bg-base-100">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {searchable ? (
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-base-content/40" />
              <input
                type="search"
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search..."
                className="input input-bordered input-sm w-full pl-9"
                aria-label="Search rows"
              />
            </div>
          ) : null}
          {globalFilters}
        </div>

        <div className="flex items-center gap-2">
          {toolbar}
          <select
            value={density}
            onChange={(event) => onDensityChange(event.target.value as Density)}
            aria-label="Row density"
            className="select select-bordered select-sm"
          >
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </select>
        </div>
      </div>

      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-base-300 bg-base-200/40 px-3 py-2">
          {search.trim() ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="badge badge-outline gap-1.5 py-3"
            >
              Search: "{search.trim()}"
              <span aria-hidden>×</span>
            </button>
          ) : null}
          {activeFilterColumns.map((column) => (
            <button
              key={column.columnId}
              type="button"
              onClick={() => onClearFilter(column.columnId)}
              className="badge badge-outline gap-1.5 py-3"
            >
              {filterChipLabel(column, filters[column.columnId] as FilterValue)}
              <span aria-hidden>×</span>
            </button>
          ))}
          <button type="button" onClick={onClearAllFilters} className="btn btn-ghost btn-xs">
            Clear all
          </button>
        </div>
      ) : null}
    </div>
  )
}
