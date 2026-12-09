import type { CSSProperties } from 'react'
import type { ColumnDef } from '../types.js'

const UTILITY_COL_WIDTH = 40
const FALLBACK_COL_WIDTH = 120

function colWidth<T>(column: ColumnDef<T>, columnWidths: Record<string, number>): number {
  return Math.max(columnWidths[column.columnId] ?? 0, column.minWidth ?? 0) || FALLBACK_COL_WIDTH
}

export interface PinnedLayout {
  hasLeftPinned: boolean
  selectionLeft: number
  rowNumberLeft: number
  offsets: Record<string, CSSProperties>
}

/** Computes cumulative sticky left/right offsets so multiple pinned columns never stack at 0px. */
export function computePinnedLayout<T>(
  columns: ColumnDef<T>[],
  columnWidths: Record<string, number>,
  hasSelection: boolean,
  hasRowNumbers: boolean,
): PinnedLayout {
  const hasLeftPinned = columns.some((c) => c.pinned === 'left')
  const selectionLeft = 0
  const rowNumberLeft = hasSelection ? UTILITY_COL_WIDTH : 0
  let leftCursor = rowNumberLeft + (hasRowNumbers ? UTILITY_COL_WIDTH : 0)

  const offsets: Record<string, CSSProperties> = {}
  for (const col of columns) {
    if (col.pinned === 'left') {
      offsets[col.columnId] = { left: leftCursor }
      leftCursor += colWidth(col, columnWidths)
    }
  }

  let rightCursor = 0
  for (let i = columns.length - 1; i >= 0; i--) {
    const col = columns[i]
    if (col.pinned === 'right') {
      offsets[col.columnId] = { right: rightCursor }
      rightCursor += colWidth(col, columnWidths)
    }
  }

  return { hasLeftPinned, selectionLeft, rowNumberLeft, offsets }
}
