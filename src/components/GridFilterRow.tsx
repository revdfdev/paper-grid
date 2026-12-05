import * as Popover from '@radix-ui/react-popover'
import type { ColumnDef, FilterValue } from '../types.js'
import { ChevronDown } from './icons.js'

/**
 * A real, always-visible filter row under the header — not a funnel icon
 * hidden inside the column label. Text columns get an inline input; multiSelect
 * columns get a dropdown button that shows the current selection count.
 */
export function GridFilterRow<T>({
  columns,
  filters,
  onFilterChange,
  showRowNumbers,
  rowSelectionColumn,
}: {
  columns: ColumnDef<T>[]
  filters: Record<string, FilterValue>
  onFilterChange: (columnId: string, value: FilterValue) => void
  showRowNumbers: boolean
  rowSelectionColumn: boolean
}) {
  const hasAnyFilter = columns.some((c) => c.filter)
  if (!hasAnyFilter) return null

  return (
    <tr className="bg-base-100">
      {rowSelectionColumn ? <td className="border-b border-base-300 px-3 py-1.5" /> : null}
      {showRowNumbers ? <td className="border-b border-base-300 px-3 py-1.5" /> : null}
      {columns.map((column) => (
        <td key={column.columnId} className="border-b border-base-300 px-2 py-1.5">
          {column.filter?.type === 'text' ? (
            <input
              type="text"
              value={typeof filters[column.columnId] === 'string' ? (filters[column.columnId] as string) : ''}
              onChange={(event) => onFilterChange(column.columnId, event.target.value)}
              placeholder={`Filter ${column.name}`}
              className="input input-bordered input-xs w-full"
              aria-label={`Filter ${column.name}`}
            />
          ) : column.filter?.type === 'multiSelect' ? (
            <MultiSelectFilter column={column} value={filters[column.columnId]} onChange={onFilterChange} />
          ) : null}
        </td>
      ))}
    </tr>
  )
}

export function MultiSelectFilter<T>({
  column,
  value,
  onChange,
}: {
  column: ColumnDef<T>
  value: FilterValue | undefined
  onChange: (columnId: string, value: FilterValue) => void
}) {
  const selected = Array.isArray(value) ? value : []
  const options = column.filter?.options ?? []

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-1 rounded-lg border border-base-300 bg-base-100 px-2 py-1 text-xs hover:border-primary/40"
        >
          <span className={selected.length > 0 ? 'font-medium text-primary' : 'text-base-content/50'}>
            {selected.length > 0 ? `${selected.length} selected` : 'All'}
          </span>
          <ChevronDown className="size-3.5 text-base-content/40" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-56 rounded-xl border border-base-300 bg-base-100 p-2 shadow-lg"
        >
          <ul className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
            {options.map((option) => {
              const checked = selected.includes(option.value)
              return (
                <li key={option.value}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-base-200">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      checked={checked}
                      onChange={() =>
                        onChange(
                          column.columnId,
                          checked ? selected.filter((v) => v !== option.value) : [...selected, option.value],
                        )
                      }
                    />
                    <span className="truncate">{option.label}</span>
                  </label>
                </li>
              )
            })}
          </ul>
          {selected.length > 0 ? (
            <button
              type="button"
              onClick={() => onChange(column.columnId, [])}
              className="btn btn-ghost btn-xs mt-1 w-full"
            >
              Clear
            </button>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
