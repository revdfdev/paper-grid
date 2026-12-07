import type { SheetDef } from '../types.js'

/** Compact pill tabs next to the title, e.g. "All / Active / Archived". */
export function SheetTabs({
  sheets,
  activeSheet,
  onSheetChange,
  onSheetAdd,
}: {
  sheets: SheetDef[]
  activeSheet?: string
  onSheetChange?: (sheetId: string) => void
  onSheetAdd?: () => void
}) {
  if (sheets.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {sheets.map((sheet) => {
        const active = sheet.id === activeSheet
        return (
          <button
            key={sheet.id}
            type="button"
            onClick={() => onSheetChange?.(sheet.id)}
            className={[
              'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
              active
                ? 'bg-base-content/10 text-base-content'
                : 'text-base-content/50 hover:bg-base-200 hover:text-base-content/70',
            ].join(' ')}
          >
            {sheet.name}
            {sheet.count !== undefined ? (
              <span className="font-mono tabular-nums text-base-content/40">{sheet.count}</span>
            ) : null}
          </button>
        )
      })}
      {onSheetAdd ? (
        <button
          type="button"
          onClick={onSheetAdd}
          aria-label="Add sheet"
          className="flex size-6 items-center justify-center rounded-full text-sm font-medium text-base-content/60 hover:bg-base-200 hover:text-base-content"
        >
          +
        </button>
      ) : null}
    </div>
  )
}
