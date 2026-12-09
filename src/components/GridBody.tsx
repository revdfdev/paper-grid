import type { ReactNode } from 'react'
import type { ColumnDef, CellPosition, Density, RowId, RowSelectionMode } from '../types.js'
import { AlertTriangle } from './icons.js'
import { computePinnedLayout } from './pinnedOffsets.js'

function pinnedClass(pinned: ColumnDef<unknown>['pinned'], isBody: boolean, selected = false) {
  const selectedBg = selected ? 'bg-gradient-to-r from-primary/5 to-primary/5' : ''
  const solidBg = isBody ? `bg-base-100 group-hover:bg-base-200 ${selectedBg}` : ''
  if (pinned === 'right') {
    return `sticky z-10 shadow-[inset_1px_0_0_theme(colors.base-300)] ${solidBg}`
  }
  if (pinned === 'left') {
    return `sticky z-10 shadow-[inset_-1px_0_0_theme(colors.base-300)] ${solidBg}`
  }
  return ''
}

export function GridBody<T>({
  columns,
  rows,
  getRowId,
  isLoading,
  skeletonRows,
  isError,
  error,
  onRetry,
  emptyMessage,
  emptyAction,
  isFiltered,
  onClearFilters,
  showRowNumbers,
  startIndex,
  rowSelection,
  selectedRowIds,
  onToggleRowSelected,
  cellSelection,
  selectedCell,
  onSelectCell,
  density,
  colSpan,
  columnWidths = {},
  getErrorMessage,
}: {
  columns: ColumnDef<T>[]
  rows: T[]
  getRowId: (row: T) => RowId
  isLoading: boolean
  skeletonRows: number
  isError: boolean
  error: unknown
  onRetry?: () => void
  emptyMessage: string
  emptyAction?: ReactNode
  isFiltered: boolean
  onClearFilters: () => void
  showRowNumbers: boolean
  startIndex: number
  rowSelection: RowSelectionMode
  selectedRowIds: Set<RowId>
  onToggleRowSelected: (rowId: RowId) => void
  cellSelection: boolean
  selectedCell: CellPosition | null
  onSelectCell: (position: CellPosition) => void
  density: Density
  colSpan: number
  columnWidths?: Record<string, number>
  getErrorMessage: (error: unknown) => string
}) {
  const cellPad = density === 'compact' ? 'px-3 py-1.5' : 'px-3 py-2.5'
  const pinnedLayout = computePinnedLayout(columns, columnWidths, rowSelection !== 'none', showRowNumbers)

  if (isLoading) {
    return (
      <tbody aria-busy="true">
        {Array.from({ length: skeletonRows }, (_, i) => (
          <tr key={i}>
            {rowSelection !== 'none' ? <td className={`${cellPad} w-10 border-b border-base-300`} /> : null}
            {showRowNumbers ? <td className={`${cellPad} w-10 border-b border-base-300`} /> : null}
            {columns.map((column) => (
              <td key={column.columnId} className={`${cellPad} border-b border-base-300`}>
                <div className="skeleton h-3.5 w-full max-w-40" />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    )
  }

  if (isError) {
    return (
      <tbody>
        <tr>
          <td colSpan={colSpan} className="p-8 text-center">
            <div className="flex flex-col items-center gap-2 text-error">
              <AlertTriangle className="size-5" />
              <span className="text-sm">{getErrorMessage(error)}</span>
              {onRetry ? (
                <button type="button" onClick={onRetry} className="btn btn-outline btn-xs mt-1">
                  Retry
                </button>
              ) : null}
            </div>
          </td>
        </tr>
      </tbody>
    )
  }

  if (rows.length === 0) {
    return (
      <tbody>
        <tr>
          <td colSpan={colSpan} className="p-8 text-center text-sm text-base-content/60">
            <div className="flex flex-col items-center gap-3">
              <span>{isFiltered ? 'No records match your search or filters.' : emptyMessage}</span>
              {isFiltered ? (
                <button type="button" onClick={onClearFilters} className="btn btn-outline btn-xs">
                  Clear search and filters
                </button>
              ) : (
                emptyAction
              )}
            </div>
          </td>
        </tr>
      </tbody>
    )
  }

  return (
    <tbody>
      {rows.map((row, index) => {
        const rowId = getRowId(row)
        const selected = selectedRowIds.has(rowId)
        return (
          <tr
            key={rowId}
            className={`group transition-colors hover:bg-base-200/50 ${selected ? 'bg-primary/5' : ''}`}
          >
            {rowSelection !== 'none' ? (
              <td
                style={pinnedLayout.hasLeftPinned ? { left: pinnedLayout.selectionLeft } : undefined}
                className={`${cellPad} w-10 ${pinnedLayout.hasLeftPinned ? `sticky z-10 bg-base-100 group-hover:bg-base-200 ${selected ? 'bg-gradient-to-r from-primary/5 to-primary/5' : ''}` : ''}`}
              >
                <input
                  type={rowSelection === 'single' ? 'radio' : 'checkbox'}
                  className={rowSelection === 'single' ? 'radio radio-sm' : 'checkbox checkbox-sm'}
                  checked={selected}
                  onChange={() => onToggleRowSelected(rowId)}
                  aria-label="Select row"
                />
              </td>
            ) : null}
            {showRowNumbers ? (
              <td
                style={pinnedLayout.hasLeftPinned ? { left: pinnedLayout.rowNumberLeft } : undefined}
                className={`${cellPad} w-10 text-right font-mono text-xs text-base-content/40 ${pinnedLayout.hasLeftPinned ? `sticky z-10 bg-base-100 group-hover:bg-base-200 ${selected ? 'bg-gradient-to-r from-primary/5 to-primary/5' : ''}` : ''}`}
              >
                {startIndex + index + 1}
              </td>
            ) : null}
            {columns.map((column) => {
              const isSelectedCell =
                cellSelection && selectedCell?.rowId === rowId && selectedCell?.columnId === column.columnId
              return (
                <td
                  key={column.columnId}
                  data-column-id={column.columnId}
                  style={pinnedLayout.offsets[column.columnId]}
                  onClick={cellSelection ? () => onSelectCell({ rowId, columnId: column.columnId }) : undefined}
                  className={[
                    cellPad,
                    'text-sm text-base-content',
                    column.align === 'right' ? 'text-right font-mono tabular-nums' : 'text-left',
                    cellSelection ? 'cursor-cell' : '',
                    isSelectedCell ? 'ring-2 ring-inset ring-primary' : '',
                    pinnedClass(column.pinned, true, selected),
                  ].join(' ')}
                >
                  <span data-cell-content className="inline-block max-w-full align-middle">
                    {column.render(row)}
                  </span>
                </td>
              )
            })}
          </tr>
        )
      })}
    </tbody>
  )
}
