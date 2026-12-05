import { useState, type ReactNode } from 'react'

/**
 * Every chart's outer card: title, optional caption, and a table-view toggle —
 * the accessibility twin every chart in the skill must carry.
 */
export function ChartContainer({
  title,
  caption,
  tableView,
  children,
  className,
}: {
  title: string
  caption?: string
  /** Rendered instead of the chart when the table-view toggle is on. */
  tableView?: ReactNode
  children: ReactNode
  className?: string
}) {
  const [showTable, setShowTable] = useState(false)

  return (
    <figure
      className={['rounded-2xl border border-base-300 bg-base-100 p-4', className].filter(Boolean).join(' ')}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-base-content">{title}</h3>
          {caption ? <p className="mt-0.5 text-xs text-base-content/60">{caption}</p> : null}
        </div>
        {tableView ? (
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="btn btn-ghost btn-xs shrink-0"
          >
            {showTable ? 'Chart view' : 'Table view'}
          </button>
        ) : null}
      </div>
      {showTable && tableView ? tableView : children}
    </figure>
  )
}
