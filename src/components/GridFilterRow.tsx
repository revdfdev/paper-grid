import * as Popover from '@radix-ui/react-popover'
import type { ColumnDef, FilterValue } from '../types.js'
import { ChevronDown } from './icons.js'
import type { PinnedLayout } from './pinnedOffsets.js'

function pinnedFilterCellClass(pinned: ColumnDef<unknown>['pinned']) {
  if (pinned === 'right') return 'sticky z-10 bg-base-100 shadow-[inset_1px_0_0_theme(colors.base-300)]'
  if (pinned === 'left') return 'sticky z-10 bg-base-100 shadow-[inset_-1px_0_0_theme(colors.base-300)]'
  return ''
}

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
  pinnedLayout,
  portal = true,
}: {
  columns: ColumnDef<T>[]
  filters: Record<string, FilterValue>
  onFilterChange: (columnId: string, value: FilterValue) => void
  showRowNumbers: boolean
  rowSelectionColumn: boolean
  pinnedLayout?: PinnedLayout
  portal?: boolean
}) {
  const hasAnyFilter = columns.some((c) => c.filter)
  if (!hasAnyFilter) return null

  const stickyLeft = pinnedLayout?.hasLeftPinned

  return (
    <tr className="bg-base-100">
      {rowSelectionColumn ? (
        <td
          style={stickyLeft ? { left: pinnedLayout.selectionLeft } : undefined}
          className={`border-b border-base-300 px-3 py-1.5 ${stickyLeft ? 'sticky z-10 bg-base-100' : ''}`}
        />
      ) : null}
      {showRowNumbers ? (
        <td
          style={stickyLeft ? { left: pinnedLayout.rowNumberLeft } : undefined}
          className={`border-b border-base-300 px-3 py-1.5 ${stickyLeft ? 'sticky z-10 bg-base-100' : ''}`}
        />
      ) : null}
      {columns.map((column) => (
        <td
          key={column.columnId}
          style={pinnedLayout?.offsets[column.columnId]}
          className={`border-b border-base-300 px-2 py-1.5 ${pinnedFilterCellClass(column.pinned)}`}
        >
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
            <MultiSelectFilter column={column} value={filters[column.columnId]} onChange={onFilterChange} portal={portal} />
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
  portal = true,
}: {
  column: ColumnDef<T>
  value: FilterValue | undefined
  onChange: (columnId: string, value: FilterValue) => void
  portal?: boolean
}) {
  const selected = Array.isArray(value) ? value : []
  const options = column.filter?.options ?? []

  const content = (
    <Popover.Content
      align="start"
      sideOffset={6}
      className="z-[60] w-56 rounded-xl border border-base-300 bg-base-100 p-2 shadow-lg"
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
  )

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
      {portal ? <Popover.Portal>{content}</Popover.Portal> : content}
    </Popover.Root>
  )
}
