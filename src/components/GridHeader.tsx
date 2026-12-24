import type { CSSProperties } from 'react'
import { SortableContext, horizontalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ColumnDef, FilterValue, RowSelectionMode, SortState } from '../types.js'
import { ColumnMenu } from './ColumnMenu.js'
import { GridFilterRow } from './GridFilterRow.js'
import { ChevronDown, ChevronsUpDown, ChevronUp, GripVertical } from './icons.js'
import { computePinnedLayout } from './pinnedOffsets.js'

function pinnedHeaderClass(pinned: ColumnDef<unknown>['pinned']) {
  const solidBg = 'bg-base-200/95'
  if (pinned === 'right') return `sticky z-10 ${solidBg} shadow-[inset_1px_0_0_theme(colors.base-300)]`
  if (pinned === 'left') return `sticky z-10 ${solidBg} shadow-[inset_-1px_0_0_theme(colors.base-300)]`
  return ''
}

function HeaderCell<T>({
  column,
  sort,
  onToggleSort,
  columnReorder,
  width,
  pinnedStyle,
  portal = true,
  onPin,
}: {
  column: ColumnDef<T>
  sort: SortState | null
  onToggleSort: (columnId: string) => void
  columnReorder: boolean
  width: number | undefined
  pinnedStyle?: CSSProperties
  portal?: boolean
  onPin: (pinned: 'left' | 'right' | null) => void
}) {
  const sortable = useSortable({ id: column.columnId, disabled: !columnReorder })
  const isSorted = sort?.field === column.columnId

  return (
    <th
      ref={sortable.setNodeRef}
      data-column-id={column.columnId}
      style={{
        width,
        minWidth: column.minWidth,
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
        ...pinnedStyle,
      }}
      className={[
        'border-b border-base-300 bg-base-200/70 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-base-content/70',
        column.align === 'right' ? 'text-right' : 'text-left',
        sortable.isDragging ? 'opacity-60' : '',
        pinnedHeaderClass(column.pinned),
      ].join(' ')}
    >
      <div className="flex items-center gap-1.5">
        {columnReorder ? (
          <button
            type="button"
            className="cursor-grab touch-none text-base-content/30 hover:text-base-content/60"
            aria-label={`Reorder ${column.name}`}
            {...sortable.attributes}
            {...sortable.listeners}
          >
            <GripVertical className="size-3.5" />
          </button>
        ) : null}

        {column.sortable ? (
          <button
            type="button"
            onClick={() => onToggleSort(column.columnId)}
            className="flex items-center gap-1 hover:text-base-content"
          >
            <span className="truncate">{column.name}</span>
            {isSorted ? (
              sort?.direction === 'asc' ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )
            ) : (
              <ChevronsUpDown className="size-3.5 opacity-40" />
            )}
          </button>
        ) : (
          <span className="truncate">{column.name}</span>
        )}

        <span className="ml-auto">
          <ColumnMenu column={column} effectivePinned={column.pinned} portal={portal} onPin={onPin} />
        </span>
      </div>
    </th>
  )
}

export function GridHeader<T>({
  columns,
  sort,
  onToggleSort,
  filters,
  onFilterChange,
  columnReorder,
  showRowNumbers,
  rowSelection,
  allSelected,
  onToggleSelectAll,
  stickyHeader,
  columnWidths,
  portal = true,
  onColumnPin,
}: {
  columns: ColumnDef<T>[]
  sort: SortState | null
  onToggleSort: (columnId: string) => void
  filters: Record<string, FilterValue>
  onFilterChange: (columnId: string, value: FilterValue) => void
  columnReorder: boolean
  showRowNumbers: boolean
  rowSelection: RowSelectionMode
  allSelected: boolean
  onToggleSelectAll: () => void
  stickyHeader: boolean
  columnWidths: Record<string, number>
  portal?: boolean
  onColumnPin: (columnId: string, pinned: 'left' | 'right' | null) => void
}) {
  const pinnedLayout = computePinnedLayout(columns, columnWidths, rowSelection !== 'none', showRowNumbers)

  const headRow = (
    <tr>
      {rowSelection === 'multi' ? (
        <th
          style={pinnedLayout.hasLeftPinned ? { left: pinnedLayout.selectionLeft } : undefined}
          className={`w-10 border-b border-base-300 bg-base-200/70 px-3 py-2 ${pinnedLayout.hasLeftPinned ? 'sticky z-10 bg-base-200/95' : ''}`}
        >
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={allSelected}
            onChange={onToggleSelectAll}
            aria-label="Select all rows"
          />
        </th>
      ) : rowSelection === 'single' ? (
        <th
          style={pinnedLayout.hasLeftPinned ? { left: pinnedLayout.selectionLeft } : undefined}
          className={`w-10 border-b border-base-300 bg-base-200/70 px-3 py-2 ${pinnedLayout.hasLeftPinned ? 'sticky z-10 bg-base-200/95' : ''}`}
        >
          <span className="sr-only">Select</span>
        </th>
      ) : null}
      {showRowNumbers ? (
        <th
          style={pinnedLayout.hasLeftPinned ? { left: pinnedLayout.rowNumberLeft } : undefined}
          className={`w-10 border-b border-base-300 bg-base-200/70 px-3 py-2 text-right text-xs font-semibold text-base-content/50 ${pinnedLayout.hasLeftPinned ? 'sticky z-10 bg-base-200/95' : ''}`}
        >
          #
        </th>
      ) : null}
      <SortableContext items={columns.map((c) => c.columnId)} strategy={horizontalListSortingStrategy}>
        {columns.map((column) => (
          <HeaderCell
            key={column.columnId}
            column={column}
            sort={sort}
            onToggleSort={onToggleSort}
            columnReorder={columnReorder}
            width={columnWidths[column.columnId]}
            pinnedStyle={pinnedLayout.offsets[column.columnId]}
            portal={portal}
            onPin={(pinned) => onColumnPin(column.columnId, pinned)}
          />
        ))}
      </SortableContext>
    </tr>
  )

  return (
    <thead className={stickyHeader ? 'sticky top-0 z-20 bg-base-100' : undefined}>
      {headRow}
      <GridFilterRow
        columns={columns}
        filters={filters}
        onFilterChange={onFilterChange}
        showRowNumbers={showRowNumbers}
        rowSelectionColumn={rowSelection !== 'none'}
        pinnedLayout={pinnedLayout}
        portal={portal}
      />
    </thead>
  )
}
