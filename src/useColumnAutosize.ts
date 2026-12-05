import { useEffect, useState } from 'react'

const MIN_MEASURED_WIDTH = 72
const CELL_PADDING = 24

/**
 * Measures the widest header/cell text per column (by `data-column-id`) inside
 * `container`, so columns can size to their content instead of a fixed width.
 * Re-measures on row/column changes and on resize; cheap enough at grid scale
 * since it reads text length rather than laying out a canvas per cell.
 */
export function useColumnAutosize(
  container: HTMLElement | null,
  columnIds: string[],
): Record<string, number> {
  const [widths, setWidths] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!container) return

    const measure = () => {
      const next: Record<string, number> = {}
      for (const columnId of columnIds) {
        // Body cells only — the header's own icons (drag grip, sort, column
        // menu) are chrome, not data, and would otherwise inflate the
        // measured width well past what the column's actual content needs.
        const cells = container.querySelectorAll<HTMLElement>(`td[data-column-id="${columnId}"]`)
        let widest = MIN_MEASURED_WIDTH
        cells.forEach((cell) => {
          widest = Math.max(widest, Math.ceil(cell.scrollWidth) + CELL_PADDING)
        })
        next[columnId] = widest
      }
      setWidths(next)
    }

    measure()

    const observer = new ResizeObserver(() => measure())
    observer.observe(container)
    return () => observer.disconnect()
  }, [container, columnIds.join('|')])

  return widths
}
