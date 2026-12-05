import type { RowAction } from '../types.js'

export function RowActionRail<T>({
  actions,
  selectedRows,
}: {
  actions: RowAction<T>[]
  selectedRows: T[]
}) {
  if (actions.length === 0) return null

  return (
    <div className="flex w-10 shrink-0 flex-col items-center gap-1 pt-1">
      {actions.map((action) => {
        const disabled = action.disabled?.(selectedRows) ?? false
        return (
          <div key={action.id} className="tooltip tooltip-right" data-tip={action.label}>
            <button
              type="button"
              onClick={() => action.onClick(selectedRows)}
              disabled={disabled}
              aria-label={action.label}
              className={[
                'flex size-9 items-center justify-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-30',
                action.tone === 'destructive'
                  ? 'text-error/80 hover:bg-error/10 hover:text-error'
                  : 'text-base-content/50 hover:bg-base-200 hover:text-base-content',
              ].join(' ')}
            >
              {action.icon}
            </button>
          </div>
        )
      })}
    </div>
  )
}
