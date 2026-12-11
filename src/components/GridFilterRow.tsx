import * as Popover from '@radix-ui/react-popover'
import { useEffect, useRef, useState } from 'react'
import type { ColumnDef, ColumnFilterDef, FilterOption, FilterValue } from '../types.js'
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
  const loadOptions = column.filter?.loadOptions
  const toggle = (optionValue: string) =>
    onChange(
      column.columnId,
      selected.includes(optionValue) ? selected.filter((v) => v !== optionValue) : [...selected, optionValue],
    )

  const content = (
    <Popover.Content
      align="start"
      sideOffset={6}
      className="z-[60] w-56 rounded-xl border border-base-300 bg-base-100 p-2 shadow-lg"
    >
      {loadOptions ? (
        <SearchedOptions columnName={column.name} loadOptions={loadOptions} selected={selected} onToggle={toggle} />
      ) : (
        <OptionList options={column.filter?.options ?? []} selected={selected} onToggle={toggle} />
      )}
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

const SEARCH_DELAY_MS = 300

function SearchedOptions({
  columnName,
  loadOptions,
  selected,
  onToggle,
}: {
  columnName: string
  loadOptions: NonNullable<ColumnFilterDef['loadOptions']>
  selected: string[]
  onToggle: (value: string) => void
}) {
  const [search, setSearch] = useState('')
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error' } | { status: 'done'; options: FilterOption[] }
  >({ status: 'loading' })
  const loadRef = useRef(loadOptions)
  loadRef.current = loadOptions

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    const timer = setTimeout(
      () => {
        loadRef.current(search.trim(), controller.signal).then(
          (options) => {
            if (!controller.signal.aborted) setState({ status: 'done', options })
          },
          () => {
            if (!controller.signal.aborted) setState({ status: 'error' })
          },
        )
      },
      search ? SEARCH_DELAY_MS : 0,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [search])

  return (
    <>
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search"
        aria-label={`Search ${columnName}`}
        className="input input-bordered input-xs mb-1.5 w-full"
        autoFocus
      />
      {state.status === 'loading' ? (
        <p className="px-2 py-1.5 text-sm text-base-content/50">Loading...</p>
      ) : state.status === 'error' ? (
        <p role="alert" className="px-2 py-1.5 text-sm text-error">
          Could not load options
        </p>
      ) : state.options.length === 0 ? (
        <p className="px-2 py-1.5 text-sm text-base-content/50">No matches</p>
      ) : (
        <OptionList options={state.options} selected={selected} onToggle={onToggle} />
      )}
    </>
  )
}

function OptionList({
  options,
  selected,
  onToggle,
}: {
  options: FilterOption[]
  selected: string[]
  onToggle: (value: string) => void
}) {
  return (
    <ul className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
      {options.map((option) => (
        <li key={option.value}>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-base-200">
            <input
              type="checkbox"
              className="checkbox checkbox-sm"
              checked={selected.includes(option.value)}
              onChange={() => onToggle(option.value)}
            />
            <span className="truncate">{option.label}</span>
          </label>
        </li>
      ))}
    </ul>
  )
}
