import { useEffect, useState } from 'react'

const MIN_MEASURED_WIDTH = 72
const CELL_PADDING = 24

/**
 * Sizes each column to its widest body content inside `container`, so columns fit their data
 * instead of a fixed width. It measures the content wrapper in each cell (`data-cell-content`),
 * not the cell: a cell is as wide as its column, so measuring it would grow the column on every
 * re-measure. Header chrome (drag grip, sort, menu) is not data and is left out. Re-measures when
 * the columns change and when the container resizes (rows loading or filtering change its height).
 */
export function useColumnAutosize(
  container: HTMLElement | null,
  columnIds: string[],
): Record<string, number> {
  const [widths, setWidths] = useState<Record<string, number>>({})
  const columnKey = JSON.stringify(columnIds)

  useEffect(() => {
    if (!container) return
    const ids: string[] = JSON.parse(columnKey)

    const measure = () => {
      const widest = new Map(ids.map((id) => [id, MIN_MEASURED_WIDTH]))
      container.querySelectorAll<HTMLElement>('td[data-column-id] > [data-cell-content]').forEach((content) => {
        const columnId = content.parentElement?.getAttribute('data-column-id')
        const current = columnId === null || columnId === undefined ? undefined : widest.get(columnId)
        if (current === undefined) return
        widest.set(columnId as string, Math.max(current, Math.ceil(content.getBoundingClientRect().width) + CELL_PADDING))
      })
      setWidths(Object.fromEntries(widest))
    }

    measure()

    const observer = new ResizeObserver(() => measure())
    observer.observe(container)
    return () => observer.disconnect()
  }, [container, columnKey])

  return widths
}
