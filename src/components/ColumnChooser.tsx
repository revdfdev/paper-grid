import * as Popover from '@radix-ui/react-popover'
import { Columns3 } from './icons.js'
import type { ColumnDef } from '../types.js'

export function ColumnChooser<T>({
  columns,
  hiddenColumnIds,
  onToggle,
  iconOnly = false,
}: {
  columns: ColumnDef<T>[]
  hiddenColumnIds: Set<string>
  onToggle: (columnId: string) => void
  iconOnly?: boolean
}) {
  const trigger = iconOnly ? (
    <button
      type="button"
      aria-label="Choose columns"
      className="flex size-9 items-center justify-center rounded-md text-base-content/50 transition-colors hover:bg-base-200/60 hover:text-base-content"
    >
      <Columns3 className="size-4" />
    </button>
  ) : (
    <button type="button" className="btn btn-ghost btn-sm gap-1.5" aria-label="Choose columns">
      <Columns3 className="size-4" />
      Columns
    </button>
  )

  return (
    <Popover.Root>
      {iconOnly ? (
        <div className="tooltip tooltip-left" data-tip="Columns">
          <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        </div>
      ) : (
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      )}
      <Popover.Portal>
        <Popover.Content
          align="start"
          side={iconOnly ? 'left' : 'bottom'}
          sideOffset={6}
          className="z-50 w-56 rounded-xl border border-base-300 bg-base-100 p-2 shadow-lg"
        >
          <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-base-content/50">
            Visible columns
          </p>
          <ul className="flex flex-col">
            {columns.map((column) => (
              <li key={column.columnId}>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-base-200">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={!hiddenColumnIds.has(column.columnId)}
                    onChange={() => onToggle(column.columnId)}
                  />
                  <span className="truncate">{column.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
