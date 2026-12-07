import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from './icons.js'

export function GridPagination({
  page,
  pageSize,
  pageSizeOptions,
  totalCount,
  onPageChange,
  onPageSizeChange,
  statusSlot,
}: {
  page: number
  pageSize: number
  pageSizeOptions: number[]
  totalCount: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  statusSlot?: ReactNode
}) {
  if (totalCount === 0) return null

  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize))
  const start = (page - 1) * pageSize + 1
  const end = Math.min(totalCount, page * pageSize)
  // A page past the end (rows removed while the page stayed) has no rows to count.
  const range = start > totalCount ? '0' : `${start}-${end}`

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-300 bg-base-100 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-3 text-base-content/60">
        {statusSlot}
        <span className="flex items-center gap-2 whitespace-nowrap">
          <span>Rows per page</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            aria-label="Rows per page"
            data-testid="paper-grid-page-size"
            className="select select-bordered select-xs"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className="whitespace-nowrap font-mono tabular-nums text-base-content/60">
          {range} of {totalCount}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="btn btn-ghost btn-sm btn-square text-base-content/70 hover:text-base-content disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="btn btn-ghost btn-sm btn-square text-base-content/70 hover:text-base-content disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
